import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import Mission from "../app/mission/[characterId]";
import type { Data } from "../src/domain/types";
import { emptyData } from "../src/domain/types";

jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn(), dismissTo: jest.fn() },
  useLocalSearchParams: () => ({ characterId: "professor" }),
  useFocusEffect: () => {},
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "m-1" }));
jest.mock("expo-file-system", () => ({
  File: class {
    exists = false;
    uri = "file:///mission.jpg";
    delete() {}
    move() {}
  },
  Paths: { document: "/doc" },
}));
jest.mock("expo-camera", () => ({
  CameraView: () => null,
  useCameraPermissions: () => [null, async () => ({ granted: true })],
}));
jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));

let mockData: Data;
const mockUpdate = jest.fn(async (change: (d: Data) => Data) => {
  mockData = change(mockData);
});
jest.mock("../src/services/store", () => ({
  useData: () => mockData,
  update: (change: (d: Data) => Data) => mockUpdate(change),
  snapshot: () => mockData,
}));

beforeEach(() => {
  jest.useFakeTimers();
  mockData = {
    ...emptyData(),
    onboarded: true,
    characterStates: [
      { characterId: "professor", failures: 2, runawayAt: Date.now() - 1000 },
    ],
    tasks: [
      {
        id: "a",
        title: "서론 쓰기",
        repeat: "none",
        category: "논문·공부",
        character: "professor",
        createdAt: Date.now() - 2000,
        due: Date.now() + 3600000,
      },
    ],
  };
  mockUpdate.mockClear();
});
afterEach(() => jest.useRealTimers());

test("빈자리에서 작은 미션을 고르면 그 미션 하나만 진행된다", async () => {
  const tree = render(<Mission />);
  expect(screen.getByText("지도교수님의 빈자리")).toBeTruthy();
  await act(async () => {
    fireEvent.press(screen.getByText("책상 위 물건 하나 치우기"));
  });
  expect(mockData.missions).toHaveLength(1);
  expect(mockData.missions[0].title).toBe("책상 위 물건 하나 치우기");
  tree.rerender(<Mission />);
  expect(screen.getByText("오늘의 복귀 미션")).toBeTruthy();
});

test("3초 양심 체크로 인증하면 캐릭터가 복귀하고 미션은 끝난다", async () => {
  mockData = {
    ...mockData,
    missions: [
      {
        id: "m1",
        characterId: "professor",
        title: "책상 위 물건 하나 치우기",
        createdAt: Date.now() - 500,
      },
    ],
  };
  render(<Mission />);
  const hold = screen.getByText(/3초 길게 누르기/);
  await act(async () => {
    fireEvent(hold, "pressIn");
    jest.advanceTimersByTime(3200);
  });
  expect(mockData.missions[0].completedAt).toBeTruthy();
  expect(mockData.characterStates[0].runawayAt).toBeUndefined();
  expect(mockData.characterStates[0].failures).toBe(0);
  expect(screen.getByText(/돌아왔어요/)).toBeTruthy();
});

test("가출하지 않은 캐릭터는 미션 화면 대신 이미 복귀했다고 알려 준다", () => {
  mockData = { ...mockData, characterStates: [] };
  render(<Mission />);
  expect(screen.getByText("이미 돌아왔어요")).toBeTruthy();
});
