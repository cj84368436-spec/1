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
    "이 정도면 지도라는 걸 포기하는 게 맞겠군요. 다음에 만나면 논문 한 줄 들고 오세요.",
  boss: "이 정도 마감률이면 팀을 맡기는 어렵습니다. 책상 정리나 하면서 다시 생각해 보시죠.",
  coach: "회원권은 반환해 드리겠습니다. 운동은 안 하는 거지, 못 하는 게 아니니까요.",
  roommate: "네 물건은 네 자리에. 나는 내 자리로 간다. 컵은 꼭 치워.",
  ex: "역시. 알던 사람이라 놀랍지도 않네. 잘 지내.",
};

export const returnLines: Record<PresetCharacter, readonly string[]> = {
  mom: ["...밥은 먹었어? 이번 한 번만 더 믿어 본다.", "정리하는 거 봤어. 엄마 다시 들어간다."],
  professor: [
    "책상 하나 치웠다고 학위가 나오진 않지만, 시작은 인정하겠습니다.",
    "손을 움직였다는 건 좋은 신호입니다. 다시 앉으세요.",
  ],
  boss: ["책상이 정리되면 보고서도 됩니다. 다음엔 마감으로 보여 주세요."],
  coach: ["몸을 움직였으니 됐다. 이제 운동하러 와."],
  roommate: ["치웠네. 이번엔 유지해 봐."],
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
