import { focusDone, loanInterest, remind, cancel } from "../src/services/notifications";
import type { AppDataV2, Task } from "../src/domain/types";
import { emptyData } from "../src/domain/types";

jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  scheduleNotificationAsync: jest.fn(async () => "scheduled-id"),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  setNotificationChannelAsync: jest.fn(async () => {}),
  setNotificationCategoryAsync: jest.fn(async () => {}),
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { DATE: "date" },
}));
jest.mock("react-native/Libraries/Utilities/Platform", () => ({
  OS: "ios",
  select: (o: Record<string, unknown>) => o.ios,
}));

const N = require("expo-notifications") as {
  scheduleNotificationAsync: jest.Mock;
  cancelScheduledNotificationAsync: jest.Mock;
};

const now = Date.now();
const data: AppDataV2 = emptyData();
const task: Task = {
  repeat: "none",
  id: "a",
  title: "서론 쓰기",
  category: "논문·공부",
  character: "professor",
  createdAt: now,
  due: now + 3600000,
};

beforeEach(() => jest.clearAllMocks());

test("집중 타이머는 끝나는 시각에 종료 알림을 예약한다", async () => {
  const end = now + 25 * 60000;
  await focusDone(data, task, end);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledWith({
    content: expect.objectContaining({
      title: "지도교수님 · 집중 끝",
      data: { kind: "focusDone", taskId: "a" },
    }),
    trigger: { type: "date", date: new Date(end), channelId: "jebal" },
  });
});

test("마감 전화는 마감 10분 전에 예약하고, 10분 이내에 등록하면 5초 뒤 재촉한다", async () => {
  await remind(data, task);
  expect(N.scheduleNotificationAsync).toHaveBeenLastCalledWith(
    expect.objectContaining({
      trigger: expect.objectContaining({
        date: new Date(task.due - 600000),
      }),
      content: expect.objectContaining({
        categoryIdentifier: "jebal-deadline",
      }),
    }),
  );
  N.scheduleNotificationAsync.mockClear();
  const createdAt = Date.now();
  await remind(data, { ...task, due: createdAt + 60000, createdAt });
  expect(N.scheduleNotificationAsync.mock.lastCall?.[0].trigger.date).toEqual(new Date(createdAt + 5000));
  N.scheduleNotificationAsync.mockClear();
  await remind(data, { ...task, due: createdAt - 1000 });
  expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
});

test("도파민 사채로 유예하면 알림도 복귀 시각까지 미룬다", async () => {
  const deferred = { ...task, deferredUntil: task.due - 1000 };
  await remind(data, deferred);
  expect(N.scheduleNotificationAsync).toHaveBeenLastCalledWith(
    expect.objectContaining({
      trigger: expect.objectContaining({
        date: new Date(task.due - 1000),
      }),
    }),
  );
});

test("이자 재촉은 복귀 직후와 5분 뒤 두 회차로, 회당 두 줄을 예약한다", async () => {
  const loan = {
    id: "l1",
    taskId: "a",
    characterId: "professor" as const,
    actionId: "loan:a",
    takenAt: now,
    returnAt: now + 900000,
    principalMinutes: 15,
    tickMinutes: 5,
    ticks: [
      { id: "first" as const, at: now + 900000 },
      { id: "second" as const, at: now + 1200000 },
    ],
  };
  await loanInterest(data, task, loan, loan.ticks[0]);
  const first = N.scheduleNotificationAsync.mock.calls[0][0];
  expect(first.trigger.date).toEqual(new Date(now + 900000));
  expect(first.content.data).toMatchObject({ kind: "loan", tickId: "first" });
  expect(first.content.body.split("\n")).toHaveLength(2);
  await loanInterest(data, task, loan, loan.ticks[1]);
  const second = N.scheduleNotificationAsync.mock.calls[1][0];
  expect(second.trigger.date).toEqual(new Date(now + 1200000));
  expect(second.content.body).not.toBe(first.content.body);
});

test("예약 id가 없으면 취소는 조용히 넘어간다", async () => {
  await cancel(undefined);
  expect(N.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  await cancel("scheduled-id");
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith("scheduled-id");
});
