import React from "react";
import { Alert } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import Home from "../app/home";
import type { Data } from "../src/domain/types";

jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn() },
}));
jest.mock("expo-file-system", () => ({
  File: class {
    exists = false;
    delete() {}
  },
}));
jest.mock("../src/services/notifications", () => ({
  cancel: jest.fn(async () => {}),
}));

let mockData: Data;
const mockUpdate = jest.fn(async (change: (d: Data) => Data) => {
  mockData = change(mockData);
});
jest.mock("../src/services/store", () => ({
  useData: () => mockData,
  update: (change: (d: Data) => Data) => mockUpdate(change),
}));

const now = Date.now();
const base = (): Data => ({
  version: 1,
  onboarded: true,
  tasks: [
    {
      id: "a",
      title: "서론 쓰기",
      category: "논문·공부",
      character: "professor",
      createdAt: now - 1,
      due: now + 3600000,
    },
    {
      id: "b",
      title: "오타 난 일",
      category: "회사",
      character: "boss",
      createdAt: now - 1,
      due: now - 3600000,
      completion: { at: now - 1000, proof: { kind: "photo", uri: "file:///p.jpg" } },
    },
  ],
  sessions: [],
});

function confirm(title: string) {
  const call = (Alert.alert as jest.Mock).mock.calls.find((c) => c[0] === title);
  expect(call).toBeTruthy();
  const destructive = (call as unknown as [
    string,
    string,
    { text: string; onPress?: () => void }[],
  ])[2].find((b) => b.text === "지우기" || b.text === "되돌리기");
  act(() => destructive?.onPress?.());
}

beforeEach(() => {
  mockData = base();
  mockUpdate.mockClear();
  jest.spyOn(Alert, "alert").mockClear();
});
afterEach(() => jest.restoreAllMocks());

test("오타 난 할 일은 확인창을 거쳐 지워진다", async () => {
  render(<Home />);
  fireEvent.press(screen.getByText("이 할 일 지우기"));
  expect(Alert.alert).toHaveBeenCalledWith(
    "할 일을 지울까요?",
    expect.stringContaining("서론 쓰기"),
    expect.any(Array),
  );
  confirm("할 일을 지울까요?");
  expect(mockUpdate).toHaveBeenCalledTimes(1);
  expect(mockData.tasks.map((t) => t.id)).toEqual(["b"]);
});

test("완료한 일은 접혀 있다가 펼치면 보이고, 완료를 되돌릴 수 있다", async () => {
  render(<Home />);
  expect(screen.queryByText("오타 난 일")).toBeNull();
  fireEvent.press(screen.getByText("완료한 일 1건 보기"));
  expect(screen.getByText("오타 난 일")).toBeTruthy();
  // 마감보다 늦게 끝냈으므로 지각 완료로 표시한다(성적표에서는 실패에 포함).
  expect(screen.getByText(/지각 완료/)).toBeTruthy();
  fireEvent.press(screen.getByText("완료 취소"));
  confirm("완료를 취소할까요?");
  expect(mockUpdate).toHaveBeenCalledTimes(1);
  expect(mockData.tasks.find((t) => t.id === "b")?.completion).toBeUndefined();
});
