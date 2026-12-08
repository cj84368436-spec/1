import { useLocalSearchParams, router } from "expo-router";
import { Image, Text, View } from "react-native";
import {
  Button,
  Card,
  Label,
  Page,
  Title,
  colors,
  useClock,
} from "../../src/features/ui";
import { useData } from "../../src/services/store";
import { buildWidget, widgetLines } from "../../src/services/widget";
import { weeklyPresentation } from "../../src/features/sharing/presentation";
import { DeadlineStrip, MetricGrid, Score } from "../../src/features/sharing/WeeklySummary";
import { characterInfo } from "../../src/content/characters";
import { withJosa } from "../../src/content/josa";
import { minuteText } from "../../src/features/time";
import { line } from "../../src/content/select";
import { CharacterAvatar } from "../../src/features/CharacterAvatar";
import { trialTasks } from "../../src/domain/trial";
import type { Proof } from "../../src/domain/types";

function proofLabel(proof: Proof, exits?: number) {
  if (proof.kind === "photo") return "사진 인증";
  if (proof.kind === "focus")
    return "집중 완주 인증" + (exits ? ` · 이탈 ${exits}회` : "");
  return "양심 체크";
}

export default function Report() {
  const data = useData(),
    now = useClock(),
    { taskId, view } = useLocalSearchParams<{ taskId?: string; view?: string }>();
  const t = data.tasks.find((t) => t.id === taskId),
    widget = widgetLines(buildWidget(data, now)),
    { card, metrics } = weeklyPresentation(data, now),
    info = t ? characterInfo(data, t.character) : undefined;
  const proof = t?.completion?.proof,
    session =
      proof?.kind === "focus"
        ? data.sessions.find((s) => s.id === proof.sessionId)
        : undefined;
  if (view === "today") {
    const today = new Date(now).toDateString();
    const completed = data.tasks.filter(t => t.completion && new Date(t.completion.at).toDateString() === today)
      .sort((a, b) => b.completion!.at - a.completion!.at);
    const trial = data.trial;
    const stampedToday = trial?.completedAt !== undefined && new Date(trial.completedAt).toDateString() === today;
    return (
      <Page>
        <Title>오늘 해낸 일</Title>
        {stampedToday && <Card>
          <Label>첫 체험 · 2분 완료 도장</Label>
          <Title>{trialTasks[trial.character].title}</Title>
          <Label>{withJosa(characterInfo(data, trial.character).name, "와/과")} 2분을 채웠어요.</Label>
        </Card>}
        {completed.map(t => <Card key={t.id}>
          <Title>{t.title}</Title>
          <Label>{proofLabel(t.completion!.proof)}</Label>
        </Card>)}
        {!stampedToday && !completed.length && <Label>오늘 완료한 일이 아직 없어요.</Label>}
        <Button title="할 일 등록" onPress={() => router.push("/tasks/new")} />
        <Button secondary title="홈으로" onPress={() => router.dismissTo("/home")} />
      </Page>
    );
  }
  return (
    <Page>
      <View style={{ gap: 5 }}>
        <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 14 }}>이번 주 · {card.period}</Text>
        <Title>게으름 성적표</Title>
      </View>
      {t?.completion && info && (
        <Card>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <CharacterAvatar info={info} stage="calm" size={44} />
            <Label>{info.name}</Label>
          </View>
          <Text style={{ fontSize: 22, fontWeight: "700" }}>
            {line(info.tone, "praise", t.completion.at, info.tone)}
          </Text>
          {proof?.kind === "photo" && proof.uri && (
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
          <Label>{minuteText(t.completion.at)}</Label>
        </Card>
      )}

      <Card>
        <Score data={card} />
        <View style={{ borderTopWidth: 1, borderColor: colors.border, paddingTop: 10 }}>
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: "700" }}>
            달성 {metrics.achieved}건　·　실패 {metrics.failed}건　·　진행 중 {metrics.pending}건
          </Text>
        </View>
        <Text style={{ fontSize: 13, lineHeight: 20, color: colors.muted }}>
          {card.grade === null
            ? "아직 집계할 마감이 없어요. 마감을 지킨 일과 지난 마감으로 달성률을 계산해요."
            : `실패 ${metrics.failed}건에는 지각 완료 ${metrics.late}건이 포함돼요.`}
        </Text>
      </Card>
      <Card>
        <DeadlineStrip data={card} />
      </Card>
      <View style={{ gap: 10 }}>
        <Text accessibilityRole="header" style={{ color: colors.text, fontWeight: "800", fontSize: 21 }}>이번 주의 흔적</Text>
        <MetricGrid data={card} />
        <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20 }}>
          미룬 횟수는 미루기·대출을 고른 횟수, 도망 횟수는 집중 중 앱을 나간 횟수예요. 이번 주 가출은 {metrics.runaways}회예요.
        </Text>
      </View>
      {metrics.character && (
        <Card>
          <Text style={{ color: colors.primary, fontSize: 14, fontWeight: "700" }}>{metrics.character.name}의 한줄평</Text>
          <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700", lineHeight: 29 }}>{metrics.character.comment}</Text>
        </Card>
      )}
      <Button title="공유 카드 만들기" onPress={() => router.push("/report/share")} />
      <Card>
        <Text style={{ color: colors.muted, fontSize: 14, fontWeight: "700" }}>수치심 위젯 미리보기</Text>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>{widget.small}</Text>
        {widget.medium !== widget.small && <Label>{widget.medium}</Label>}
        <Label>{widget.line}</Label>
      </Card>
      {taskId && <Button secondary title="홈으로" onPress={() => router.dismissTo("/home")} />}
    </Page>
  );
}
