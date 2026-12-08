import React from "react";
import { AccessibilityInfo, AppState, Text } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import Layout from "../app/_layout";
import Call from "../app/call/[taskId]";
import Trial from "../app/trial";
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

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useIsFocused: () => true,
}));
jest.mock("../src/services/callSchedule", () => ({
  snoozeCall: jest.fn(async () => true),
}));
jest.mock("../src/services/awake", () => ({ useScreenAwake: jest.fn() }));
const mockRingPlayer = { play: jest.fn(), remove: jest.fn() };
jest.mock("expo-audio", () => ({
  createAudioPlayer: () => mockRingPlayer,
  setAudioModeAsync: async () => {},
}));
jest.mock("expo-router", () => ({
  Redirect: ({ href }: { href: string }) => require("react").createElement(require("react-native").Text, null, "이동 " + href),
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
  const onStateChange = jest.mocked(AppState.addEventListener).mock.calls.find(([event]) => event === "change")?.[1];
  await act(async () => { onStateChange?.("active"); });
  expect(mockRingPlayer.play).toHaveBeenCalledTimes(1);
  fireEvent.press(screen.getByRole("button", { name: "받기" }));
  expect(mockRingPlayer.remove).toHaveBeenCalledTimes(1);
  act(() => jest.advanceTimersByTime(5000));
  expect(screen.getByText(/‘서론 쓰기’ 진행 상황/)).toBeTruthy();
  expect(lines.professor.frenzy.some((s) => screen.queryByText(s, { exact: false }))).toBe(true);
  fireEvent.press(screen.getByText("통화 종료"));
  expect(screen.getByText("이전 화면")).toBeTruthy();
  expect(screen.queryByText(/^지도교수님 · /)).toBeNull();
});

test("모션 감소를 사용하면 응답 직후 대사 전체가 보인다", async () => {
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValueOnce(true);
  render(<Layout />);
  fireEvent.press(await screen.findByRole("button", { name: "받기" }));
  expect(lines.professor.frenzy.some(s => screen.queryByText(s, { exact: false }))).toBe(true);
});

test("수신 화면은 남은 초를 갱신하고 응답 후 25분 집중을 연다", async () => {
  mockData.tasks[0].due = Date.now() + 582000;
  render(<Layout />);
  await screen.findByText("마감 9분 42초 전");
  act(() => jest.advanceTimersByTime(1000));
  expect(screen.getByText("마감 9분 41초 전")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "지금 25분 집중 시작" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "받기" }));
  fireEvent.press(screen.getByRole("button", { name: "지금 25분 집중 시작" }));
  expect(router.replace).toHaveBeenCalledWith({
    pathname: "/focus/[taskId]", params: { taskId: "a", start: "1" },
  });
});

test("가출한 캐릭터의 할 일은 전화 대신 복귀 미션으로 안내한다", async () => {
  mockData.characterStates = [
    { characterId: "professor", failures: 2, runawayAt: Date.now() - 1000 },
  ];
  render(<Layout />);
  await screen.findByText("지금은 전화를 받을 수 없어요");
  expect(screen.getByText(/자리를 비웠어요/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "받기" })).toBeNull();
  expect(screen.queryByText(/^지도교수님 · /)).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "복귀 미션 가기" }));
  expect(router.replace).toHaveBeenCalledWith({
    pathname: "/mission/[characterId]", params: { characterId: "professor" },
  });
});

test("통화를 5분 미루면 예약한 뒤 이전 화면으로 돌아간다", async () => {
  render(<Layout />);
  const answer = await screen.findByRole("button", { name: "받기" });
  fireEvent.press(answer);
  await act(async () => { fireEvent.press(screen.getByText("5분 뒤 다시 전화")); });
  expect(snoozeCall).toHaveBeenCalledWith("a");
  expect(screen.getByText("이전 화면")).toBeTruthy();
  expect(mockData.events).toHaveLength(0);
});

test.each([["엄마", "mom"], ["지도교수님", "professor"], ["팀장님", "boss"]] as const)("%s 체험은 선택한 캐릭터를 전달하고 실제 할 일 없이 2분 체험을 시작한다", async (name, character) => {
  mockData = emptyData();
  const choose = render(<Onboarding />);
  fireEvent.press(screen.getByRole("radio", { name }));
  fireEvent.press(screen.getByText("지금 전화 받아보기"));
  expect(router.push).toHaveBeenCalledWith({ pathname: "/call", params: { character } });
  choose.unmount();
  mockParams = { character };
  const demo = render(<DemoCall />);
  expect(screen.getByText(name)).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "받기" }));
  act(() => jest.advanceTimersByTime(5000));
  expect(lines[character].frenzy.some((s) => screen.queryByText(s, { exact: false }))).toBe(true);
  await act(async () => { fireEvent.press(screen.getByText("2분만 시작")); });
  demo.rerender(<DemoCall />);
  expect(screen.getByText("이동 /trial")).toBeTruthy();
  expect(mockData.trial).toEqual({ character, end: Date.now() + 120000 });
  expect(mockData.tasks).toEqual([]);
  expect(mockData.sessions).toEqual([]);
  expect(snoozeCall).not.toHaveBeenCalled();
});

test("체험 도중 재진입하면 남은 시간부터 이어서 한 번만 도장을 받는다", async () => {
  const end = Date.now() + 120000;
  const tasks = mockData.tasks;
  mockData = { ...mockData, onboarded: false, trial: { character: "mom", end } };
  const first = render(<Trial />);
  expect(screen.getByText("2:00")).toBeTruthy();
  first.unmount();
  act(() => jest.advanceTimersByTime(90000));
  const again = render(<Trial />);
  expect(screen.getByText("0:30")).toBeTruthy();
  await act(async () => { jest.advanceTimersByTime(30000); });
  again.rerender(<Trial />);
  expect(screen.getByText("첫 완료 도장")).toBeTruthy();
  expect(mockData.trial?.completedAt).toBe(end);
  expect(mockData.tasks).toBe(tasks);
  expect(mockData.sessions).toEqual([]);
  expect(mockData.settings.prompted).toBe(false);
  await act(async () => { fireEvent.press(screen.getByText("오늘 해낸 일 보기")); });
  expect(mockData.onboarded).toBe(true);
  expect(router.replace).toHaveBeenCalledWith({ pathname: "/report", params: { view: "today" } });
});

test.each(["onboarding", "call", "trial"])("체험 건너뛰기(%s)는 도장을 찍지 않고 홈으로 간다", async route => {
  mockData = emptyData();
  if (route === "trial") mockData.trial = { character: "boss", end: Date.now() + 5000 };
  const View = route === "trial" ? Trial : route === "call" ? DemoCall : Onboarding;
  const tree = render(<View />);
  await act(async () => { fireEvent.press(screen.getByText("체험 건너뛰기")); });
  expect(mockData.onboarded).toBe(true);
  expect(mockData.trial).toBeUndefined();
  expect(mockData.settings.prompted).toBe(false);
  expect(mockData.tasks).toHaveLength(0);
  tree.rerender(<View />);
  expect(screen.getByText("이동 /home")).toBeTruthy();
});
