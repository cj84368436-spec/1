import {
  classifyExcuse,
  excuseKeywords,
  excuseLabel,
  excusePresets,
} from "../src/domain/excuses";
import { excuseReplies, interestLines } from "../src/content/excuses";
import { characterIds, excuseTypes } from "../src/domain/types";

test("프리셋은 설계안의 4종이고 유형이 겹치지 않는다", () => {
  expect(excusePresets.map((p) => p.label)).toEqual([
    "피곤함",
    "시간 부족",
    "준비 부족",
    "내일 할게",
  ]);
  expect(new Set(excusePresets.map((p) => p.type)).size).toBe(4);
});

test.each([
  ["너무 피곤해서 내일 할게", "tired"],
  ["오늘은 시간이 없어", "busy"],
  ["준비가 덜 됐어", "unprepared"],
  ["내일 아침에 할게", "tomorrow"],
  ["그냥 하기 싫어", "other"],
] as const)("%s → %s", (text, expected) => {
  expect(classifyExcuse(text)).toBe(expected);
});

test("피곤함과 시간 부족이 함께 있으면 피곤함으로 분류한다", () => {
  expect(classifyExcuse("피곤하고 시간도 없어")).toBe("tired");
});

test("빈 입력·공백은 other이고 대소문자·여러 공백을 견딘다", () => {
  expect(classifyExcuse("")).toBe("other");
  expect(classifyExcuse("   ")).toBe("other");
  expect(classifyExcuse("  너무   피곤해 ")).toBe("tired");
});

test("모든 캐릭터가 변명 유형마다 두 개 이상의 반박 대사를 갖는다", () => {
  for (const character of characterIds)
    for (const type of excuseTypes) {
      const pool = excuseReplies[character][type];
      expect(pool.length).toBeGreaterThanOrEqual(2);
      expect(new Set(pool).size).toBe(pool.length);
      for (const text of pool) expect(text.trim().length).toBeGreaterThan(10);
    }
});

test("이자 추가 대사도 캐릭터마다 두 줄씩 다르다", () => {
  for (const character of characterIds) {
    expect(interestLines[character]).toHaveLength(2);
    expect(interestLines[character][0]).not.toBe(interestLines[character][1]);
  }
});

test("같은 변명이라도 캐릭터마다 다른 말을 한다", () => {
  expect(new Set(characterIds.map((c) => excuseReplies[c].tired[0])).size).toBe(6);
  expect(excuseLabel("tired")).toBe("피곤함");
  expect(excuseLabel("other")).toBe("그냥");
  expect(Object.keys(excuseKeywords)).toHaveLength(4);
});
