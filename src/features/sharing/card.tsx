import type { RefObject } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import type { ShareRatio } from "../../services/sharing";
import { colors } from "../ui";
import type { ShareCardData } from "./presentation";
import { DeadlineStrip, MetricGrid, Score } from "./WeeklySummary";

export function ShareCard({ data, ratio, cardRef }: {
  data: ShareCardData;
  ratio: ShareRatio;
  cardRef?: RefObject<View | null>;
}) {
  const width = Math.min(344, useWindowDimensions().width - 48);
  const scale = width / 344;
  const story = ratio === "story";
  return (
    <View ref={cardRef} collapsable={false} style={{ width, aspectRatio: story ? 9 / 16 : 4 / 5,
      backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
      padding: (story ? 21 : 16) * scale, justifyContent: "space-between" }}>
      <View style={{ gap: 3 * scale }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text allowFontScaling={false} style={{ color: colors.primary, fontSize: 12 * scale, fontWeight: "900" }}>제발좀해</Text>
          <Text allowFontScaling={false} style={{ color: colors.muted, fontSize: 12 * scale }}>{data.period}</Text>
        </View>
        <Text allowFontScaling={false} style={{ color: colors.text, fontSize: (story ? 32 : 26) * scale,
          letterSpacing: -1.2 * scale, fontWeight: "900" }}>게으름 성적표</Text>
      </View>
      <View style={{ backgroundColor: colors.primaryTint, paddingHorizontal: 10 * scale, paddingVertical: (story ? 10 : 3) * scale,
        borderRadius: 12 * scale, gap: 2 * scale }}>
        <Score data={data} scale={(story ? 1 : 0.87) * scale} print />
        <Text allowFontScaling={false} style={{ color: colors.muted, fontSize: 11 * scale, paddingBottom: 4 * scale }}>
          달성 {data.achieved} · 실패 {data.failed} (지각 {data.late}) · 예정 {data.pending}
        </Text>
      </View>
      <DeadlineStrip data={data} scale={(story ? 1 : 0.92) * scale} print />
      <MetricGrid data={data} scale={scale} print />
      <View style={{ borderLeftWidth: 3 * scale, borderLeftColor: colors.primary, paddingLeft: 10 * scale, gap: 3 * scale }}>
        <Text allowFontScaling={false} numberOfLines={1} style={{ color: colors.primary, fontSize: 12 * scale, fontWeight: "700" }}>{data.comment.name}의 한줄평</Text>
        <Text allowFontScaling={false} style={{ color: colors.text, fontSize: (story ? 19 : 15) * scale,
          lineHeight: (story ? 26 : 20) * scale, fontWeight: "700" }}>{data.comment.text}</Text>
      </View>
    </View>
  );
}
