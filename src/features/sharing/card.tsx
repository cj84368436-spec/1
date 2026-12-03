import { RefObject } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import { characterInfo } from "../../content/characters";
import type { PresetCharacter } from "../../domain/types";
import { CharacterAvatar } from "../CharacterAvatar";
import type { WeekBand } from "../../content/weekly";
import type { WeeklyMetrics } from "../../domain/report";
import { rateLabel } from "../../domain/report";
import { weekRange } from "../../domain/rules";
import type { ShareRatio } from "../../services/sharing";

export interface ShareCardData {
  period: string;
  rate: string;
  achieved: number;
  failed: number;
  late: number;
  postponed: number;
  declined: number;
  escapes: number;
  debtMinutes: number;
  comment: { name: string; text: string; voice: PresetCharacter };
}

const verdicts: Record<PresetCharacter, Record<WeekBand, string>> = {
  mom: {
    great: "잘했네. 엄마 잔소리 없이도 되는지 다음 주에 보자.",
    okay: "하긴 했네. 미룬 것도 같이 자랑할 거니?",
    bad: "네가 마감 미룬 횟수만큼 밥을 미뤄 봐. 배고파서 하겠다.",
  },
  professor: {
    great: "드디어 결과가 있군요. 재현되는지는 다음 주에 보죠.",
    okay: "한 것만 제출하면 나머지는 제가 모를 줄 알았습니까?",
    bad: "변명도 실적이면 이번 학기에 졸업하셨겠군요.",
  },
  boss: {
    great: "결과가 제시간에 오니 회의를 하나 줄일 수 있겠네요.",
    okay: "끝낸 일은 확인했습니다. 남은 일도 제가 확인해야 합니까?",
    bad: "보고서보다 마감 연장 요청이 먼저 오는 팀은 여기가 처음입니다.",
  },
  coach: {
    great: "이번 주는 말보다 몸이 빨랐네. 다음 주도 두고 본다.",
    okay: "절반 뛰고 완주 사진 찍으려고?",
    bad: "미루는 것도 운동이었으면 벌써 선수다.",
  },
  roommate: {
    great: "잔소리할 게 없는 주도 있네. 달력에 표시해 둘게.",
    okay: "끝낸 건 보이는데, 남은 건 누가 치워?",
    bad: "마감도 싱크대에 담가 놓으면 저절로 끝나니?",
  },
  ex: {
    great: "이렇게 제때 할 수 있었어? 나랑 있을 때도 좀 하지.",
    okay: "반은 지켰네. 약속 잡는 솜씨는 그대로고.",
    bad: "다음엔 꼭 한다는 말, 나도 아직 외워.",
  },
};

const clamp = (value: number) => Math.max(0, Math.round(value));

/**
 * 공유 카드에 들어갈 값만 고른다.
 * 할 일 제목·변명 원문·인증 사진은 구조적으로 들어올 수 없다.
 */
export function shareCardData(
  metrics: WeeklyMetrics,
  now: number,
  voice: PresetCharacter,
): ShareCardData {
  const { start, end } = weekRange(now);
  const day = (ms: number) => new Date(ms);
  return {
    period: `${day(start).getMonth() + 1}.${day(start).getDate()} ~ ${
      day(end - 86400000).getMonth() + 1
    }.${day(end - 86400000).getDate()}`,
    rate: rateLabel(metrics.achievementRate),
    achieved: clamp(metrics.achieved),
    failed: clamp(metrics.failed),
    late: clamp(metrics.late),
    postponed: clamp(metrics.postponed),
    declined: clamp(metrics.declined),
    escapes: clamp(metrics.escapes),
    debtMinutes: clamp(metrics.loanDebtMinutes),
    comment: {
      voice,
      name: metrics.character?.name ?? "엄마",
      text: metrics.character
        ? verdicts[voice][metrics.character.band]
        : "마감표가 비었네. 할 일이 없는 건지, 안 적은 건지?",
    },
  };
}

const stat = { color: "#D8E7DE", fontSize: 14 } as const;

export function ShareCard({
  data,
  ratio,
  cardRef,
}: {
  data: ShareCardData;
  ratio: ShareRatio;
  cardRef?: RefObject<View | null>;
}) {
  const width = Math.min(320, useWindowDimensions().width - 48);
  const info = characterInfo({ customCharacters: [] }, data.comment.voice);
  return (
    <View
      ref={cardRef}
      collapsable={false}
      style={{
        width,
        aspectRatio: ratio === "story" ? 9 / 16 : 4 / 5,
        backgroundColor: "#20312F",
        borderRadius: 24,
        padding: ratio === "story" ? 24 : 20,
        justifyContent: "space-between",
      }}
    >
      <View style={{ gap: 6 }}>
        <Text style={{ color: "#9CC0AE", fontSize: 13, fontWeight: "700" }}>
          제발좀해 · 게으름 성적표
        </Text>
        <Text style={{ color: "white", fontSize: 13 }}>{data.period}</Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View>
          <Text style={{ color: "#C5DFC9", fontSize: 13 }}>이번 주 달성률</Text>
          <Text style={{ color: "white", fontSize: ratio === "story" ? 55 : 44, fontWeight: "800" }}>
            {data.rate}
          </Text>
        </View>
        <View accessible accessibilityLabel={data.comment.name + " 캐릭터"}>
          <CharacterAvatar info={info} stage="frenzy" size={Math.round(width * 0.29)} />
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <Text style={{ color: "white", fontSize: 16, fontWeight: "700" }}>
          달성 {data.achieved} · 실패 {data.failed} · 지각 {data.late}
        </Text>
        <Text style={stat}>
          미룬 {data.postponed}회 · 도망 {data.escapes}회 · 거절 {data.declined}회
        </Text>
        <Text style={stat}>딴짓 빚 {data.debtMinutes}분</Text>
      </View>
      <View style={{ borderTopWidth: 1, borderColor: "#67877C", paddingTop: 10, gap: 4 }}>
        <Text style={{ color: "#C5DFC9", fontSize: 13 }}>
          {data.comment.name}의 한줄평
        </Text>
        <Text style={{ color: "white", fontWeight: "700", fontSize: ratio === "story" ? 23 : 18, lineHeight: ratio === "story" ? 31 : 24 }}>
          “{data.comment.text}”
        </Text>
      </View>
    </View>
  );
}
