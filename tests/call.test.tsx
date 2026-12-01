import React from "react";
import { Text } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import Layout from "../app/_layout";
import Call from "../app/call/[taskId]";
import { lines } from "../src/content/lines";

jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../src/services/lifecycle", () => ({ useLifecycle: () => {} }));
jest.mock("../src/services/store", () => ({
  hydrate: async () => {},
  useData: () => ({
    tasks: [{ id: "a", title: "서론 쓰기", character: "professor" }],
  }),
}));
jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));
jest.mock("expo-audio", () => ({
  createAudioPlayer: () => ({ play: jest.fn(), remove: jest.fn() }),
  setAudioModeAsync: async () => {},
}));
jest.mock("expo-router", () => ({
  Stack: () => mockStack(),
  router: { canGoBack: () => true, back: () => mockBack() },
  useLocalSearchParams: () => ({ taskId: "a" }),
}));

let mockBack: () => void;
function mockStack() {
  const [calling, setCalling] = React.useState(true);
  mockBack = () => setCalling(false);
  return calling ? <Call /> : <Text>이전 화면</Text>;
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
test("거절하면 이전 화면에 담당 캐릭터 경고가 잠시 표시된다", async () => {
  render(<Layout />);
  await screen.findByText("거절");
  fireEvent.press(screen.getByText("거절"));
  expect(screen.getByText("이전 화면")).toBeTruthy();
  const warning = screen.getByText(/^지도교수님 · /);
  expect(lines.professor.decline.map((s) => "지도교수님 · " + s)).toContain(
    warning.props.children,
  );
  act(() => jest.advanceTimersByTime(3599));
  expect(screen.getByText(/^지도교수님 · /)).toBeTruthy();
  act(() => jest.advanceTimersByTime(1));
  expect(screen.queryByText(/^지도교수님 · /)).toBeNull();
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
