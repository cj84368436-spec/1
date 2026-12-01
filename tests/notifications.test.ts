import { focusDone, remind, cancel } from "../src/services/notifications";
import type { Task } from "../src/domain/types";

jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  scheduleNotificationAsync: jest.fn(async () => "scheduled-id"),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  setNotificationChannelAsync: jest.fn(async () => {}),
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
const task: Task = {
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
  await focusDone(task, end);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledWith({
    content: expect.objectContaining({
      title: "지도교수님 · 집중 끝",
      data: { kind: "focusDone", taskId: "a" },
    }),
    trigger: { type: "date", date: new Date(end), channelId: "jebal" },
  });
});

test("마감 전화는 마감 10분 전에 예약하고, 이미 10분 안이면 예약하지 않는다", async () => {
  await remind(task);
  expect(N.scheduleNotificationAsync).toHaveBeenLastCalledWith(
    expect.objectContaining({
      trigger: expect.objectContaining({
        date: new Date(task.due - 600000),
      }),
    }),
  );
  N.scheduleNotificationAsync.mockClear();
  await remind({ ...task, due: Date.now() + 60000 });
  expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
});

test("예약 id가 없으면 취소는 조용히 넘어간다", async () => {
  await cancel(undefined);
  expect(N.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  await cancel("scheduled-id");
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith("scheduled-id");
});
