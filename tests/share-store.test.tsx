import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import Share from "../app/report/share";
import CharacterSample from "../app/characters/sample";
import { loadCatalog, purchase } from "../src/services/purchases";
import { line } from "../src/content/select";
import { productIds } from "../src/content/store";
import { router } from "expo-router";
import * as Speech from "expo-speech";
import Store from "../app/(tabs)/store";
import type { Data } from "../src/domain/types";
import { emptyData } from "../src/domain/types";

jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => mockParams,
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

jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));
jest.mock("expo-speech", () => ({ speak: jest.fn(), stop: jest.fn(async () => {}) }));
jest.mock("../src/services/purchases", () => ({
  loadCatalog: jest.fn(), purchase: jest.fn(), restore: jest.fn(),
}));
let mockParams: Record<string, string> = {};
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
  mockParams = {};
  jest.mocked(loadCatalog).mockResolvedValue({ mode: "unavailable", products: [] });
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
  expect(screen.getAllByText("샘플 듣기")).toHaveLength(4);
  expect(screen.getByRole("button", { name: /월간/ })).toBeDisabled();
});

test("스토어가 연결되지 않아도 월간·연간·캐릭터 팩 가격을 숨기지 않는다", async () => {
  jest.mocked(loadCatalog).mockResolvedValue({ mode: "unavailable", products: [] });
  render(<Store />);
  await screen.findByText(/지금은 스토어에 연결할 수 없어요/);
  expect(screen.getByText(/월간 Pro · ₩[\d,]+\/월/)).toBeTruthy();
  expect(screen.getByText(/연간 Pro · ₩[\d,]+\/년/)).toBeTruthy();
  expect(screen.getAllByText(/₩[\d,]+ · 영구 소장/)).toHaveLength(4);
  expect(screen.getByText(/표시한 금액은 앱에 안내된 기준 가격/)).toBeTruthy();
});

test("잠금 캐릭터 선택은 한국어 샘플을 재생하며 직접 팩을 열어야 구매할 수 있다", async () => {
  mockParams = { character: "coach" };
  const sample = render(<CharacterSample />);
  const phrase = line("coach", "urgent", 0);
  expect(screen.getByText(phrase)).toBeTruthy();
  expect(Speech.speak).toHaveBeenCalledWith(phrase, expect.objectContaining({ language: "ko-KR" }));
  fireEvent.press(screen.getByText("샘플 다시 듣기"));
  expect(Speech.speak).toHaveBeenCalledTimes(2);
  fireEvent.press(screen.getByText("헬스장 관장님 팩 보기"));
  expect(router.push).toHaveBeenCalledWith({ pathname: "/store", params: { pack: "coach" } });
  expect(purchase).not.toHaveBeenCalled();
  sample.unmount();
  expect(Speech.stop).toHaveBeenCalled();
  mockParams = { pack: "coach" };
  jest.mocked(loadCatalog).mockResolvedValue({ mode: "ready", products: [{ id: productIds.packCoach, title: "관장님 팩", kind: "pack", priceLabel: "₩3,300" }] });
  jest.mocked(purchase).mockResolvedValue({ ok: false, reason: "cancelled" });
  render(<Store />);
  const buy = await screen.findByText("영구 소장 · ₩3,300");
  expect(screen.queryByText(/월간/)).toBeNull();
  expect(purchase).not.toHaveBeenCalled();
  await act(async () => { fireEvent.press(buy); });
  expect(purchase).toHaveBeenCalledWith(productIds.packCoach);
});

test("Pro로 사용할 수 있는 캐릭터와 단건으로 영구 소장한 캐릭터를 구분한다", async () => {
  mockData.entitlements = { ...mockData.entitlements, pro: true, packs: ["boss"] };
  render(<Store />);
  await screen.findByText(/지금은 스토어에 연결할 수 없어요/);
  expect(screen.getByText("팀장님 팩 · 영구 소장 중")).toBeTruthy();
  expect(screen.getByText("헬스장 관장님 팩 · 구독 중 사용")).toBeTruthy();
});

test("대사 체험 중 마감과 칭찬을 바꿔도 결제는 시작하지 않는다", () => {
  mockParams = {character: "coach"};
  render(<CharacterSample/>);
  fireEvent.press(screen.getByText("마감"));
  expect(screen.getByText(line("coach","frenzy",0))).toBeTruthy();
  fireEvent.press(screen.getByText("칭찬"));
  expect(screen.getByText(line("coach","praise",0))).toBeTruthy();
  expect(purchase).not.toHaveBeenCalled();
});

test("완료 보상은 칭찬부터 조용히 열고 Pro 비교만으로 결제를 시작하지 않는다", () => {
  mockParams = { character: "coach", scene: "praise" };
  render(<CharacterSample />);
  expect(screen.getByText(line("coach", "praise", 0))).toBeTruthy();
  expect(Speech.speak).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText("네 명 모두 쓰는 Pro 비교하기"));
  expect(router.push).toHaveBeenCalledWith("/store");
  expect(purchase).not.toHaveBeenCalled();
});
