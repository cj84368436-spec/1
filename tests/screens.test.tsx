import React from "react";
import { render } from "@testing-library/react-native";
import Onboarding from "../app/onboarding";
import NewTask from "../app/tasks/new";
import Proof from "../app/proof/[taskId]";
import type { Data } from "../src/domain/types";

jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => false },
  useLocalSearchParams: () => ({ taskId: "b" }),
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "id-1" }));
jest.mock("expo-file-system", () => ({ File: class {}, Paths: { document: "/doc" } }));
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
    version: 1,
    onboarded: true,
    sessions: [],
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
