import React from "react";
import { render, screen } from "@testing-library/react-native";
import Report from "../app/report";
import type { Data } from "../src/domain/types";

jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ taskId: "b" }),
  router: { dismissTo: jest.fn(), push: jest.fn() },
}));

let mockData: Data;
jest.mock("../src/services/store", () => ({
  useData: () => mockData,
}));

const now = Date.now();
beforeEach(() => {
  mockData = {
    version: 1,
    onboarded: true,
    tasks: [
      {
        id: "b",
        title: "오타 난 일",
        category: "회사",
        character: "boss",
        createdAt: now - 7200000,
        due: now - 3600000,
        completion: {
          at: now - 1000,
          proof: { kind: "photo", uri: "file:///proof/b.jpg" },
        },
      },
    ],
    sessions: [],
  };
});

test("완료 상세에서 내가 찍은 인증 사진을 다시 볼 수 있다", () => {
  render(<Report />);
  expect(screen.getByLabelText("내가 찍은 인증 사진")).toHaveProp("source", {
    uri: "file:///proof/b.jpg",
  });
  expect(screen.getByText(/사진 인증/)).toBeTruthy();
  expect(screen.getAllByText(/지각 완료/).length).toBeGreaterThanOrEqual(1);
  // 지각 완료는 실패에 포함된다는 것을 성적표에 그대로 적는다.
  expect(screen.getByText(/지각 완료 1건이 포함/)).toBeTruthy();
});
