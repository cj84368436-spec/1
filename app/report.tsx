import { useLocalSearchParams, router } from "expo-router";
import { Image, Text, View } from "react-native";
import {
  Button,
  Card,
  Label,
  Page,
  Title,
  useClock,
} from "../src/features/ui";
import { useData } from "../src/services/store";
import { weekReport } from "../src/domain/rules";
import { characters } from "../src/content/characters";
import { line } from "../src/content/select";
import { CharacterAvatar } from "../src/features/CharacterAvatar";
import type { Proof } from "../src/domain/types";

function proofLabel(proof: Proof, exits?: number) {
  if (proof.kind === "photo") return "사진 인증";
  if (proof.kind === "focus")
    return "집중 완주 인증" + (exits ? ` · 이탈 ${exits}회` : "");
  return "양심 체크";
}

export default function Report() {
  const data = useData(),
    now = useClock(),
    { taskId } = useLocalSearchParams<{ taskId?: string }>();
  const t = data.tasks.find((t) => t.id === taskId),
    result = weekReport(data.tasks, now);
  const proof = t?.completion?.proof,
    session =
      proof?.kind === "focus"
        ? data.sessions.find((s) => s.id === proof.sessionId)
        : undefined;
  return (
    <Page>
      <Label>제발좀해</Label>
      <Title>주간 성적표</Title>
      {t?.completion && (
        <Card tone="#DCEFE2">
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <CharacterAvatar character={t.character} stage="calm" size={44} />
            <Label>{characters[t.character].name}</Label>
          </View>
          <Text style={{ fontSize: 22, fontWeight: "700" }}>
            {line(t.character, "praise", t.completion.at)}
          </Text>
          {proof?.kind === "photo" && (
            <Image
              source={{ uri: proof.uri }}
              accessibilityLabel="내가 찍은 인증 사진"
              style={{ width: "100%", height: 280, borderRadius: 14 }}
              resizeMode="cover"
            />
          )}
          <Text style={{ fontSize: 18, fontWeight: "700" }}>{t.title}</Text>
          <Label>
            {t.completion.at > t.due ? "지각 완료" : "완료"}　·　
            {proof ? proofLabel(proof, session?.exits) : ""}
          </Label>
          <Label>{new Date(t.completion.at).toLocaleString("ko-KR")}</Label>
        </Card>
      )}
      <Card>
        <Label>이번 주 마감 · 월요일부터 일요일까지</Label>
        <Title>달성 {result.achieved}건</Title>
        <Label>
          실패 {result.failed}건　·　진행 중 {result.pending}건
        </Label>
        <Label>실패 {result.failed}건에는 지각 완료 {result.late}건이 포함돼요.</Label>
      </Card>
      <Button title="홈으로" onPress={() => router.dismissTo("/home")} />
    </Page>
  );
}
