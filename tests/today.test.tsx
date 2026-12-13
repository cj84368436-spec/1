import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import Today from "../app/(tabs)/today";
import { router } from "expo-router";
import { NOW as now } from "./fixtures";
import type { Data } from "../src/domain/types";
import { emptyData } from "../src/domain/types";

jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn() },
}));

jest.mock("@react-native-async-storage/async-storage", () => ({}));
let mockData: Data;
jest.mock("../src/services/store", () => ({
  useData: () => mockData,
}));

beforeAll(() => jest.useFakeTimers({ now }));
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  mockData = {
    ...emptyData(),
    onboarded: true,
    tasks: [
      {
        id: "b",
        title: "오타 난 일",
        repeat: "none",
        category: "회사",
        character: "boss",
        createdAt: now - 7200000,
        due: now - 3600000,
        completion: { at: now, proof: { kind: "hold" } },
      },
    ],
  };
});

test("오늘 해낸 일은 첫 체험 도장과 오늘 완료한 실제 일만 보여 준다", () => {
  mockData.trial = { character: "mom", end: now, completedAt: now };
  mockData.tasks.push({
    ...mockData.tasks[0],
    id: "old",
    title: "어제 한 일",
    completion: { at: now - 86400000, proof: { kind: "hold" } },
  });
  render(<Today />);
  expect(screen.getByText("첫 체험 · 2분 완료 도장")).toBeTruthy();
  expect(screen.getByText("오타 난 일")).toBeTruthy();
  expect(screen.queryByText("어제 한 일")).toBeNull();
  // 카드만 나열하지 않고 오늘 몇 개를 해냈는지 결산해 준다.
  expect(screen.getByText("1개 해냈어요")).toBeTruthy();
  expect(screen.getByText(/지각 완료/)).toBeTruthy();
});

test("오늘 해낸 일에서 주간 성적표로 이어진다", () => {
  render(<Today />);
  fireEvent.press(screen.getByText("주간 성적표 보기"));
  expect(router.push).toHaveBeenCalledWith("/report");
});

test("홈으로는 웹에서도 반응하도록 홈 경로로 replace한다", () => {
  render(<Today />);
  fireEvent.press(screen.getByText("홈으로"));
  expect(router.replace).toHaveBeenCalledWith("/home");
});

test("오늘 한 일이 없으면 빈 안내를 보여 준다", () => {
  mockData.tasks = [];
  render(<Today />);
  expect(screen.getByText("오늘 완료한 일이 아직 없어요.")).toBeTruthy();
});
