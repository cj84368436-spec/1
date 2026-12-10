import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import Focus from "../app/focus/[taskId]";
import type { Data } from "../src/domain/types";
import { emptyData } from "../src/domain/types";

jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => ({ taskId: "a", start: mockStart }),
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "session-1" }));
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(async () => {}),
  deactivateKeepAwake: jest.fn(async () => {}),
}));
jest.mock("../src/services/notifications", () => ({
  pendingNotifications: async () => mockData.sessions.filter(s=>s.notification).map(s=>({
    identifier:s.notification, content:{data:{kind:"focusDone",taskId:s.taskId,sessionId:s.id}}
  })),
  nativePermissionGranted: async () => true,
  remind: async () => "deadline-1",
  focusDone: jest.fn(async () => "notification-1"),
  cancel: jest.fn(async () => {}),
}));

let mockStart: string | undefined;
let mockData: Data;
const mockUpdate = jest.fn(async (change: (d: Data) => Data) => {
  mockData = change(mockData);
});
jest.mock("../src/services/store", () => ({
  useData: () => mockData,
  update: (change: (d: Data) => Data) => mockUpdate(change),
  snapshot: () => mockData,
}));

const { focusDone, cancel } = require("../src/services/notifications") as {
  focusDone: jest.Mock;
  cancel: jest.Mock;
};

beforeEach(() => {
  mockStart = undefined;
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
        createdAt: Date.now(),
        due: Date.now() + 3600000,
      },
    ],
  };
  jest.clearAllMocks();
});

test("집중을 시작하면 타이머 종료 알림을 예약하고 예약 id를 세션에 남긴다", async () => {
  render(<Focus />);
  await act(async () => {
    fireEvent.press(screen.getByText("집중 시작"));
  });
  expect(mockData.sessions).toHaveLength(1);
  const session = mockData.sessions[0];
  expect(session.status).toBe("running");
  expect(session.minutes).toBe(25);
  expect(session.notification).toBe("notification-1");
  expect(focusDone).toHaveBeenCalledWith(
    expect.objectContaining({ tasks: expect.any(Array) }),
    expect.objectContaining({ id: "a" }),
    session.end,
    session.id,
  );
});

test("집중을 중단하면 세션을 취소하고 남은 종료 알림도 지운다", async () => {
  mockData = {
    ...mockData,
    sessions: [
      {
        id: "session-1",
        taskId: "a",
        minutes: 25,
        start: Date.now(),
        end: Date.now() + 1500000,
        exits: 2,
        warn: false,
        status: "running",
        notification: "notification-1",
      },
    ],
  };
  render(<Focus />);
  expect(screen.getByText(/이탈 2회/)).toBeTruthy();
  await act(async () => {
    fireEvent.press(screen.getByText("집중 중단"));
  });
  expect(mockData.sessions[0].status).toBe("cancelled");
  expect(cancel).toHaveBeenCalledWith("notification-1");
});

test.each([["1", 25], ["quick", 2]] as const)("바로 시작(%s)은 %i분을 시작하고 재진입해도 중복 생성하지 않는다", async (start, minutes) => {
  mockStart = start;
  const first = render(<Focus />);
  await act(async () => {});
  expect(mockData.sessions).toHaveLength(1);
  expect(mockData.sessions[0].minutes).toBe(minutes);
  first.unmount();
  render(<Focus />);
  await act(async () => {});
  expect(mockData.sessions).toHaveLength(1);
  expect(focusDone).toHaveBeenCalledTimes(1);
  expect(screen.getByText("집중 중단")).toBeTruthy();
});

test("다른 할 일의 집중 타이머가 돌고 있으면 그 화면으로 복귀한다", async () => {
  mockStart = "1";
  mockData.sessions.push({
    id: "active", taskId: "b", minutes: 15, start: Date.now(),
    end: Date.now() + 900000, exits: 0, warn: false, status: "running",
  });
  render(<Focus />);
  await act(async () => {});
  expect(mockData.sessions).toHaveLength(1);
  expect(focusDone).not.toHaveBeenCalled();
  expect(router.replace).toHaveBeenCalledWith("/focus/b");
});
