import React from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { fireEvent, renderRouter, screen, testRouter } from "expo-router/testing-library";
import MainTabs from "../app/(tabs)/_layout";

beforeAll(() => Ionicons.loadFont());

jest.mock("@react-native-async-storage/async-storage", () => ({}));

const routes = {
  _layout: () => <Stack screenOptions={{ headerShown: false }} />,
  "(tabs)/_layout": MainTabs,
  "(tabs)/home": () => <Text>지금 할 일</Text>,
  "(tabs)/report": () => <Text>{useLocalSearchParams().view === "today" ? "오늘 해낸 일" : "주간 달성률"}</Text>,
  "(tabs)/store": () => <Text>{useLocalSearchParams().pack ? "선택한 팩" : "전체 스토어"}</Text>,
  "call/[taskId]": () => <Text>수신 전화</Text>,
};

test("홈·성적표·스토어 탭은 기존 주소로 이동하고 통화 화면에는 표시되지 않는다", () => {
  const tree = renderRouter(routes, { initialUrl: "/home" });
  fireEvent.press(screen.getByTestId("tab-report"));
  expect(tree.getPathname()).toBe("/report");
  expect(screen.getByText("주간 달성률")).toBeTruthy();
  fireEvent.press(screen.getByTestId("tab-store"));
  expect(tree.getPathname()).toBe("/store");
  fireEvent.press(screen.getByTestId("tab-home"));
  expect(tree.getPathname()).toBe("/home");
  testRouter.push("/call/a");
  expect(screen.queryByTestId("tab-home")).toBeNull();
  expect(screen.getByText("수신 전화")).toBeTruthy();
});

test.each([
  ["/report?view=today", "tab-report", "오늘 해낸 일", "주간 달성률"],
  ["/store?pack=boss", "tab-store", "선택한 팩", "전체 스토어"],
])("상세 링크 %s에서 탭을 누르면 기본 화면을 연다", (url, tab, detail, overview) => {
  renderRouter(routes, { initialUrl: url });
  expect(screen.getByText(detail)).toBeTruthy();
  fireEvent.press(screen.getByTestId(tab));
  expect(screen.getByText(overview)).toBeTruthy();
});
