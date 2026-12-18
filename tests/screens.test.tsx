import React from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Alert, Linking, Platform } from "react-native";
import { router } from "expo-router";
import { permission } from "../src/services/notifications";
import { syncCallSchedule } from "../src/services/callSchedule";
import { NOW, task } from "./fixtures";
import Onboarding from "../app/onboarding";
import NewTask from "../app/tasks/new";
import Proof from "../app/proof/[taskId]";
import CustomCharacters from "../app/characters/custom";
import Assign from "../app/assign/[taskId]";
import type { Data } from "../src/domain/types";
import { emptyData } from "../src/domain/types";

beforeAll(() => Ionicons.loadFont());

jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-router", () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    dismissTo: jest.fn(),
    canGoBack: () => false,
  },
  Redirect: () => null,
  useFocusEffect: jest.fn(),
  useLocalSearchParams: () => mockParams,
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "id-1" }));
jest.mock("expo-file-system", () => ({
  File: class {
    exists = false;
    uri = "file:///x.jpg";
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
jest.mock("@react-native-community/datetimepicker", () => require("react-native").View);
jest.mock("../src/services/notifications", () => ({
  permission: jest.fn(async () => true),
  remind: async () => "n",
  cancel: async () => {},
  focusDone: async () => "n",
}));
jest.mock("../src/services/callSchedule", () => ({ syncCallSchedule: jest.fn(async () => {}) }));
jest.mock("../src/services/awake", () => ({ useScreenAwake: () => {} }));

let mockData: Data;
let mockParams: Record<string, string>;
jest.mock("../src/services/store", () => ({
  useData: () => mockData,
  update: async (change: (data: Data) => Data) => { mockData = change(mockData); },
  snapshot: () => mockData,
  hydrate: async () => "ok",
  reset: async () => {},
}));

beforeEach(() => {
  mockParams = { taskId: "b" };
  jest.clearAllMocks();
  jest.useFakeTimers().setSystemTime(NOW);
  mockData = {
    ...emptyData(),
    onboarded: true,
    tasks: [
      {
        id: "b",
        title: "오타 난 일",
        repeat: "none",
        category: "회사",
        character: "boss",
        createdAt: 1,
        due: 2,
        completion: { at: 3, proof: { kind: "photo", uri: "file:///p.jpg" } },
      },
    ],
  };
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test("온보딩·할 일 등록·완료 인증 화면이 예외 없이 그려진다", () => {
  mockData.onboarded = false;
  expect(render(<Onboarding />).toJSON()).toBeTruthy();
  expect(render(<NewTask />).toJSON()).toBeTruthy();
  expect(render(<Proof />).toJSON()).toBeTruthy();
});

test("담당 변경 화면은 지금 쓸 수 있는 캐릭터만 보여 준다", () => {
  const tree = render(<Assign />);
  expect(tree.toJSON()).toBeTruthy();
  // 무료 캐릭터 2명(엄마·지도교수님)만 후보로 나온다.
  expect(tree.getAllByText("맡기기")).toHaveLength(2);
  expect(tree.getByText(/지도교수님/)).toBeTruthy();
});

test("나만의 캐릭터 화면은 Pro가 없으면 만들기 대신 스토어를 안내한다", () => {
  const tree = render(<CustomCharacters />);
  expect(tree.toJSON()).toBeTruthy();
  expect(tree.getByText("스토어 보기")).toBeTruthy();
});

const promptTitle = "마감 10분 전에 기기 알림을 받을까요?";

test("첫 저장 전에만 권한을 안내하고 거절해도 팀장 체험에서 실제 무료 담당으로 저장한다", async () => {
  mockData = emptyData();
  mockParams = { first: "1", character: "boss", repeat: "daily" };
  const alert = jest.spyOn(Alert, "alert");
  render(<NewTask />);
  expect(screen.getByText("내일 뭐 맡길래요?")).toBeTruthy();
  expect(screen.getByText(/팀장님은 체험 캐릭터/)).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText("할 일 제목"), "  내일 할 일  ");
  expect(screen.queryByRole("button", { name: "기타" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "카테고리·반복 설정" }));
  fireEvent.press(screen.getByText("기타"));
  expect(permission).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText("등록하기"));
  expect(alert.mock.lastCall?.[0]).toBe(promptTitle);
  expect(mockData.onboarded).toBe(false);
  expect(mockData.tasks).toHaveLength(0);
  const skip = alert.mock.lastCall?.[2]?.find((b) => b.text === "기기 알림 없이 저장");
  expect(skip).toBeDefined();
  await act(async () => { skip?.onPress?.(); });
  expect(mockData.onboarded).toBe(true);
  expect(permission).not.toHaveBeenCalled();
  expect(mockData.settings).toMatchObject({ enabled: false, prompted: true });
  expect(mockData.tasks).toHaveLength(1);
  expect(mockData.tasks[0]).toMatchObject({
    title: "내일 할 일", character: "mom", category: "기타", repeat: "daily",
    due: +new Date(2026, 11, 3, 9),
  });
  expect(syncCallSchedule).toHaveBeenCalledTimes(1);
  expect(router.replace).toHaveBeenCalledWith("/home");
});

test.each([true, false])("권한 요청의 허용 결과(%s)를 저장하고 거부 시 기기 설정으로 연결한다", async (granted) => {
  mockData = emptyData();
  mockParams = { first: "1", character: "professor" };
  const alert = jest.spyOn(Alert, "alert");
  const openSettings = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
  jest.mocked(permission).mockResolvedValueOnce(granted);
  render(<NewTask />);
  fireEvent.changeText(screen.getByLabelText("할 일 제목"), "원고 쓰기");
  fireEvent.press(screen.getByText("등록하기"));
  const optIn = alert.mock.lastCall?.[2]?.find((b) => b.text === "기기 알림 받기");
  expect(optIn).toBeDefined();
  await act(async () => { optIn?.onPress?.(); });
  expect(permission).toHaveBeenCalledTimes(1);
  expect(mockData.settings).toMatchObject({ enabled: granted, prompted: true });
  expect(mockData.tasks[0]).toMatchObject({ title: "원고 쓰기", character: "professor" });
  if (!granted) {
    const settings = alert.mock.lastCall?.[2]?.find((b) => b.text === "기기 설정 열기");
    expect(settings).toBeDefined();
    settings?.onPress?.();
    expect(openSettings).toHaveBeenCalled();
  }
});

test("편집하면 동일한 할 일에 빠른 마감·반복을 적용하고 이전 다시 전화 시각을 지운다", async () => {
  mockParams = { taskId: "b" };
  mockData.tasks = [task({ id: "b", callsMuted: true, called: true, snooze: { at: NOW + 15000 }, notification: "old" })];
  const alert = jest.spyOn(Alert, "alert");
  render(<NewTask />);
  expect(screen.getByDisplayValue("서론 쓰기")).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText("할 일 제목"), "결론 쓰기");
  fireEvent.press(screen.getByText("30분 뒤"));
  fireEvent.press(screen.getByRole("button", { name: "카테고리·반복 설정" }));
  fireEvent.press(screen.getByText("매주"));
  await act(async () => { fireEvent.press(screen.getByText("변경 저장")); });
  expect(mockData.tasks).toHaveLength(1);
  expect(mockData.tasks[0]).toMatchObject({
    id: "b", title: "결론 쓰기", repeat: "weekly", due: NOW + 1800000,
    called: false, callsMuted: true, notification: "old",
  });
  expect(mockData.tasks[0].snooze).toBeUndefined();
  expect(alert).not.toHaveBeenCalled();
  expect(syncCallSchedule).toHaveBeenCalledTimes(1);
});

test("예약이 그대로인 편집은 전화 수신·다시 전화 기록을 보존한다", async () => {
  mockParams = { taskId: "b" };
  mockData.tasks = [task({ id: "b", called: true, snooze: { at: NOW + 15000 } })];
  render(<NewTask />);
  fireEvent.changeText(screen.getByLabelText("할 일 제목"), "수정한 제목");
  await act(async () => { fireEvent.press(screen.getByText("변경 저장")); });
  expect(mockData.tasks[0]).toMatchObject({ called: true, snooze: { at: NOW + 15000 }, title: "수정한 제목" });
});

test("밤 10시가 되면 오늘 밤 선택을 막고, 이후 등록에는 권한을 다시 묻지 않는다", async () => {
  jest.setSystemTime(new Date(2026, 11, 2, 22));
  mockData.settings.prompted = true;
  mockParams = { repeat: "daily" };
  const alert = jest.spyOn(Alert, "alert");
  render(<NewTask />);
  expect(screen.getByRole("button", { name: "오늘 밤 10시" })).toBeDisabled();
  fireEvent.press(screen.getByText("내일 오전 9시"));
  fireEvent.changeText(screen.getByLabelText("할 일 제목"), "산책");
  await act(async () => { fireEvent.press(screen.getByText("등록하기")); });
  expect(alert).not.toHaveBeenCalled();
  expect(permission).not.toHaveBeenCalled();
  expect(mockData.tasks.at(-1)).toMatchObject({ repeat: "daily", due: +new Date(2026, 11, 3, 9) });
});

test.each([
  ["1시간 뒤", NOW + 3600000],
  ["오늘 밤 10시", +new Date(2026, 11, 2, 22)],
] as const)("%s 마감과 카드에서 선택한 담당을 저장한다", async (label, due) => {
  mockParams = {};
  mockData.settings.prompted = true;
  render(<NewTask />);
  fireEvent.changeText(screen.getByLabelText("할 일 제목"), "원고 쓰기");
  fireEvent.press(screen.getByText("30분 뒤"));
  fireEvent.press(screen.getByRole("button", { name: label }));
  fireEvent.press(screen.getByRole("button", { name: "지도교수님" }));
  expect(screen.getByText("“혹시 이 과목 청강하십니까?”")).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByText("등록하기")); });
  expect(mockData.tasks.at(-1)).toMatchObject({ character: "professor", due });
});

test.each(["ios", "android"] as const)("직접 선택은 %s 날짜·시간을 확정한 후 마감에 반영한다", async (platform) => {
  jest.replaceProperty(Platform, "OS", platform);
  mockParams = {};
  mockData.settings.prompted = true;
  render(<NewTask />);
  fireEvent.changeText(screen.getByLabelText("할 일 제목"), "식물 물 주기");
  fireEvent.press(screen.getByText("직접 선택"));
  expect(screen.getByRole("button", { name: "등록하기" })).toBeDisabled();

  const chosen = new Date(2026, 11, 7, 16, 25);
  const picker = () => screen.getByTestId("deadline-picker");
  if (platform === "android") {
    expect(picker().props.mode).toBe("date");
    fireEvent(picker(), "change", { type: "set" }, new Date(2026, 11, 7));
    expect(picker().props.mode).toBe("time");
    fireEvent(picker(), "change", { type: "dismissed" });
    expect(screen.getByRole("button", { name: "1시간 뒤", selected: true })).toBeTruthy();
    fireEvent.press(screen.getByText("직접 선택"));
    fireEvent(picker(), "change", { type: "set" }, new Date(2026, 11, 7));
    fireEvent(picker(), "change", { type: "set" }, new Date(2026, 11, 2, 16, 25));
  } else {
    expect(picker().props.mode).toBe("datetime");
    fireEvent(picker(), "change", { type: "set" }, chosen);
    fireEvent.press(screen.getByText("선택 완료"));
  }

  expect(screen.getByRole("button", { name: "직접 선택", selected: true })).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByText("등록하기")); });
  expect(mockData.tasks.at(-1)?.due).toBe(+chosen);
});

test("웹에서는 직접 선택 입력을 열어 둔 채로도 현재 시각으로 바로 등록할 수 있다", () => {
  jest.replaceProperty(Platform, "OS", "web");
  mockParams = {};
  mockData.settings.prompted = true;
  render(<NewTask />);
  fireEvent.changeText(screen.getByLabelText("할 일 제목"), "웹 바로 등록");
  fireEvent.press(screen.getByText("직접 선택"));
  expect(screen.getByRole("button", { name: "등록하기" })).not.toBeDisabled();
});

test("가출한 캐릭터의 할 일을 끝내면 빈자리로 축하하고 돌아오라고 하지 않는다", async () => {
  mockData.characterStates = [
    { characterId: "professor", failures: 2, runawayAt: NOW - 1000 },
  ];
  mockData.tasks = [{ ...task({ id: "away", character: "professor" }), completion: undefined }];
  mockParams = { taskId: "away" };
  mockData.sessions = [{ id: "quick", taskId: "away", minutes: 2, start: NOW - 120000,
    end: NOW, status: "finished", exits: 0, warn: false }];
  render(<Proof />);
  await act(async () => { fireEvent.press(screen.getByText("집중 완주로 인증")); });
  act(() => jest.advanceTimersByTime(2000));
  expect(screen.getByText(/아직 자리에 없어요/)).toBeTruthy();
  expect(screen.queryByText("지도교수님 · 자리 비움")).toBeTruthy();
});

test("첫 실제 완료는 결제를 띄우지 않고 오늘 해낸 일로 연결한다", async () => {
  mockData = emptyData();
  mockData.tasks = [task({ id: "b" })];
  mockData.sessions = [{ id: "quick", taskId: "b", minutes: 2, start: NOW - 120000,
    end: NOW, status: "finished", exits: 0, warn: false }];
  render(<Proof />);
  await act(async () => { fireEvent.press(screen.getByText("집중 완주로 인증")); });
  act(() => jest.advanceTimersByTime(2000));
  expect(screen.queryByText("스토어 보기")).toBeNull();
  fireEvent.press(screen.getByLabelText("헬스장 관장님 칭찬 미리보기"));
  expect(router.push).toHaveBeenCalledWith({ pathname: "/characters/sample", params: { character: "coach", scene: "praise" } });
  fireEvent.press(screen.getByText("오늘 해낸 일 보기"));
  expect(router.replace).toHaveBeenCalledWith("/today");
  expect(mockData.tasks[0].completion?.proof).toEqual({ kind: "focus", sessionId: "quick" });
});

test("잠금 캐릭터를 고르면 담당을 바꾸기 전에 해당 캐릭터 샘플을 연다", () => {
  mockParams = {};
  render(<NewTask />);
  fireEvent.press(screen.getByRole("button", { name: "팀장님 · 샘플 듣기" }));
  expect(screen.getByRole("button", { name: "엄마", selected: true })).toBeTruthy();
  expect(router.push).toHaveBeenCalledWith({ pathname: "/characters/sample", params: { character: "boss" } });
});
