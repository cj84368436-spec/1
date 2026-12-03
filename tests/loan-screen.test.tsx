import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import LoanScreen from "../app/loan/[taskId]";
import type { Data } from "../src/domain/types";
import { emptyData } from "../src/domain/types";

jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn(), dismissTo: jest.fn() },
  useLocalSearchParams: () => ({ taskId: "a" }),
}));
jest.mock("../src/services/notifications", () => ({
  pendingNotifications: async () => [{identifier:"old-deadline",content:{data:{kind:"deadline",taskId:"a"}}}],
  nativePermissionGranted: async () => true,
  remind: jest.fn(async () => "deadline-n"),
  loanInterest: jest.fn(async () => "tick-n"),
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

const { remind, loanInterest, cancel } = require("../src/services/notifications") as {
  remind: jest.Mock;
  loanInterest: jest.Mock;
  cancel: jest.Mock;
};

beforeEach(() => {
  mockData = {
    ...emptyData(),
    onboarded: true,
    settings:{...emptyData().settings,quietStart:0,quietEnd:0},
    tasks: [
      {
        id: "a",
        title: "서론 쓰기",
        repeat: "none",
        category: "논문·공부",
        character: "professor",
        createdAt: Date.now() - 1000,
        due: Date.now() + 3600000,
        notification: "old-deadline",
      },
    ],
  };
  jest.clearAllMocks();
  mockUpdate.mockClear();
});

test("수락하면 15분 유예가 생기고 알림·이자 재촉을 다시 예약한다", async () => {
  render(<LoanScreen />);
  await act(async () => {
    fireEvent.press(screen.getByText("15분만 빌리기"));
  });
  expect(mockData.loans).toHaveLength(1);
  const loan = mockData.loans[0];
  expect(loan.returnAt - loan.takenAt).toBe(900000);
  expect(mockData.tasks[0].deferredUntil).toBe(loan.returnAt);
  expect(mockData.tasks[0].notification).toBe("deadline-n");
  expect(loan.ticks.every((t) => t.notification === "tick-n")).toBe(true);
  expect(cancel).toHaveBeenCalledWith("old-deadline");
  expect(remind).toHaveBeenCalled();
  expect(screen.getByText(/에 복귀하세요/)).toBeTruthy();
});

test("마감이 15분 안이면 빌리기를 막고 이유를 보여 준다", () => {
  mockData = {
    ...mockData,
    tasks: [{ ...mockData.tasks[0], due: Date.now() + 600000 }],
  };
  render(<LoanScreen />);
  expect(screen.queryByText("15분만 빌리기")).toBeNull();
  expect(screen.getByText(/빌려줄 시간이 없어요/)).toBeTruthy();
});

test("다른 일로 이미 빌린 중이면 대출 버튼이 아니라 안내를 보여 준다", () => {
  mockData = {
    ...mockData,
    loans: [
      {
        id: "l1",
        taskId: "other",
        characterId: "mom",
        actionId: "loan:other",
        takenAt: Date.now(),
        returnAt: Date.now() + 600000,
        principalMinutes: 15,
        tickMinutes: 5,
        ticks: [{ id: "first", at: Date.now() + 600000 }],
      },
    ],
  };
  render(<LoanScreen />);
  expect(screen.queryByText("15분만 빌리기")).toBeNull();
  expect(screen.getByText(/이미 빌린 시간이 있어요/)).toBeTruthy();
});
