import React from "react";
import { render } from "@testing-library/react-native";
import Onboarding from "../app/onboarding";
import NewTask from "../app/tasks/new";
import Proof from "../app/proof/[taskId]";
import CustomCharacters from "../app/characters/custom";
import Assign from "../app/assign/[taskId]";
import type { Data } from "../src/domain/types";
import { emptyData } from "../src/domain/types";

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
  useLocalSearchParams: () => ({ taskId: "b" }),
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
jest.mock("@react-native-community/datetimepicker", () => () => null);
jest.mock("../src/services/notifications", () => ({
  permission: async () => true,
  remind: async () => "n",
  cancel: async () => {},
  focusDone: async () => "n",
}));
jest.mock("../src/services/awake", () => ({ useScreenAwake: () => {} }));

let mockData: Data;
jest.mock("../src/services/store", () => ({
  useData: () => mockData,
  update: async () => {},
  snapshot: () => mockData,
  hydrate: async () => "ok",
  reset: async () => {},
}));

beforeEach(() => {
  mockData = {
    ...emptyData(),
    onboarded: true,
    tasks: [
      {
        id: "b",
        title: "오타 난 일",
        category: "회사",
        character: "boss",
        createdAt: 1,
        due: 2,
        completion: { at: 3, proof: { kind: "photo", uri: "file:///p.jpg" } },
      },
    ],
  };
});

test("온보딩·할 일 등록·완료 인증 화면이 예외 없이 그려진다", () => {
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
