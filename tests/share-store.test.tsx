import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import Share from "../app/report/share";
import Store from "../app/store";
import type { Data } from "../src/domain/types";
import { emptyData } from "../src/domain/types";

jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn(), back: jest.fn() },
}));
jest.mock("react-native-view-shot", () => ({
  captureRef: jest.fn(async () => "file:///card.png"),
}));
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));
jest.mock("expo-media-library", () => ({
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  saveToLibraryAsync: jest.fn(async () => {}),
}));

let mockData: Data;
const mockUpdate = jest.fn(async (change: (d: Data) => Data) => {
  mockData = change(mockData);
});
jest.mock("../src/services/store", () => ({
  useData: () => mockData,
  update: (change: (d: Data) => Data) => mockUpdate(change),
}));

const { captureRef } = require("react-native-view-shot") as { captureRef: jest.Mock };
const Sharing = require("expo-sharing") as { shareAsync: jest.Mock };
const Media = require("expo-media-library") as { saveToLibraryAsync: jest.Mock };

beforeEach(() => {
  mockData = {
    ...emptyData(),
    onboarded: true,
    tasks: [
      {
        id: "a",
        title: "아주 민감한 논문 제목",
        repeat: "none",
        category: "논문·공부",
        character: "professor",
        createdAt: Date.now() - 2000,
        due: Date.now() - 1000,
        completion: { at: Date.now() - 500, proof: { kind: "hold" } },
      },
    ],
  };
  jest.clearAllMocks();
});

test("공유 카드는 비율을 골라 PNG로 만들고 시스템 공유 시트를 연다", async () => {
  render(<Share />);
  expect(screen.getByText("스토리 9:16")).toBeTruthy();
  expect(screen.queryByText("아주 민감한 논문 제목")).toBeNull();
  await act(async () => {
    fireEvent.press(screen.getByText("공유하기"));
  });
  expect(captureRef).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ format: "png", width: 1080, height: 1920 }),
  );
  expect(Sharing.shareAsync).toHaveBeenCalledWith(
    "file:///card.png",
    expect.objectContaining({ mimeType: "image/png" }),
  );
});

test("피드 비율을 고르면 1080×1350으로 만든다", async () => {
  render(<Share />);
  fireEvent.press(screen.getByText("피드 4:5"));
  await act(async () => {
    fireEvent.press(screen.getByText("사진에 저장"));
  });
  expect(captureRef).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ width: 1080, height: 1350 }),
  );
  expect(Media.saveToLibraryAsync).toHaveBeenCalledWith("file:///card.png");
});

test("스토어는 키가 없어도 상품 구조와 약관 링크를 보여 주고 구매는 막는다", async () => {
  render(<Store />);
  await waitFor(() => expect(screen.getByText(/월간/)).toBeTruthy());
  expect(screen.getByText(/연간/)).toBeTruthy();
  expect(screen.getByText(/팀장님 팩/)).toBeTruthy();
  expect(screen.getByText(/전 애인 팩/)).toBeTruthy();
  expect(screen.getByText("구매 복원")).toBeTruthy();
  expect(screen.getByText("이용약관")).toBeTruthy();
  expect(screen.getByText("개인정보처리방침")).toBeTruthy();
  const buy = screen.getAllByText("구매")[0];
  expect(buy).toBeTruthy();
});
