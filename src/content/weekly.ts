import type { PresetCharacter } from "../domain/types";

export type WeekBand = "great" | "okay" | "bad";

/**
 * 주간 성적표의 캐릭터 한줄평. 할 일 제목·변명 원문 없이 숫자만 보고 고른다.
 */
export const weeklyComments: Record<
  PresetCharacter,
  Record<WeekBand, readonly string[]>
> = {
  mom: {
    great: [
      "이번 주는 엄마가 할 말이 없다. 이게 제일 무섭지?",
      "밥은 제때 먹었겠네. 일도 끝냈고. 기특하다.",
    ],
    okay: [
      "반은 했네. 나머지 반은 다음 주에 엄마가 또 말할 거야.",
      "나쁘지 않다. 근데 잘한 것도 아닌 게 반반이라 문제지.",
    ],
    bad: [
      "이번 주 성적표를 냉장고에 붙여 둘까? 부끄러우라고.",
      "안 한 게 아니라 안 한 거지. 엄마는 안다.",
    ],
  },
  professor: {
    great: [
      "이번 주 데이터는 논문에 넣어도 되겠군요. 다음 주도 같은 조건으로.",
      "드물게 칭찬할 게 있습니다. 계속하세요.",
    ],
    okay: [
      "절반의 성과는 절반의 학위입니다. 다음 주에 나머지를 채우세요.",
      "방향은 맞습니다. 속도가 문제입니다.",
    ],
    bad: [
      "이번 주 성적표는 부록으로 붙이겠습니다. 반성문 형식으로.",
      "진도가 아니라 변명이 쌓였군요. 다음 주는 인용하지 않겠습니다.",
    ],
  },
  boss: {
    great: [
      "이번 주는 보고 없이 넘어가겠습니다. 다음 주도 이 정도면 좋겠네요.",
      "결과로 말하시니 제가 할 말이 없습니다.",
    ],
    okay: [
      "절반은 됐습니다. 나머지 절반이 다음 회의 안건입니다.",
      "평균은 평균일 뿐입니다. 평가는 다음 주에",
    ],
    bad: [
      "이번 주는 제가 보고를 받는 입장이네요. 참신합니다.",
      "성적표가 회의 자료보다 두껍습니다.",
    ],
  },
  coach: {
    great: [
      "이번 주 몸은 배신 안 했다. 다음 주도 그대로 가.",
      "숫자는 거짓말 안 해. 이번 주는 진짜다.",
    ],
    okay: [
      "절반 왔으면 절반 남았다. 여기서 멈추면 그것도 습관 된다.",
      "운동은 했는데 식단이 반이네. 다음 주엔 둘 다.",
    ],
    bad: [
      "이번 주는 근손실보다 의지손실이 크다. 다음 주에 봐.",
      "숨은 쉬었나 보네. 몸은 안 움직였고.",
    ],
  },
  roommate: {
    great: [
      "이번 주는 집이 깨끗하네. 네 방문 열어 본 건 비밀.",
      "이 정도면 같이 살 만하다. 다음 주도 유지해.",
    ],
    okay: [
      "절반은 치웠네. 나머지 절반은 어디 숨겼어?",
      "나쁘지 않은데, 아직 내 기준은 아니다.",
    ],
    bad: [
      "이번 주 집 상태를 사진으로 남겨 뒀어. 필요하면 보여 줄게.",
      "성적표보다 네 방이 더 문제다. 둘 다 다음 주에.",
    ],
  },
  ex: {
    great: [
      "이번 주는 좀 낯설다. 잘하니까 어색해서.",
      "그래도 해내네. 그 모습 처음 봤으면 좋았을 텐데.",
    ],
    okay: [
      "반은 했네. 예전보다는 낫다.",
      "평범함도 여기선 발전이지.",
    ],
    bad: [
      "이번 주 성적표, 나랑 있을 때랑 똑같네.",
      "역시 사람은 안 변해. 다음 주엔 바뀌길.",
    ],
  },
};

export const weekBand = (
  rate: number | null,
  missed: number,
  postponed: number,
): WeekBand => {
  if (rate === null) return missed + postponed === 0 ? "okay" : "bad";
  if (rate >= 0.7 && missed <= 1) return "great";
  if (rate >= 0.4) return "okay";
  return "bad";
};

export function weeklyComment(
  tone: PresetCharacter,
  band: WeekBand,
  seed = 0,
) {
  const pool = weeklyComments[tone][band];
  return pool[Math.abs(seed) % pool.length];
}
