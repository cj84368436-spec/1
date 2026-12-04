import React from "react";
import { act, render } from "@testing-library/react-native";
import { AppState } from "react-native";
import { useLifecycle } from "../src/services/lifecycle";
import type { Data } from "../src/domain/types";
import { emptyData } from "../src/domain/types";

jest.mock("@react-native-async-storage/async-storage", () => {
  const store: Record<string, string> = {};
  return {
    __esModule: true,
    default: {
      getItem: async (k: string) => store[k] ?? null,
      setItem: async (k: string, v: string) => {
        store[k] = v;
      },
      removeItem: async (k: string) => {
        delete store[k];
      },
    },
  };
});

jest.mock("expo-router", () => {
  const push = jest.fn();
  return { usePathname: () => "/home", router: { push }, __push: push };
});
const mockPush = (require("expo-router") as { __push: jest.Mock }).__push;

type Listener = (r: unknown) => void;
let mockListener: Listener | undefined;
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn((cb: Listener) => {
    mockListener = cb;
    return { remove: jest.fn() };
  }),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  getPermissionsAsync: jest.fn(async () => ({granted:false})),
  getLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
  scheduleNotificationAsync: jest.fn(async () => "n"),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  setNotificationCategoryAsync: jest.fn(async () => {}),
}));

let mockData: Data;
const mockUpdate = jest.fn(async (change: (d: Data) => Data) => {
  mockData = change(mockData);
});
jest.mock("../src/services/store", () => ({
  snapshot: () => mockData,
  update: (change: (d: Data) => Data) => mockUpdate(change),
}));

function Probe() {
  useLifecycle(() => {});
  return null;
}

const now = () => Date.now();

beforeEach(() => {
  jest.useFakeTimers({now:new Date(2026,11,3,13)});
  (AppState as unknown as { currentState: string }).currentState = "active";
  jest
    .spyOn(AppState, "addEventListener")
    .mockReturnValue({ remove: jest.fn() } as never);
  mockListener = undefined;
  mockPush.mockClear();
  mockData = {
    ...emptyData(),
    onboarded: true,
    tasks: [
      {
        id: "a",
        title: "서론 쓰기",
        repeat: "none",
        category: "논문·공부",
        character: "professor",
        createdAt: now() - 3600000,
        due: now() + 9 * 60000,
      },
    ],
  };
});
afterEach(() => jest.useRealTimers());

test("마감 10분 안이면 전화 화면을 한 번만 띄운다", async () => {
  render(<Probe />);
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
  expect(mockPush).toHaveBeenCalledTimes(1);
  expect(mockPush).toHaveBeenCalledWith("/call/a");
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
  expect(mockPush).toHaveBeenCalledTimes(1);
});

test("가출한 캐릭터의 자동 전화는 울리지 않는다", async () => {
  mockData = {
    ...mockData,
    characterStates: [
      { characterId: "professor", failures: 2, runawayAt: Date.now() - 1000 },
    ],
  };
  render(<Probe />);
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
  expect(mockPush).not.toHaveBeenCalled();
});

test("알림의 미루기를 두 번 눌러도 미룬 횟수는 한 번만 쌓인다", async () => {
  render(<Probe />);
  const response = {
    actionIdentifier: "postpone",
    notification: {
      request: {
        identifier: "notif-1",
        content: { data: { kind: "deadline", taskId: "a", occurrence: JSON.stringify(["deadline","a","professor",mockData.tasks[0].due,mockData.tasks[0].due-600000]) } },
      },
    },
  };
  await act(async () => {
    mockListener?.(response);
    mockListener?.(response);
  });
  expect(mockData.events.filter((e) => e.kind === "postponed")).toHaveLength(1);
  expect(mockPush).toHaveBeenCalledWith(
    expect.objectContaining({
      pathname: "/excuse/[taskId]",
      params: { taskId: "a", source: "notification" },
    }),
  );
});

test("지난 마감을 앱을 열 때 확정하고, 두 번째 실패에도 잠적 유예 중 전화를 받을 수 있다", async () => {
  mockData = {
    ...mockData,
    judgedFrom: 1,
    tasks: [
      {
        ...mockData.tasks[0],
        id: "old1",
        due: Date.now() - 200000,
      },
      {
        ...mockData.tasks[0],
        id: "old2",
        due: Date.now() - 100000,
      },
      {
        ...mockData.tasks[0],
        id: "future",
        due: Date.now() + 9 * 60000,
      },
    ],
  };
  render(<Probe />);
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
  expect(mockData.outcomes.map((o) => o.taskId)).toEqual(["old1", "old2"]);
  expect(mockData.characterStates[0].missingSince).toBeTruthy();
  expect(mockData.characterStates[0].runawayAt).toBeUndefined();
  expect(mockPush).toHaveBeenCalledWith("/call/future");
});
