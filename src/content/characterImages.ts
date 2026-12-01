import type { Character, Stage } from "../domain/types";

/**
 * 캐릭터 18장(6명 × 평온/조급/광기)은 GPT로 따로 그릴 예정이라 아직 비어 있다.
 * 지금 화면은 `characters[id].icon` 이모지로 그린다(`CharacterAvatar`가 알아서 분기).
 *
 * 이미지가 준비되면 두 가지만 하면 된다.
 * 1) `assets/characters/`에 아래 이름 그대로 18장을 넣는다. (JPG, 1024×1024 권장)
 *      mom_calm.jpg  mom_urgent.jpg  mom_frenzy.jpg
 *      professor_…  boss_…  coach_…  roommate_…  ex_…
 * 2) 아래 `images`의 해당 줄 주석을 푼다. require 경로는 정적 문자열이어야
 *    Metro가 번들에 넣는다(변수·템플릿 문자열 금지).
 *
 * 파일 이름 규칙은 `assets/characters/README.md`에도 적어 두었다.
 */
type StageImages = Partial<Record<Stage, number>>;
const images: Partial<Record<Character, StageImages>> = {
  // mom: {
  //   calm: require("../../assets/characters/mom_calm.jpg"),
  //   urgent: require("../../assets/characters/mom_urgent.jpg"),
  //   frenzy: require("../../assets/characters/mom_frenzy.jpg"),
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

/** 나중에 넣을 파일 이름 — 안내·검증·문서용. */
export function characterImageFile(character: Character, stage: Stage) {
  return `assets/characters/${character}_${stage}.jpg`;
}
