import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import Report from "../app/(tabs)/report";
import { router } from "expo-router";
import { NOW as now } from "./fixtures";
import type { Data } from "../src/domain/types";
import { emptyData } from "../src/domain/types";

jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ taskId: "b", view: mockView }),
  router: { replace: jest.fn(), push: jest.fn() },
}));

jest.mock("@react-native-async-storage/async-storage", () => ({}));
let mockView: string | undefined;
let mockData: Data;
jest.mock("../src/services/store", () => ({
  useData: () => mockData,
}));

beforeAll(() => jest.useFakeTimers({ now }));
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  mockView = undefined;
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
        completion: {
          at: now - 1000,
          proof: { kind: "photo", uri: "file:///proof/b.jpg" },
        },
      },
    ],
    events: [
      { id: "e1", actionId: "p", kind: "postponed", at: now - 10000 },
      { id: "e2", actionId: "d", kind: "call_declined", at: now - 9000 },
    ],
    sessions: [
      {
        id: "s",
        taskId: "b",
        minutes: 25,
        start: now - 2000000,
        end: now - 100000,
        exits: 3,
        warn: false,
        status: "finished",
      },
    ],
    loans: [
      {
        id: "l",
        taskId: "b",
        characterId: "boss",
        actionId: "loan:b",
        takenAt: now - 8000,
        returnAt: now + 900000,
        principalMinutes: 15,
        tickMinutes: 5,
        ticks: [{ id: "first", at: now + 900000 }],
      },
    ],
  };
});

test("완료 상세에서 내가 찍은 인증 사진을 다시 볼 수 있다", () => {
  render(<Report />);
  expect(screen.getByLabelText("내가 찍은 인증 사진")).toHaveProp("source", {
    uri: "file:///proof/b.jpg",
  });
  expect(screen.getByText(/사진 인증/)).toBeTruthy();
  expect(screen.getAllByText(/지각 완료/).length).toBeGreaterThanOrEqual(1);
});

test("주간 성적표에 달성률·미룬 횟수·도망 횟수·딴짓 빚·한줄평이 나온다", () => {
  render(<Report />);
  expect(screen.getByText(/달성률/)).toBeTruthy();
  expect(screen.getByLabelText("미룬 횟수 1회")).toBeTruthy();
  expect(screen.getByLabelText("도망 횟수 3회")).toBeTruthy();
  expect(screen.getByLabelText("전화 거절 1회")).toBeTruthy();
  expect(screen.getByLabelText("딴짓 빚 15분")).toBeTruthy();
  expect(screen.getByLabelText("주간 등급 F")).toBeTruthy();
  expect(screen.getByText(/이번 주 가출은 0회/)).toBeTruthy();
  expect(screen.getByText(/팀장님의 한줄평/)).toBeTruthy();
  expect(screen.getByText("공유 카드 만들기")).toBeTruthy();
});

test("집계할 마감이 없으면 달성률 대신 '집계 전'으로 표시한다", () => {
  mockData = { ...mockData, tasks: [], sessions: [], loans: [], events: [] };
  render(<Report />);
  expect(screen.getByText(/집계 전/)).toBeTruthy();
  expect(screen.queryByText(/한줄평/)).toBeNull();
});

test("성적표는 view=today 파라미터가 남아 있어도 주간 성적표를 보여 준다", () => {
  // '오늘 해낸 일'은 /today 화면으로 빠졌다. 예전 링크(/report?view=today)로 들어와도
  // 성적표 탭은 주간 성적표를 그대로 보여 줘야 한다(탭이 '오늘 해낸 일'에 갇히던 문제).
  mockView = "today";
  render(<Report />);
  expect(screen.getByText("게으름 성적표")).toBeTruthy();
  expect(screen.getByText(/달성률/)).toBeTruthy();
  expect(screen.queryByText("오늘 해낸 일")).toBeNull();
});

test("상세 성적표의 홈으로는 웹에서도 홈으로 이동한다", () => {
  render(<Report />);
  fireEvent.press(screen.getByText("홈으로"));
  expect(router.replace).toHaveBeenCalledWith("/home");
});
