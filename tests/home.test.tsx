import React from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Alert } from "react-native";
import { router } from "expo-router";
import { session } from "./fixtures";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { idleLines, nightIdleLines } from "../src/content/lines";
import Home from "../app/(tabs)/home";
import type { Data } from "../src/domain/types";
import { emptyData } from "../src/domain/types";

beforeAll(() => Ionicons.loadFont());

jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() },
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
jest.mock("../src/services/callSchedule", () => ({syncCallSchedule: jest.fn(async()=>{})}));
jest.mock("../src/services/widget", () => ({
  buildWidget: () => ({
    generatedAt: 0,
    dueToday: 1,
    debtMinutes: 0,
    line: "지켜보고 있어요.",
    link: "jebaljomhae://home",
  }),
  widgetLines: () => ({
    small: "오늘 마감 1건",
    medium: "서론 쓰기 · 60분 남음",
    line: "지켜보고 있어요.",
  }),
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
  ...emptyData(),
  onboarded: true,
  tasks: [
    {
      id: "a",
      title: "서론 쓰기",
      repeat: "none",
      category: "논문·공부",
      character: "professor",
      createdAt: now - 1,
      due: now + 3600000,
    },
    {
      id: "b",
      title: "오타 난 일",
      repeat: "none",
      category: "회사",
      character: "boss",
      createdAt: now - 1,
      due: now - 3600000,
      completion: {
        at: now - 1000,
        proof: { kind: "photo", uri: "file:///p.jpg" },
      },
    },
  ],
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
  fireEvent.press(screen.getByLabelText("서론 쓰기 더보기"));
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
  fireEvent.press(screen.getByRole("button", { name: "할 일 관리" }));
  fireEvent.press(screen.getByText("완료한 일 1건 보기"));
  expect(screen.getByText("오타 난 일")).toBeTruthy();
  expect(screen.getByText(/지각 완료/)).toBeTruthy();
  fireEvent.press(screen.getByText("완료 취소"));
  confirm("완료를 취소할까요?");
  expect(mockUpdate).toHaveBeenCalledTimes(1);
  expect(mockData.tasks.find((t) => t.id === "b")?.completion).toBeUndefined();
});

test("더보기에서 변명과 대출을 열고 위젯은 성적표에서 확인한다", () => {
  render(<Home />);
  expect(screen.queryByText("변명 변기통")).toBeNull();
  fireEvent.press(screen.getByLabelText("서론 쓰기 더보기"));
  expect(screen.getByText("변명 변기통")).toBeTruthy();
  expect(screen.getByText("15분만 딴짓 빌리기")).toBeTruthy();
  expect(screen.queryByText("오늘 마감 1건")).toBeNull();
});

test("홈에서 집중 시간을 바로 설정할 수 있다", () => {
  render(<Home />);
  fireEvent.press(screen.getByRole("button", { name: "집중 시간 설정" }));
  expect(router.push).toHaveBeenLastCalledWith("/focus/a");
});

test("홈 위쪽 무대에 가장 급한 할 일의 캐릭터가 잔소리를 띄운다", () => {
  render(<Home />);
  expect(screen.getByTestId("walking-stage")).toBeTruthy();
  expect(screen.getByLabelText("지도교수님 다른 잔소리 듣기")).toBeTruthy();
});

test.each([[12, idleLines[0]], [2, nightIdleLines[0]]] as const)(
  "할 일이 없으면 %i시의 대사와 등록 버튼을 보여 준다", (hour, greeting) => {
  jest.spyOn(Date, "now").mockReturnValue(new Date(2026, 5, 1, hour).getTime());
  mockData = { ...mockData, tasks: [] };
  render(<Home />);
  expect(screen.getByTestId("walking-stage")).toBeTruthy();
  expect(screen.getByText(greeting)).toBeTruthy();
  expect(screen.getByText("남은 할 일이 없어요")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "할 일 등록" }));
  expect(router.push).toHaveBeenLastCalledWith("/tasks/new");
});

test("가출한 캐릭터는 홈에 빈자리 카드로 남고 복귀 미션으로 이어진다", () => {
  mockData = {
    ...mockData,
    characterStates: [
      { characterId: "professor", failures: 2, runawayAt: now - 1000 },
    ],
  };
  render(<Home />);
  fireEvent.press(screen.getByRole("button", { name: "할 일 관리" }));
  expect(screen.getByText(/지도교수님.*나갔어요/)).toBeTruthy();
  expect(screen.getByText("복귀 미션 고르기")).toBeTruthy();
  expect(screen.getByText(/나갔어요/)).toBeTruthy();
  // 무대에도 캐릭터 대신 빈자리가 남는다.
  expect(within(screen.getByTestId("walking-stage")).getByText("지도교수님 · 자리 비움")).toBeTruthy();
  expect(screen.queryByLabelText("지도교수님 다른 잔소리 듣기")).toBeNull();
});

test("가출한 캐릭터를 맡은 할 일은 채찍질 대신 복귀 미션으로 바뀐다", () => {
  mockData = {
    ...mockData,
    characterStates: [
      { characterId: "professor", failures: 2, runawayAt: now - 1000 },
    ],
  };
  render(<Home />);
  fireEvent.press(screen.getByLabelText("서론 쓰기 더보기"));
  expect(screen.queryByText("지금 채찍질")).toBeNull();
  fireEvent.press(screen.getByText("복귀 미션"));
  expect(router.push).toHaveBeenLastCalledWith({
    pathname: "/mission/[characterId]", params: { characterId: "professor" },
  });
});

test("기기 알림과 할 일 자동 전화가 꺼져도 직접 전화할 수 있다", () => {
  mockData.settings.enabled = false;
  mockData.tasks[0].callsMuted = true;
  render(<Home />);
  const push = require("expo-router").router.push;
  fireEvent.press(screen.getByLabelText("서론 쓰기 더보기"));
  fireEvent.press(screen.getByText("지금 채찍질"));
  expect(push).toHaveBeenLastCalledWith("/call/a");
});

test("지금 할 일 하나만 먼저 보여 주고 2분 시작을 연결한다", () => {
  mockData.tasks.push({ ...mockData.tasks[0], id: "next", title: "다음 할 일", due: now + 7200000 });
  render(<Home />);
  expect(screen.queryByText("다음 할 일")).toBeNull();
  fireEvent.press(screen.getByText("지금 2분만 시작하기"));
  expect(require("expo-router").router.push).toHaveBeenLastCalledWith({
    pathname: "/focus/[taskId]", params: { taskId: "a", start: "quick" },
  });
  fireEvent.press(screen.getByRole("button", { name: "할 일 관리" }));
  expect(screen.getByText("다음 할 일")).toBeTruthy();
});

test("다른 마감이 먼저여도 진행 중인 집중을 첫 카드에서 이어간다", () => {
  mockData.tasks.push({ ...mockData.tasks[0], id: "next", title: "진행 중인 일", due: now + 7200000 });
  mockData.sessions.push({ id: "s", taskId: "next", minutes: 2, end: now + 90000,
    start: now - 30000, exits: 0, warn: false, status: "running" });
  render(<Home />);
  expect(screen.queryByText("지금 2분만 시작하기")).toBeNull();
  expect(screen.getByText("진행 중인 일")).toBeTruthy();
  fireEvent.press(screen.getByText("집중 계속하기"));
  expect(require("expo-router").router.push).toHaveBeenLastCalledWith("/focus/next");
});

test("완료 직후에도 홈은 오늘 해낸 일을 남겨 성취를 보여 준다", () => {
  // 마지막 할 일을 마치면 예전에는 곧바로 "남은 할 일이 없어요" 빈 화면이 됐다.
  mockData = { ...base(), tasks: [base().tasks[1]] };
  render(<Home />);
  expect(screen.getByText("오늘 할 일은 다 끝냈어요")).toBeTruthy();
  expect(screen.getByLabelText("오늘 1개 완료")).toBeTruthy();
  expect(screen.getByText("오타 난 일")).toBeTruthy();
  expect(screen.getByText(/지각 완료 ·/)).toBeTruthy();
  expect(screen.getByText("오늘 해낸 일 보기")).toBeTruthy();
  // 방금 끝낸 사람이 "할 일이 하나도 없네"라고 모순되게 말하지 않는다.
  expect(screen.queryByText(/할 일이 하나도 없네|다음 할 일을 등록해 봐/)).toBeNull();
  fireEvent.press(screen.getByText("오늘 해낸 일 보기"));
  expect(router.push).toHaveBeenLastCalledWith("/today");
});

test("남은 할 일이 있어도 오늘 완료한 건수를 홈에 보여 준다", () => {
  render(<Home />);
  expect(screen.getByLabelText("오늘 1개 완료")).toBeTruthy();
});

test.each(["finished", "running"] as const)(
  "종료 시각이 지난 %s 세션은 완주 인증 화면을 열고 미인증 상태를 유지한다",
  (status) => {
    mockData.sessions = [session({ id: "elapsed", taskId: "a", minutes: 2,
      start: now - 121000, end: now - 1000, status })];
    render(<Home />);
    expect(screen.queryByText("집중 계속하기")).toBeNull();
    expect(screen.queryByText("지금 2분만 시작하기")).toBeNull();
    fireEvent.press(screen.getByRole("button", { name: "완주 인증하기" }));
    expect(router.push).toHaveBeenLastCalledWith("/proof/a");
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockData.tasks[0].completion).toBeUndefined();
  },
);

test("취소한 기록만 있는 할 일은 2분 타이머를 새로 시작한다", () => {
  mockData.sessions = [session({ id: "cancelled", taskId: "a", minutes: 2,
    start: now - 121000, end: now - 1000, status: "cancelled" })];
  render(<Home />);
  expect(screen.queryByText("집중 계속하기")).toBeNull();
  expect(screen.queryByText("완주 인증하기")).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "지금 2분만 시작하기" }));
  expect(router.push).toHaveBeenLastCalledWith({
    pathname: "/focus/[taskId]", params: { taskId: "a", start: "quick" },
  });
});
