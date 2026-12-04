import React from "react";
import { Alert } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import Settings from "../app/settings";
import { snapshot, update } from "../src/services/store";
import { data, task } from "./fixtures";
import { defaultSettings } from "../src/domain/types";

const mockSync = jest.fn(async () => {});
const mockPermission = jest.fn();
const mockPick = jest.fn();
const mockRestore = jest.fn();
jest.mock("../src/services/backup", () => ({
  pickBackup: () => mockPick(), restoreBackup: (...args: unknown[]) => mockRestore(...args), exportBackup: jest.fn(),
}));
jest.mock("../src/services/callSchedule", () => ({ syncCallSchedule: () => mockSync() }));
jest.mock("../src/services/notifications", () => ({ permission: () => mockPermission() }));
jest.mock("@react-native-async-storage/async-storage", () => ({ setItem: jest.fn(async () => {}) }));
jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);
jest.mock("expo-router", () => ({ router: { canGoBack: () => false, replace: jest.fn() } }));

beforeEach(async () => {
  await update(() => data({ settings: { ...defaultSettings, enabled: false }, tasks: [task({ id: "a", title: "논문" })] }));
  jest.clearAllMocks();
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test("알림과 할 일별 음소거, 일일 한도를 설정하고 예약을 갱신한다", async () => {
  mockPermission.mockResolvedValue(true);
  render(<Settings />);
  expect(screen.getByText("시작 23:00")).toBeTruthy();
  expect(screen.getByText("종료 07:00")).toBeTruthy();
  await act(async () => { fireEvent(screen.getByLabelText("기기 알림 받기"), "valueChange", true); });
  expect(snapshot().settings).toMatchObject({ enabled: true, prompted: true });
  await act(async () => { fireEvent.press(screen.getByText("5회")); });
  expect(snapshot().settings.dailyLimit).toBe(5);
  await act(async () => { fireEvent.press(screen.getByText("무제한")); });
  expect(snapshot().settings.dailyLimit).toBeNull();
  await act(async () => { fireEvent(screen.getByLabelText("논문 전화 끄기"), "valueChange", true); });
  expect(snapshot().tasks[0].callsMuted).toBe(true);
  expect(mockSync).toHaveBeenCalledTimes(4);
});

test("기기 알림을 거절하면 실제 스위치가 꺼져 있고 설정으로 이동할 수 있다", async () => {
  mockPermission.mockResolvedValue(false);
  render(<Settings />);
  await act(async () => { fireEvent(screen.getByLabelText("기기 알림 받기"), "valueChange", true); });
  expect(snapshot().settings).toMatchObject({ enabled: false, prompted: true });
  expect(Alert.alert).toHaveBeenCalledWith("기기 알림 권한이 필요해요", expect.any(String), expect.any(Array));
});

test("백업 내용을 확인한 다음 덮어쓰기 버튼을 눌러야 복원한다", async () => {
  const imported = data();
  mockPick.mockResolvedValue(imported);
  mockRestore.mockResolvedValue({ notificationsSynced: true });
  render(<Settings />);
  await act(async () => { fireEvent.press(screen.getByText("백업 파일 복원")); });
  expect(mockRestore).not.toHaveBeenCalled();
  const actions = jest.mocked(Alert.alert).mock.calls[0][2];
  await act(async () => { actions?.find((button) => button.text === "덮어쓰기")?.onPress?.(); });
  expect(mockRestore).toHaveBeenCalledWith(imported);
});
