import type { Character, Stage } from "../domain/types";

/**
 * 캐릭터 18장(6명 × 평온/조급/광기)은 GPT로 따로 그릴 예정이라 아직 비어 있다.
 * 지금 화면은 `characters[id].icon` 이모지로 그린다(`CharacterAvatar`가 알아서 분기).
 *
 * 이미지가 준비되면 두 가지만 하면 된다.
 * 1) `assets/characters/`에 아래 이름 그대로 18장을 넣는다.
 *      - 홈 무대에서 걷는 전신 이미지: 세로로 긴 전신(예: 1024×1536) PNG·JPG.
 *        캐릭터가 통째로 서서 걸어야 하므로 전신이 잘리지 않게 그린다.
 *        배경은 투명 PNG를 권장하고, 흰 배경 JPG도 무대 위에서 그대로 보인다.
 *      - 전화·집중·성적표의 작은 아바타는 같은 파일을 쓰므로 얼굴이 위쪽에 오게 그리면 된다.
 *      mom_calm.png  mom_urgent.png  mom_frenzy.png
 *      professor_…  boss_…  coach_…  roommate_…  ex_…
 *    (JPG로 넣어도 되지만 그때는 확장자를 .jpg로 맞춰 적는다.)
 * 2) 아래 `images`의 해당 줄 주석을 푼다. require 경로는 정적 문자열이어야
 *    Metro가 번들에 넣는다(변수·템플릿 문자열 금지).
 *
 * 홈의 걷는 무대(`src/features/WalkingCharacterStage.tsx`)는 `resizeMode="contain"`으로
 * 전신을 자르지 않고 세우며, 이동 방향이 바뀌면 이미지를 좌우 반전한다.
 * 파일 이름 규칙은 `assets/characters/README.md`에도 적어 두었다.
 */
type StageImages = Partial<Record<Stage, number>>;
const images: Partial<Record<Character, StageImages>> = {
  // mom: {
  //   calm: require("../../assets/characters/mom_calm.png"),
  //   urgent: require("../../assets/characters/mom_urgent.png"),
  //   frenzy: require("../../assets/characters/mom_frenzy.png"),
  // },
  // professor: { calm: …, urgent: …, frenzy: … },
  // boss: { … },
  // coach: { … },
  // roommate: { … },
  // ex: { … },
};

/** 준비된 이미지가 있으면 그 모듈 id, 없으면 undefined(이모지 표시). */
export function characterImage(
  character: Character,
  stage: Stage,
): number | undefined {
  return images[character]?.[stage];
}

/** 나중에 넣을 파일 이름 — 안내·검증·문서용. PNG로 넣으면 확장자를 바꿔 쓴다. */
export function characterImageFile(
  character: Character,
  stage: Stage,
  extension: "png" | "jpg" = "png",
) {
  return `assets/characters/${character}_${stage}.${extension}`;
}
