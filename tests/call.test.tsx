import React from "react";
import { Text } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import Layout from "../app/_layout";
import Call from "../app/call/[taskId]";
import DemoCall from "../app/call";
import Onboarding from "../app/onboarding";
import { router } from "expo-router";
import { snoozeCall } from "../src/services/callSchedule";
import { lines } from "../src/content/lines";
import type { Data } from "../src/domain/types";
import { emptyData } from "../src/domain/types";

jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../src/services/lifecycle", () => ({ useLifecycle: () => {} }));
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  scheduleNotificationAsync: jest.fn(async () => "n"),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
}));

let mockData: Data;
const mockUpdate = jest.fn(async (change: (d: Data) => Data) => {
  mockData = change(mockData);
});
jest.mock("../src/services/store", () => ({
  hydrate: async () => "ok",
  reset: async () => {},
  useData: () => mockData,
  update: (change: (d: Data) => Data) => mockUpdate(change),
}));

jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));
jest.mock("../src/services/callSchedule", () => ({
  snoozeCall: jest.fn(async () => true),
}));
jest.mock("expo-audio", () => ({
  createAudioPlayer: () => ({ play: jest.fn(), remove: jest.fn() }),
  setAudioModeAsync: async () => {},
}));
jest.mock("expo-router", () => ({
  Stack: () => mockStack(),
  router: {
    canGoBack: () => true,
    back: () => mockBack(),
    push: jest.fn(),
    replace: jest.fn(),
  },
  useLocalSearchParams: () => mockParams,
}));

let mockParams: { taskId?: string; character?: string };
let mockBack: () => void;
function mockStack() {
  const [calling, setCalling] = React.useState(true);
  mockBack = () => setCalling(false);
  return calling ? <Call /> : <Text>이전 화면</Text>;
}

beforeEach(() => {
  jest.useFakeTimers();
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
  mockParams = { taskId: "a" };
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

test("거절하면 경고 배너와 변명하기 버튼이 뜨고 거절은 한 번만 기록된다", async () => {
  render(<Layout />);
  await screen.findByText("거절");
  fireEvent.press(screen.getByText("거절"));
  expect(screen.getByText("이전 화면")).toBeTruthy();
  const warning = screen.getByText(/^지도교수님 · /);
  expect(lines.professor.decline.map((s) => "지도교수님 · " + s)).toContain(
    warning.props.children,
  );
  expect(screen.getByText("변명하기")).toBeTruthy();
  expect(
    mockData.events.filter((e) => e.kind === "call_declined"),
  ).toHaveLength(1);
});

test("받으면 광기 대사가 출력되고 정상 종료에는 거절 경고가 없다", async () => {
  render(<Layout />);
  await screen.findByText("거절");
  fireEvent.press(screen.getByText("📞 받기"));
  act(() => jest.advanceTimersByTime(5000));
  expect(lines.professor.frenzy.some((s) => screen.queryByText(s))).toBe(true);
  fireEvent.press(screen.getByText("통화 종료"));
  expect(screen.getByText("이전 화면")).toBeTruthy();
  expect(screen.queryByText(/^지도교수님 · /)).toBeNull();
});

test("수신 화면은 남은 초를 갱신하고 한 번에 25분 집중을 연다", async () => {
  mockData.tasks[0].due = Date.now() + 582000;
  render(<Layout />);
  await screen.findByText("마감 9분 42초 전");
  act(() => jest.advanceTimersByTime(1000));
  expect(screen.getByText("마감 9분 41초 전")).toBeTruthy();
  fireEvent.press(screen.getByText("지금 25분 집중 시작"));
  expect(router.replace).toHaveBeenCalledWith({
    pathname: "/focus/[taskId]", params: { taskId: "a", start: "1" },
  });
});

test("통화를 5분 미루면 예약한 뒤 이전 화면으로 돌아간다", async () => {
  render(<Layout />);
  await screen.findByText("5분 뒤 다시 전화");
  await act(async () => { fireEvent.press(screen.getByText("5분 뒤 다시 전화")); });
  expect(snoozeCall).toHaveBeenCalledWith("a");
  expect(screen.getByText("이전 화면")).toBeTruthy();
  expect(mockData.events).toHaveLength(0);
});

test.each([["엄마", "mom"], ["지도교수님", "professor"], ["팀장님", "boss"]] as const)("%s 체험은 선택한 캐릭터를 전달하고 데이터를 저장하지 않는다", (name, character) => {
  const choose = render(<Onboarding />);
  fireEvent.press(screen.getByRole("radio", { name }));
  fireEvent.press(screen.getByText("지금 전화 받아보기"));
  expect(router.push).toHaveBeenCalledWith({ pathname: "/call", params: { character } });
  choose.unmount();
  mockParams = { character };
  render(<DemoCall />);
  expect(screen.getByText(name)).toBeTruthy();
  fireEvent.press(screen.getByText("📞 받기"));
  act(() => jest.advanceTimersByTime(5000));
  expect(lines[character].frenzy.some((s) => screen.queryByText(s))).toBe(true);
  fireEvent.press(screen.getByText("내일 할 일 등록하기"));
  expect(router.replace).toHaveBeenCalledWith({ pathname: "/tasks/new", params: { first: "1", character } });
  expect(mockUpdate).not.toHaveBeenCalled();
  expect(snoozeCall).not.toHaveBeenCalled();
});
