import AsyncStorage from "@react-native-async-storage/async-storage";
import { exportBackup, pickBackup, restoreBackup } from "../src/services/backup";
import { parseBackup, snapshot, update } from "../src/services/store";
import { data, task, session, loan } from "./fixtures";
import { noEntitlements } from "../src/domain/types";

const mockWrite = jest.fn();
const mockPick = jest.fn();
const mockShare = jest.fn();
const mockSync = jest.fn();
jest.mock("expo-file-system", () => ({
  Paths: { cache: "file:///cache" },
  File: Object.assign(class {
    uri = "file:///cache/backup.json";
    write = mockWrite;
  }, { pickFileAsync: (...args: unknown[]) => mockPick(...args) }),
}));
jest.mock("expo-sharing", () => ({
  isAvailableAsync: async () => true,
  shareAsync: (...args: unknown[]) => mockShare(...args),
}));
jest.mock("../src/services/callSchedule", () => ({ syncCallSchedule: () => mockSync() }));
jest.mock("@react-native-async-storage/async-storage", () => ({
  setItem: jest.fn(async () => {}),
}));

beforeEach(async () => {
  await update(() => data());
  jest.clearAllMocks();
});

function source() {
  return data({
    tasks: [task({ id: "a", repeat: "daily", callsMuted: true, notification: "source-deadline",
      completion: { at: 12000, proof: { kind: "photo", uri: "file:///private.jpg" } } })],
    sessions: [session({ id: "s", notification: "source-session" })],
    loans: [loan({ id: "l", ticks: [{ id: "first", at: 10, notification: "source-loan" }] })],
    missions: [{ id: "m", characterId: "mom", title: "정리", createdAt: 10,
      completedAt: 20, verification: { kind: "photo", at: 20, uri: "file:///mission.jpg" } }],
    customCharacters: [{ id: "custom:a", name: "친구", tone: "mom", createdAt: 5, photoUri: "file:///custom.jpg" }],
    entitlements: { pro: true, packs: ["boss"], source: "store", updatedAt: 10 },
    widget: { dueToday: 2, generatedAt: 1, debtMinutes: 5, line: "old", link: "/old" },
  });
}

test("내보낸 JSON은 다른 기기에서 열리고 완료 기록과 사진 인증 종류를 유지한다", async () => {
  await update(() => source());
  await exportBackup();
  const raw = mockWrite.mock.calls[0][0] as string;
  expect(mockShare).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ mimeType: "application/json" }));
  expect(raw).not.toMatch(/file:\/\/|source-deadline|source-loan|source-session|"widget"|"entitlements"|"prompted"/);
  mockPick.mockResolvedValue({ text: async () => raw });
  const backup = await pickBackup();
  expect(backup?.tasks[0]).toMatchObject({ repeat: "daily", callsMuted: true, completion: { at: 12000, proof: { kind: "photo" } } });
  expect(backup?.missions[0].verification).toEqual({ at: 20, kind: "photo" });
  expect(backup?.customCharacters[0].photoUri).toBeUndefined();
});

test("복원은 기기의 결제 권한·알림 선택을 보존하고 원래 기기의 예약·경로를 폐기한다", async () => {
  await update((d) => ({ ...d, settings: { ...d.settings, prompted: true } }));
  const imported = parseBackup(JSON.stringify(source()));
  expect(await restoreBackup(imported)).toEqual({ notificationsSynced: true });
  const saved = snapshot();
  expect(saved.entitlements).toEqual(noEntitlements);
  expect(saved.settings.prompted).toBe(true);
  expect(saved.tasks[0].completion?.proof).toEqual({ kind: "photo" });
  expect(JSON.stringify(saved)).not.toMatch(/file:\/\/|source-deadline|source-loan|source-session|"widget"/);
  expect(mockSync).toHaveBeenCalledTimes(1);
});

test("파일 취소·손상 또는 저장 실패 시 현재 기록과 기존 알림을 유지한다", async () => {
  const before = snapshot();
  mockPick.mockRejectedValueOnce(new Error("File picking was cancelled by the user"));
  expect(await pickBackup()).toBeUndefined();
  mockPick.mockResolvedValueOnce({ text: async () => '{"version":2}' });
  await expect(pickBackup()).rejects.toThrow();
  (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(Error("disk full"));
  await expect(restoreBackup(source())).rejects.toThrow("disk full");
  expect(snapshot()).toBe(before);
  expect(mockSync).not.toHaveBeenCalled();
});

test("복원 저장 후 알림 갱신 실패는 데이터 복원 실패와 구분한다", async () => {
  mockSync.mockRejectedValueOnce(Error("OS"));
  expect(await restoreBackup(source())).toEqual({ notificationsSynced: false });
  expect(snapshot().tasks).toHaveLength(1);
});

test("사진을 첨부한 백업은 복원 기기 문서 경로에 다시 쓴다", async () => {
  const imported = { ...source(), photos:[{owner:"task" as const,id:"a",jpeg:"/9j/2Q=="}] };
  await restoreBackup(imported);
  expect(mockWrite).toHaveBeenCalledWith("/9j/2Q==", {encoding:"base64"});
  expect(snapshot().tasks[0].completion?.proof).toMatchObject({kind:"photo",uri:expect.any(String)});
});
