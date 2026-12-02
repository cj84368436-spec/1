import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import {
  WalkingCharacterStage,
  stageMotion,
  walkingStageHeight,
} from "../src/features/WalkingCharacterStage";
import { characterInfo } from "../src/content/characters";
import { lines } from "../src/content/lines";
import { idleLines } from "../src/content/lines";
import { linesFor } from "../src/content/select";
import { ROASTS } from "../src/content/roasts";
import { emptyData } from "../src/domain/types";

const mom = characterInfo(emptyData(), "mom");
const roasts = [
  "첫 번째 잔소리입니다",
  "두 번째 잔소리입니다",
  "세 번째 잔소리입니다",
];

const speak = (tree: ReturnType<typeof render>) =>
  fireEvent.press(tree.getByLabelText("엄마 다른 잔소리 듣기"));

test("말풍선은 첫 잔소리를 띄우고, 캐릭터를 탭하면 다음 잔소리로 넘어간다", () => {
  const tree = render(
    <WalkingCharacterStage info={mom} stage="calm" roasts={roasts} />,
  );
  expect(tree.getByText("첫 번째 잔소리입니다")).toBeTruthy();
  speak(tree);
  expect(tree.getByText("두 번째 잔소리입니다")).toBeTruthy();
  speak(tree);
  expect(tree.getByText("세 번째 잔소리입니다")).toBeTruthy();
  speak(tree);
  expect(tree.getByText("첫 번째 잔소리입니다")).toBeTruthy();
});

test("무대 폭을 알려 주면 캐릭터가 그 안으로 들어와 걷는다", () => {
  const tree = render(
    <WalkingCharacterStage info={mom} stage="frenzy" roasts={roasts} />,
  );
  fireEvent(tree.getByTestId("walking-stage"), "layout", {
    nativeEvent: { layout: { width: 320, height: walkingStageHeight } },
  });
  expect(tree.getByTestId("walking-stage")).toBeTruthy();
  expect(tree.getByLabelText("엄마 다른 잔소리 듣기")).toBeTruthy();
  expect(tree.getByText("첫 번째 잔소리입니다")).toBeTruthy();
});

test("가출 중이면 캐릭터 대신 빈자리와 안내를 보여 준다", () => {
  const tree = render(
    <WalkingCharacterStage
      info={mom}
      stage="urgent"
      mode="runaway"
      roasts={roasts}
    />,
  );
  expect(tree.getByText("엄마 · 자리 비움")).toBeTruthy();
  expect(tree.getByText("빈자리")).toBeTruthy();
  expect(tree.queryByText("첫 번째 잔소리입니다")).toBeNull();
  expect(tree.queryByLabelText("엄마 다른 잔소리 듣기")).toBeNull();
});

test("할 일이 없으면 산책 모드로 등록을 권하는 말을 띄운다", () => {
  const tree = render(
    <WalkingCharacterStage info={mom} stage="calm" mode="idle" roasts={idleLines} />,
  );
  expect(tree.getByText(idleLines[0])).toBeTruthy();
  speak(tree);
  expect(tree.getByText(idleLines[1])).toBeTruthy();
});

test("단계가 급해질수록 더 빨리 걷고 더 크게 흔들린다", () => {
  expect(stageMotion.calm.stride).toBeGreaterThan(stageMotion.urgent.stride);
  expect(stageMotion.urgent.stride).toBeGreaterThan(stageMotion.frenzy.stride);
  expect(stageMotion.frenzy.hop).toBeLessThan(stageMotion.calm.hop);
  expect(stageMotion.frenzy.lean).toBeGreaterThan(stageMotion.urgent.lean);
  expect(stageMotion.frenzy.hopHeight).toBeGreaterThan(stageMotion.calm.hopHeight);
});

test("linesFor는 앱 키와 대사 키 차이를 흡수하고 커스텀 캐릭터는 말투를 빌린다", () => {
  expect(linesFor("coach", "frenzy")).toBe(lines.coach.frenzy);
  expect(linesFor("coach", "calm")).toBe(ROASTS.trainer.calm);
  expect(linesFor("mom", "frenzy")).toBe(ROASTS.mom.angry);
  expect(linesFor("custom:abc", "calm", "ex")).toBe(lines.ex.calm);
  expect(linesFor("custom:abc", "calm")).toBe(lines.mom.calm);
});

test("산책 대사는 비어 있지 않고 서로 다른 세 줄 이상이다", () => {
  expect(idleLines.length).toBeGreaterThanOrEqual(3);
  expect(new Set(idleLines).size).toBe(idleLines.length);
  for (const text of idleLines) expect(text.trim().length).toBeGreaterThan(5);
});
