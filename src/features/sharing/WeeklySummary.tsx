import { Platform, Text, View } from "react-native";
import { characterInfo } from "../../content/characters";
import { CharacterAvatar } from "../CharacterAvatar";
import { colors } from "../ui";
import { numericFont } from "../theme";
import type { ShareCardData } from "./presentation";

interface SummaryProps {
  data: ShareCardData;
  scale?: number;
  print?: boolean;
}

export function Score({ data, scale = 1, print = false }: SummaryProps) {
  const info = characterInfo({ customCharacters: [] }, data.comment.voice);
  const stage = !data.grade || ["S", "A"].includes(data.grade) ? "calm"
    : ["B", "C"].includes(data.grade) ? "urgent" : "frenzy";
  const stamp = data.grade === "F" ? colors.danger : data.grade ? colors.primary : colors.muted;
  const size = 66 * scale;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 13 * scale }}>
      <View accessible accessibilityLabel={data.grade ? `주간 등급 ${data.grade}` : "주간 등급 집계 전"}
        style={{ width: size, height: size, borderWidth: 2.5 * scale, borderRadius: size / 2,
          borderColor: stamp, padding: 3 * scale, transform: [{ rotate: "-9deg" }] }}>
        <View style={{ flex: 1, borderRadius: size / 2, borderWidth: 1, borderColor: stamp,
          alignItems: "center", justifyContent: "center" }}>
          <Text allowFontScaling={false} style={{ ...numericFont, color: stamp, fontSize: 43 * scale,
            lineHeight: 49 * scale, fontWeight: "900", includeFontPadding: false }}>
            {data.grade ?? "–"}
          </Text>
        </View>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text allowFontScaling={!print} style={{ color: colors.muted, fontSize: 13 * scale, fontWeight: "700" }}>이번 주 달성률</Text>
        {/* 웹은 adjustsFontSizeToFit을 지원하지 않아 글자가 잘리므로, 글자 수에 맞춰 크기를 정한다. */}
        <Text numberOfLines={1} adjustsFontSizeToFit={Platform.OS !== "web"} allowFontScaling={!print}
          style={{ ...numericFont, color: colors.text,
            fontSize: (data.grade ? (data.rate.length > 3 ? 34 : 46) : 28) * scale,
            letterSpacing: -1.5 * scale, fontWeight: "900", includeFontPadding: false }}>{data.rate}</Text>
      </View>
      <CharacterAvatar info={info} stage={stage} size={81 * scale} />
    </View>
  );
}

const markers = {
  achieved: { label: "완료", symbol: "✓", color: colors.success, fill: colors.successTint },
  failed: { label: "실패", symbol: "×", color: colors.danger, fill: colors.dangerTint },
  pending: { label: "예정", symbol: "○", color: colors.primary, fill: colors.primaryTint },
};
const markerKeys = ["achieved", "failed", "pending"] as const;

export function DeadlineStrip({ data, scale = 1, print = false }: SummaryProps) {
  return (
    <View style={{ gap: 8 * scale }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 4 }}>
        <Text allowFontScaling={!print} style={{ color: colors.text, fontWeight: "800", fontSize: 16 * scale }}>요일별 마감</Text>
        <View style={{ flexDirection: "row", gap: 7 * scale }}>
          {markerKeys.map(key => <Text key={key} allowFontScaling={!print}
            style={{ fontSize: 11.5 * scale, color: colors.muted }}>
            <Text style={{ color: markers[key].color, fontWeight: "800" }}>{markers[key].symbol} </Text>
            {markers[key].label}
          </Text>)}
        </View>
      </View>
      <View style={{ flexDirection: "row", backgroundColor: colors.background, borderRadius: 10 * scale, paddingVertical: 7 * scale }}>
        {data.days.map(day => {
          const present = markerKeys.filter(key => day[key] > 0);
          const size = (present.length === 3 ? 12 : present.length === 2 ? 16 : 23) * scale;
          return <View key={day.label} accessible accessibilityLabel={
            `${day.label}요일, 완료 ${day.achieved}건, 실패 ${day.failed}건, 예정 ${day.pending}건`}
            style={{ flex: 1, alignItems: "center", gap: 4 * scale }}>
            <Text allowFontScaling={!print} style={{ fontSize: 12 * scale, color: colors.muted, fontWeight: "700" }}>{day.label}</Text>
            <View style={{ height: 23 * scale, flexDirection: "row", alignItems: "center" }}>
              {present.length === 0 && <Text allowFontScaling={!print} style={{ color: colors.muted, fontSize: 14 * scale }}>–</Text>}
              {present.map(key => <View key={key} style={{ width: size, height: size, borderRadius: size / 2,
                backgroundColor: markers[key].fill, alignItems: "center", justifyContent: "center" }}>
                <Text allowFontScaling={false} style={{ color: markers[key].color, fontSize: size * 0.72,
                  lineHeight: size, includeFontPadding: false, fontWeight: "800" }}>{markers[key].symbol}</Text>
              </View>)}
            </View>
          </View>;
        })}
      </View>
    </View>
  );
}

export function MetricGrid({ data, scale = 1, print = false }: SummaryProps) {
  const rows = [
    [{ label: "미룬 횟수", value: data.postponed }, { label: "도망 횟수", value: data.escapes }],
    [{ label: "전화 거절", value: data.declined }, { label: "딴짓 빚", value: data.debtMinutes }],
  ];
  return (
    <View style={{ gap: 7 * scale }}>
      {rows.map(row => <View key={row[0].label} style={{ flexDirection: "row", gap: 7 * scale }}>
        {row.map(({ label, value }) => <View key={label}
          accessible accessibilityLabel={`${label} ${value}${label === "딴짓 빚" ? "분" : "회"}`}
          style={{ minWidth: 0, flex: 1, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
            paddingVertical: (print ? 6 : 12) * scale, paddingHorizontal: 11 * scale, borderRadius: 10 * scale,
            flexDirection: print ? "row" : "column", alignItems: print ? "center" : "flex-start",
            justifyContent: "space-between", gap: 2 * scale }}>
          <Text allowFontScaling={!print} style={{ color: colors.muted, fontWeight: "600", fontSize: 13 * scale }}>{label}</Text>
          <Text allowFontScaling={!print} style={{ ...numericFont, color: colors.text, fontWeight: "800", fontSize: (print ? 20 : 28) * scale }}>
            {value}<Text style={{ color: colors.muted, fontSize: 12 * scale }}> {label === "딴짓 빚" ? "분" : "회"}</Text>
          </Text>
        </View>)}
      </View>)}
    </View>
  );
}
