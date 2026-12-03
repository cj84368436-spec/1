import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import Excuse from "../app/excuse/[taskId]";
import type { Data } from "../src/domain/types";
import { emptyData } from "../src/domain/types";
import { excuseReplies } from "../src/content/excuses";

jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn(), dismissTo: jest.fn() },
  useLocalSearchParams: () => ({ taskId: "a" }),
}));

let mockData: Data;
const mockUpdate = jest.fn(async (change: (d: Data) => Data) => {
  mockData = change(mockData);
});
jest.mock("../src/services/store", () => ({
  useData: () => mockData,
  update: (change: (d: Data) => Data) => mockUpdate(change),
}));

beforeEach(() => {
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
        createdAt: Date.now() - 1000,
        due: Date.now() + 3600000,
      },
    ],
  };
  mockUpdate.mockClear();
});

test("프리셋을 고르면 그 유형의 반박 대사가 나오고 대출로 이어진다", () => {
  render(<Excuse />);
  fireEvent.press(screen.getByText("피곤함"));
  fireEvent.press(screen.getByText("받아치기"));
  const shown = excuseReplies.professor.tired.some((text) =>
    screen.queryByText(text),
  );
  expect(shown).toBe(true);
  fireEvent.press(screen.getByText("지금 하기"));
  expect(router.replace).toHaveBeenCalledWith({
    pathname: "/focus/[taskId]", params: { taskId: "a", start: "1" },
  });
  expect(screen.getByText("15분만 딴짓 빌리기")).toBeTruthy();
  expect(mockData.events[0]).toMatchObject({
    kind: "excuse",
    excuseType: "tired",
    taskId: "a",
  });
});

test("자유 입력은 기기 안에서 분류하고 원문은 저장하지 않는다", () => {
  render(<Excuse />);
  fireEvent.changeText(screen.getByLabelText("변명 직접 입력"), "시간이 없어서 못 해");
  fireEvent.press(screen.getByText("받아치기"));
  expect(mockData.events[0].excuseType).toBe("busy");
  expect(JSON.stringify(mockData.events[0])).not.toContain("시간이 없어서");
  expect(
    excuseReplies.professor.busy.some((text) => screen.queryByText(text)),
  ).toBe(true);
});

test("프리셋을 고르지 않고 빈 입력이면 기본 반박을 보여 준다", () => {
  render(<Excuse />);
  fireEvent.press(screen.getByText("받아치기"));
  expect(mockData.events[0].excuseType).toBe("other");
  expect(
    excuseReplies.professor.other.some((text) => screen.queryByText(text)),
  ).toBe(true);
});
