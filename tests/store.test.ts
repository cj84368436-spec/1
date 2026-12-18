import type { AppDataV2, DataV1, Session, Task } from "../src/domain/types";
import { emptyData } from "../src/domain/types";

type StoreModule = typeof import("../src/services/store");
type Storage = {
  getItem: (k: string) => Promise<string | null>;
  setItem: (k: string, v: string) => Promise<void>;
  removeItem: (k: string) => Promise<void>;
  __store: Record<string, string>;
};

jest.mock("@react-native-async-storage/async-storage", () => {
  const store: Record<string, string> = {};
  const api = {
    getItem: async (k: string) => store[k] ?? null,
    setItem: async (k: string, v: string) => {
      store[k] = v;
    },
    removeItem: async (k: string) => {
      delete store[k];
    },
    __store: store,
  };
  return { __esModule: true, default: api };
});

const KEY = "jebal:v2";
const BACKUP = "jebal:v2:corrupt";
const LEGACY = "jebal:v1";

/** 모듈 상태(current)를 매번 새로 만들기 위해 레지스트리를 격리해 불러온다. */
function fresh() {
  let storage = undefined as unknown as Storage;
  let store = undefined as unknown as StoreModule;
  jest.isolateModules(() => {
    storage = (require("@react-native-async-storage/async-storage") as {
      default: Storage;
    }).default;
    store = require("../src/services/store") as StoreModule;
  });
  return { storage, store };
}

const task: Task = {
  id: "t1",
  title: "서론 쓰기",
  repeat:"none",
  category: "논문·공부",
  character: "professor",
  createdAt: 1,
  due: 2,
};
const session: Session = {
  id: "s1",
  taskId: "t1",
  minutes: 25,
  start: 1,
  end: 2,
  exits: 1,
  warn: false,
  status: "running",
};

const v1: DataV1 = {
  version: 1,
  onboarded: true,
  tasks: [
    task,
    {
      ...task,
      id: "t2",
      completion: { at: 3, proof: { kind: "photo", uri: "file:///p.jpg" } },
    },
  ],
  sessions: [session],
};

test("저장된 것이 없으면 빈 v2 데이터로 정상 기동한다", async () => {
  const { store } = fresh();
  await expect(store.hydrate()).resolves.toBe("ok");
  expect(store.snapshot().version).toBe(2);
  expect(store.snapshot().tasks).toEqual([]);
  expect(store.snapshot().characterStates).toEqual([]);
});

test("정상 v2 데이터는 그대로 열린다", async () => {
  const { storage, store } = fresh();
  const saved: AppDataV2 = {
    ...emptyData(),
    onboarded: true,
    tasks: [task],
    sessions: [session],
    judgedFrom: 100,
  };
  await storage.setItem(KEY, JSON.stringify(saved));
  await expect(store.hydrate()).resolves.toBe("ok");
  expect(store.snapshot()).toEqual(saved);
});

test("v1은 v2로 이관되고 기존 할 일·완료·세션·이탈 횟수가 보존된다", async () => {
  const { storage, store } = fresh();
  await storage.setItem(LEGACY, JSON.stringify(v1));
  const before = Date.now();
  await expect(store.hydrate()).resolves.toBe("migrated");
  const data = store.snapshot();
  expect(data.version).toBe(2);
  expect(data.tasks.map((t) => t.id)).toEqual(["t1", "t2"]);
  expect(data.tasks[1].completion?.proof).toEqual({
    kind: "photo",
    uri: "file:///p.jpg",
  });
  expect(data.sessions[0].exits).toBe(1);
  expect(data.judgedFrom).toBeGreaterThanOrEqual(before);
  expect(data.entitlements.pro).toBe(false);
  expect(data.events).toEqual([]);
  // 이관 결과를 v2 키에 저장하고, v1 원본은 지우지 않는다.
  const saved = JSON.parse((await storage.getItem(KEY)) as string);
  expect(saved.version).toBe(2);
  expect(saved.tasks).toHaveLength(2);
  expect(await storage.getItem(LEGACY)).toBe(JSON.stringify(v1));
});

test("v1 일부 항목이 깨졌으면 그 항목만 버리고 이관하며 원본을 백업한다", async () => {
  const { storage, store } = fresh();
  const raw = JSON.stringify({
    ...v1,
    tasks: [...v1.tasks, { ...task, id: "t3", character: "trainer" }],
  });
  await storage.setItem(LEGACY, raw);
  await expect(store.hydrate()).resolves.toBe("migrated");
  expect(store.snapshot().tasks.map((t) => t.id)).toEqual(["t1", "t2"]);
  expect(await storage.getItem(BACKUP)).toBe(raw);
});

test("v1이 깨져 이관할 수 없으면 원본을 백업하고 빈 데이터로 기동한다", async () => {
  const { storage, store } = fresh();
  await storage.setItem(LEGACY, '{"version":1,"tasks":[{"id":"t1"');
  await expect(store.hydrate()).resolves.toBe("reset");
  expect(store.snapshot().tasks).toEqual([]);
  expect(await storage.getItem(BACKUP)).toBe('{"version":1,"tasks":[{"id":"t1"');
});

test("깨진 v2 JSON은 원본을 백업하고 빈 데이터로 기동한다", async () => {
  const { storage, store } = fresh();
  await storage.setItem(KEY, '{"version":2,"tasks":[{"id":"t1"');
  await expect(store.hydrate()).resolves.toBe("reset");
  expect(store.snapshot().tasks).toEqual([]);
  expect(store.snapshot().onboarded).toBe(false);
  expect(await storage.getItem(BACKUP)).toBe('{"version":2,"tasks":[{"id":"t1"');
});

test("스키마 버전이 다르면 초기화하고 원본을 남긴다", async () => {
  const { storage, store } = fresh();
  const raw = JSON.stringify({ version: 9, onboarded: true, tasks: [task], sessions: [] });
  await storage.setItem(KEY, raw);
  await expect(store.hydrate()).resolves.toBe("reset");
  expect(store.snapshot().tasks).toEqual([]);
  expect(await storage.getItem(BACKUP)).toBe(raw);
});

test("일부 항목만 깨졌으면 그 항목만 버리고 정리된 상태로 다시 저장한다", async () => {
  const { storage, store } = fresh();
  const raw = JSON.stringify({
    ...emptyData(),
    onboarded: true,
    tasks: [
      task,
      { ...task, id: "t2", character: "trainer" },
      { ...task, id: "t3", category: "취미" },
      { ...task, id: "t4", due: "내일" },
      { ...task, id: "t5", completion: { at: 3, proof: { kind: "사진" } } },
    ],
    sessions: [session, { id: "s2" }, { ...session, id: "s3", minutes: 10 }],
    loans: [
      {
        id: "l1",
        taskId: "t1",
        characterId: "professor",
        actionId: "a1",
        takenAt: 1,
        returnAt: 2,
        principalMinutes: 15,
        tickMinutes: 5,
        ticks: [{ id: "first", at: 2 }],
      },
      { id: "l2" },
    ],
  });
  await storage.setItem(KEY, raw);
  await expect(store.hydrate()).resolves.toBe("repaired");
  const data = store.snapshot();
  expect(data.tasks.map((t) => t.id)).toEqual(["t1"]);
  expect(data.sessions.map((s) => s.id)).toEqual(["s1"]);
  expect(data.loans.map((l) => l.id)).toEqual(["l1"]);
  expect(data.onboarded).toBe(true);
  expect(await storage.getItem(BACKUP)).toBe(raw);
  expect(JSON.parse((await storage.getItem(KEY)) as string).tasks).toHaveLength(1);
});

test("행동 기록은 actionId 기준으로 중복을 버리고, 커스텀 캐릭터 id를 받는다", async () => {
  const { storage, store } = fresh();
  const custom = "custom:abc";
  const raw = JSON.stringify({
    ...emptyData(),
    tasks: [{ ...task, id: "t9", character: custom }],
    events: [
      { id: "e1", actionId: "same", kind: "postponed", at: 1 },
      { id: "e2", actionId: "same", kind: "postponed", at: 2 },
      { id: "e3", actionId: "other", kind: "loan_taken", at: 3 },
    ],
    customCharacters: [
      { id: custom, name: "옆집 아저씨", tone: "boss", createdAt: 1 },
      { id: "custom:", name: "깨진", tone: "boss", createdAt: 1 },
    ],
  });
  await storage.setItem(KEY, raw);
  await expect(store.hydrate()).resolves.toBe("repaired");
  const data = store.snapshot();
  expect(data.events.map((e) => e.actionId)).toEqual(["same", "other"]);
  expect(data.tasks[0].character).toBe(custom);
  expect(data.customCharacters.map((c) => c.id)).toEqual([custom]);
});

test("초기화 버튼은 원본을 백업하고 빈 데이터로 되돌린다", async () => {
  const { storage, store } = fresh();
  await storage.setItem(KEY, "깨진 값");
  await store.reset();
  expect(store.snapshot().version).toBe(2);
  expect(store.snapshot().tasks).toEqual([]);
  expect(await storage.getItem(BACKUP)).toBe("깨진 값");
  expect(await store.hydrate()).toBe("ok");
});

test("동시에 두 번 저장해도 둘 다 순서대로 남는다", async () => {
  const { store } = fresh();
  await store.hydrate();
  await Promise.all([
    store.update((d) => ({ ...d, tasks: [...d.tasks, task] })),
    store.update((d) => ({
      ...d,
      tasks: [...d.tasks, { ...task, id: "t2" }],
      onboarded: true,
    })),
  ]);
  expect(store.snapshot().tasks.map((t) => t.id)).toEqual(["t1", "t2"]);
  expect(store.snapshot().onboarded).toBe(true);
});

test("이전 v2 할 일의 반복과 전화 설정에 기본값을 적용한다", async () => {
  const { storage, store } = fresh();
  await storage.setItem(KEY, JSON.stringify({
    version: 2, tasks: [{ ...task, repeat: undefined }], sessions: [],
  }));
  await store.hydrate();
  expect(store.snapshot().tasks[0].repeat).toBe("none");
  expect(store.snapshot().settings).toEqual({
    enabled: true, prompted: true, quietStart: 1380, quietEnd: 420, dailyLimit: 3,
  });
});

test("알림 설정·회차 관계·잠적 유예·첫 보상 상태가 재시작 뒤에도 유지된다", async () => {
  const { storage, store } = fresh();
  const saved: AppDataV2 = {
    ...emptyData(),
    settings: { enabled: false, prompted: true, quietStart: 1000, quietEnd: 380, dailyLimit: null },
    tasks: [{ ...task, category: "기타", repeat: "weekly", callsMuted: true, snooze: { at: 81000 },
      seriesId: "series", previousOccurrenceId: "earlier" }],
    characterStates: [{ characterId: "mom", failures: 2, missingSince: 300 }],
    callHistory: [{key:"call-1",at:100}],
    firstRewardSeen: true,
  };
  await storage.setItem(KEY, JSON.stringify(saved));
  await store.hydrate();
  expect(store.snapshot()).toEqual(saved);
});

test("가져올 파일의 항목이 손상됐으면 기존 데이터를 유지한다", async () => {
  const { store } = fresh();
  await store.update(d => ({...d,tasks:[task]}));
  const before = store.snapshot();
  expect(() => store.parseBackup(JSON.stringify({...emptyData(),tasks:[{id:"broken"}]}))).toThrow();
  expect(store.snapshot()).toBe(before);
});

test("구버전에서 이미 받은 이른 스누즈를 재전송하지 않고 원래 마감 예약을 복구한다", async () => {
  const { storage, store } = fresh();
  const noon = +new Date(2026, 11, 2, 12);
  const due = noon + 7200000;
  const snoozeAt = noon + 300000;
  const snoozeKey = JSON.stringify(["deadline", task.id, task.character, due, snoozeAt]);
  await storage.setItem(KEY, JSON.stringify({ ...emptyData(), tasks: [{
    ...task, createdAt: noon, due, called: true, notification: "old-snooze", snoozeAt,
  }], callHistory: [{ key: snoozeKey, at: snoozeAt }] }));
  await store.hydrate();
  const saved = store.snapshot();
  expect(saved.tasks[0].snooze?.notification).toBe("old-snooze");
  expect(saved.tasks[0].notification).toBeUndefined();
  const { plannedCalls } = require("../src/domain/callPolicy") as typeof import("../src/domain/callPolicy");
  expect(plannedCalls(saved, snoozeAt).map(c => [c.kind, c.at])).toEqual([["deadline", due - 600000]]);
});

test("재시작해도 체험 종료 시각과 실제 할 일의 2분 세션이 보존된다", async () => {
  const { storage, store } = fresh();
  const saved = { ...emptyData(), trial: { character: "mom", end: 120001 },
    tasks: [task], sessions: [{ ...session, minutes: 2 }] };
  await storage.setItem(KEY, JSON.stringify(saved));
  await store.hydrate();
  expect(store.snapshot()).toEqual(saved);
});

test("앱 이름이 '마감지도'이던 시절 키(deadline-guide:v1)도 v2로 이관한다", async () => {
  const { storage, store } = fresh();
  await storage.setItem("deadline-guide:v1", JSON.stringify(v1));
  await expect(store.hydrate()).resolves.toBe("migrated");
  expect(store.snapshot().tasks.map((t) => t.id)).toEqual(["t1", "t2"]);
});

test.each([BACKUP, KEY])("초기화 중 %s 쓰기가 실패하면 원본과 화면을 유지한다", async (broken) => {
  const { storage, store } = fresh();
  const original = JSON.stringify({ ...emptyData(), onboarded: true });
  storage.__store[KEY] = original;
  await store.hydrate();
  const previous = store.snapshot();
  const write = storage.setItem;
  storage.setItem = async (k, v) => {
    if (k === broken) throw Error("full");
    await write(k, v);
  };
  await expect(store.reset()).rejects.toThrow();
  expect(storage.__store[KEY]).toBe(original);
  expect(store.snapshot()).toBe(previous);
});
