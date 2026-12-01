import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import Focus from "../app/focus/[taskId]";
import type { Data } from "../src/domain/types";
import { emptyData } from "../src/domain/types";

jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => ({ taskId: "a" }),
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "session-1" }));
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(async () => {}),
  deactivateKeepAwake: jest.fn(async () => {}),
}));
jest.mock("../src/services/notifications", () => ({
  focusDone: jest.fn(async () => "notification-1"),
  cancel: jest.fn(async () => {}),
}));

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
  mockData = {
    ...emptyData(),
    onboarded: true,
    tasks: [
      {
        id: "a",
        title: "서론 쓰기",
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
