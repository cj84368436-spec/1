import React from "react";
import { Text } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import Layout from "../app/_layout";
import Call from "../app/call/[taskId]";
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
  },
  useLocalSearchParams: () => ({ taskId: "a" }),
}));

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
        category: "논문·공부",
        character: "professor",
        createdAt: Date.now(),
        due: Date.now() + 3600000,
      },
    ],
  };
  mockUpdate.mockClear();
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
