import type { Character, Stage } from "../domain/types";

/**
 * 캐릭터 18장(6명 × 평온/조급/광기)을 `assets/characters/`의 투명 PNG로 연결한다.
 * 파일이 하나라도 없으면 Metro 번들이 깨지므로 18장이 모두 있어야 하고,
 * require 경로는 정적 문자열이어야 Metro가 번들에 넣는다(변수·템플릿 문자열 금지).
 *
 * 홈 무대에서 걷는 전신 이미지와 전화·집중·성적표의 작은 아바타가 같은 파일을 쓴다.
 * 그림을 바꾸려면 같은 이름으로 파일만 교체하면 되고, 파일 이름을 바꾸면 아래 require도 같이 고친다.
 * 규격과 파일 이름 규칙은 `assets/characters/README.md`에 적어 두었다.
 */
type StageImages = Partial<Record<Stage, number>>;
const images: Partial<Record<Character, StageImages>> = {
  mom: {
    calm: require("../../assets/characters/mom_calm.png"),
    urgent: require("../../assets/characters/mom_urgent.png"),
    frenzy: require("../../assets/characters/mom_frenzy.png"),
  },
  professor: {
    calm: require("../../assets/characters/professor_calm.png"),
    urgent: require("../../assets/characters/professor_urgent.png"),
    frenzy: require("../../assets/characters/professor_frenzy.png"),
  },
  boss: {
    calm: require("../../assets/characters/boss_calm.png"),
    urgent: require("../../assets/characters/boss_urgent.png"),
    frenzy: require("../../assets/characters/boss_frenzy.png"),
  },
  coach: {
    calm: require("../../assets/characters/coach_calm.png"),
    urgent: require("../../assets/characters/coach_urgent.png"),
    frenzy: require("../../assets/characters/coach_frenzy.png"),
  },
  roommate: {
    calm: require("../../assets/characters/roommate_calm.png"),
    urgent: require("../../assets/characters/roommate_urgent.png"),
    frenzy: require("../../assets/characters/roommate_frenzy.png"),
  },
  ex: {
    calm: require("../../assets/characters/ex_calm.png"),
    urgent: require("../../assets/characters/ex_urgent.png"),
    frenzy: require("../../assets/characters/ex_frenzy.png"),
  },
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
