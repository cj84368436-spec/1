import type { PresetCharacter } from "../domain/types";

/** 가출한 캐릭터의 빈자리에서 고르는 작은 미션. 하나만 고르고 즉시 인증한다. */
export const missionOptions = [
  { id: "desk", title: "책상 위 물건 하나 치우기" },
  { id: "dishes", title: "싱크대에 있는 그릇 하나 씻기" },
  { id: "shoes", title: "신발장에 신발 한 켤레 정리하기" },
  { id: "water", title: "물 한 잔 마시고 책상 앞에 앉기" },
] as const;

export type MissionOptionId = (typeof missionOptions)[number]["id"];

export const farewellNotes: Record<PresetCharacter, string> = {
  mom: "너 혼자서도 잘할 줄 알았는데, 엄마가 너무 안아 줬나 봐. 이번엔 진짜 나간다.",
  professor:
    "당분간 휴강입니다. 복귀 미션부터 해 오세요.",
  boss: "저 먼저 퇴근합니다. 복귀 미션 끝나면 불러 주세요.",
  coach: "회원님, 제가 먼저 지쳤습니다. 미션 끝나면 불러 주세요.",
  roommate: "잠깐 나갔다 올게. 미션 끝나면 연락해.",
  ex: "역시. 알던 사람이라 놀랍지도 않네. 잘 지내.",
};

export const returnLines: Record<PresetCharacter, readonly string[]> = {
  mom: ["...밥은 먹었어? 이번 한 번만 더 믿어 본다.", "인증 잘 받았어. 엄마 다시 들어간다."],
  professor: [
    "실습 통과입니다. 다시 시작하죠.",
    "미션 확인했습니다. 다시 만나 반갑군요.",
  ],
  boss: ["미션 완료 확인했습니다. 다음 건도 이렇게 가시죠."],
  coach: ["미션 성공! 이 기세로 다음 일도 갑시다!"],
  roommate: ["해냈네. 나 다시 들어간다?"],
  ex: ["뭐, 하는 거 보니까. 이번엔 좀 다르길."],
};

export function missionTitle(id: string) {
  return missionOptions.find((m) => m.id === id)?.title ?? missionOptions[0].title;
}

export function farewellFor(character: {
  name: string;
  tone: PresetCharacter;
  custom: boolean;
}) {
  const note = farewellNotes[character.tone];
  if (!character.custom) return note;
  return `...${character.name}인 척하던 나도 이제 못 참겠어. ${note}`;
}

export function returnLine(tone: PresetCharacter, seed = 0) {
  const pool = returnLines[tone];
  return pool[seed % pool.length];
}
