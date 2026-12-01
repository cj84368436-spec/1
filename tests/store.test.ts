import type { Session, Task } from "../src/domain/types";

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

const KEY = "jebal:v1";
const BACKUP = "jebal:v1:corrupt";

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

test("저장된 것이 없으면 빈 데이터로 정상 기동한다", async () => {
  const { store } = fresh();
  await expect(store.hydrate()).resolves.toBe("ok");
  expect(store.snapshot().tasks).toEqual([]);
});

test("정상 데이터는 그대로 열린다", async () => {
  const { storage, store } = fresh();
  const saved = { version: 1, onboarded: true, tasks: [task], sessions: [session] };
  await storage.setItem(KEY, JSON.stringify(saved));
  await expect(store.hydrate()).resolves.toBe("ok");
  expect(store.snapshot()).toEqual(saved);
});

test("깨진 JSON은 원본을 백업하고 빈 데이터로 기동한다(앱 영구 진입 불가 방지)", async () => {
  const { storage, store } = fresh();
  await storage.setItem(KEY, '{"version":1,"tasks":[{"id":"t1"');
  await expect(store.hydrate()).resolves.toBe("reset");
  expect(store.snapshot().tasks).toEqual([]);
  expect(store.snapshot().onboarded).toBe(false);
  expect(await storage.getItem(BACKUP)).toBe('{"version":1,"tasks":[{"id":"t1"');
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
    version: 1,
    onboarded: true,
    tasks: [
      task,
      { ...task, id: "t2", character: "trainer" }, // 앱에 없는 캐릭터
      { ...task, id: "t3", category: "취미" }, // 없는 카테고리
      { ...task, id: "t4", due: "내일" }, // 숫자가 아님
      { ...task, id: "t5", completion: { at: 3, proof: { kind: "사진" } } },
    ],
    sessions: [session, { id: "s2" }, { ...session, id: "s3", minutes: 10 }],
  });
  await storage.setItem(KEY, raw);
  await expect(store.hydrate()).resolves.toBe("repaired");
  const data = store.snapshot();
  expect(data.tasks.map((t) => t.id)).toEqual(["t1"]);
  expect(data.sessions.map((s) => s.id)).toEqual(["s1"]);
  expect(data.onboarded).toBe(true);
  expect(await storage.getItem(BACKUP)).toBe(raw);
  expect(JSON.parse((await storage.getItem(KEY)) as string).tasks).toHaveLength(1);
});

test("초기화 버튼은 원본을 백업하고 빈 데이터로 되돌린다", async () => {
  const { storage, store } = fresh();
  await storage.setItem(KEY, "깨진 값");
  await store.reset();
  expect(store.snapshot()).toEqual({ version: 1, onboarded: false, tasks: [], sessions: [] });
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
