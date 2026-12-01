import { RefObject } from "react";
import { Text, View } from "react-native";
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
  comment: { name: string; text: string } | null;
}

const clamp = (value: number) => Math.max(0, Math.round(value));

/**
 * 공유 카드에 들어갈 값만 고른다.
 * 할 일 제목·변명 원문·인증 사진은 구조적으로 들어올 수 없다.
 */
export function shareCardData(
  metrics: WeeklyMetrics,
  now: number,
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
    comment: metrics.character
      ? { name: metrics.character.name, text: metrics.character.comment }
      : null,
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
  return (
    <View
      ref={cardRef}
      collapsable={false}
      style={{
        width: 320,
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
      <View style={{ gap: 4 }}>
        <Text style={{ color: "#9CC0AE", fontSize: 13 }}>이번 주 달성률</Text>
        <Text
          style={{
            color: "#F7F5ED",
            fontSize: ratio === "story" ? 58 : 48,
            fontWeight: "800",
            letterSpacing: -2,
          }}
        >
          {data.rate}
        </Text>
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
      {data.comment && (
        <View
          style={{
            backgroundColor: "#2C423C",
            borderRadius: 14,
            padding: 12,
            gap: 4,
          }}
        >
          <Text style={{ color: "#9CC0AE", fontSize: 12 }}>
            {data.comment.name}의 한줄평
          </Text>
          <Text style={{ color: "white", fontSize: 14, lineHeight: 20 }}>
            “{data.comment.text}”
          </Text>
        </View>
      )}
      <Text style={{ color: "#7E9A8C", fontSize: 11 }}>
        할 일 제목과 인증 사진은 카드에 담지 않아요.
      </Text>
    </View>
  );
}
