import { useLocalSearchParams, router } from "expo-router";
import { Text } from "react-native";
import { Button, Card, Label, Page, Title, useClock } from "../src/features/ui";
import { useData } from "../src/services/store";
import { weekReport } from "../src/domain/rules";
import { characters } from "../src/content/characters";
import { line } from "../src/content/select";
export default function Report() {
  const data = useData(),
    now = useClock(),
    { taskId } = useLocalSearchParams<{ taskId?: string }>();
  const t = data.tasks.find((t) => t.id === taskId),
    result = weekReport(data.tasks, now);
  return (
    <Page>
      <Title>게으름 성적표</Title>
      {t?.completion && (
        <Card tone="#DCEFE2">
          <Label>
            {characters[t.character].icon} {characters[t.character].name}
          </Label>
          <Text style={{ fontSize: 22, fontWeight: "700" }}>
            {line(t.character, "praise", t.completion.at)}
          </Text>
          <Label>
            {t.title} · {t.completion.at > t.due ? "지각 완료" : "완료"}
          </Label>
        </Card>
      )}
      <Card>
        <Label>이번 주 마감 · 월요일부터 일요일까지</Label>
        <Title>달성 {result.achieved}건</Title>
        <Label>
          실패 {result.failed}건　·　진행 중 {result.pending}건
        </Label>
        <Label>실패 중 지각 완료 {result.late}건</Label>
      </Card>
      <Button title="홈으로" onPress={() => router.dismissTo("/home")} />
    </Page>
  );
}
