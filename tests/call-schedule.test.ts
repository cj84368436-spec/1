import { accountBackgroundCalls, claimForegroundCall, claimNotification, snoozeCall, syncCallSchedule } from "../src/services/callSchedule";
import { nativePermissionGranted } from "../src/services/notifications";
import { Data } from "../src/domain/types";
import { data, NOW, task } from "./fixtures";

let mockData: Data;
let mockPending: { identifier: string; content: { body: string; data: { kind: string; taskId: string; occurrence: string } } }[];
jest.mock("../src/services/store", () => ({
  snapshot: () => mockData,
  update: async (change: (d: Data) => Data) => { mockData = change(mockData); },
}));
jest.mock("../src/services/notifications", () => ({
  nativePermissionGranted: jest.fn(async () => true),
  pendingNotifications: async () => [...mockPending],
  cancel: async (id: string) => { mockPending = mockPending.filter(n => n.identifier !== id); },
  remind: async (_: Data, t: Data["tasks"][number], occurrence: string) => {
    const identifier = "id:" + occurrence;
    mockPending.push({ identifier, content: { body: t.title + " · 마감", data: { kind: "deadline", taskId: t.id, occurrence } } });
    return identifier;
  },
}));

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(NOW);
  mockData = data({ tasks: [task({ id: "a" })] });
  mockPending = [];
  jest.mocked(nativePermissionGranted).mockResolvedValue(true);
});
afterEach(() => jest.useRealTimers());

test.each(["foreground", "background"])("이른 스누즈(%s)를 받고도 원래 마감 알림이 남는다", async mode => {
  await syncCallSchedule();
  const original = mockData.tasks[0].notification;
  expect(original).toBeTruthy();
  expect(await snoozeCall("a")).toBe(true);
  const snooze = mockData.tasks[0].snooze?.notification;
  expect(snooze).toBeTruthy();
  expect(snooze).not.toBe(original);
  expect(mockPending).toHaveLength(2);
  jest.setSystemTime(NOW + 300000);
  if (mode === "foreground") {
    expect((await claimForegroundCall(Date.now(), () => true))?.kind).toBe("snooze");
  } else {
    const request = mockPending.find(n => n.identifier === snooze)!;
    await accountBackgroundCalls(NOW, Date.now());
    expect(await claimNotification("a", request.identifier, request.content.data, Date.now())).toBe(true);
  }
  expect(mockData.tasks[0].called).toBeFalsy();
  await syncCallSchedule();
  expect(mockPending.map(n => n.identifier)).toEqual([original]);
  jest.setSystemTime(mockData.tasks[0].due - 600000);
  expect((await claimForegroundCall(Date.now(), () => true))?.kind).toBe("deadline");
  expect(mockData.tasks[0].called).toBe(true);
  expect(await claimForegroundCall(Date.now(), () => true)).toBeUndefined();
});

test.each(["disabled", "denied"])("기기 알림 %s 상태에서도 앱 안의 5분 재알림을 받을 수 있다", async mode => {
  mockData.settings.enabled = mode !== "disabled";
  jest.mocked(nativePermissionGranted).mockResolvedValue(mode !== "denied");
  expect(await snoozeCall("a")).toBe(true);
  expect(mockPending).toEqual([]);
  expect((await claimForegroundCall(NOW + 300000, () => true))?.kind).toBe("snooze");
});

test("짧은 마감 알림은 예약이 한 번만 생기고 마감 직후 탭해도 전화를 연다", async () => {
  mockData.tasks = [task({ id: "short", createdAt: NOW, due: NOW + 10000 })];
  await syncCallSchedule();
  jest.setSystemTime(NOW + 2000);
  await syncCallSchedule();
  expect(mockPending).toHaveLength(1);
  const request = mockPending[0];
  jest.setSystemTime(NOW + 11000);
  await accountBackgroundCalls(NOW, Date.now());
  await syncCallSchedule();
  expect(await claimNotification("short", request.identifier, request.content.data, Date.now())).toBe(true);
  expect(await claimForegroundCall(Date.now(), () => true)).toBeUndefined();
});
