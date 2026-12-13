import { router } from "expo-router";
import { Text, View } from "react-native";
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
import { characterInfo } from "../../src/content/characters";
import { withJosa } from "../../src/content/josa";
import { trialTasks } from "../../src/domain/trial";
import type { Data, Task } from "../../src/domain/types";
import { proofLabel } from "../../src/features/proof";

const doneTime = new Intl.DateTimeFormat("ko-KR", {
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * '오늘 해낸 일'은 성적표 탭의 쿼리(`/report?view=today`)가 아니라 자기 주소(`/today`)를 가진 화면이다.
 * 탭 주소에 `view`가 남아 성적표 탭을 눌러도 주간 성적표로 돌아오지 못하던 문제를 없앤다.
 * 탭바에는 `href: null`로 숨기고, 완료·첫 체험 뒤에만 들어온다.
 */
export default function Today() {
  const data = useData(),
    now = useClock();
  const today = new Date(now).toDateString();
  const completed = data.tasks
    .filter(
      (t) =>
        t.completion && new Date(t.completion.at).toDateString() === today,
    )
    .sort((a, b) => b.completion!.at - a.completion!.at);
  const late = completed.filter((t) => t.completion!.at > t.due).length;
  const trial = data.trial;
  const stampedToday =
    trial?.completedAt !== undefined &&
    new Date(trial.completedAt).toDateString() === today;
  return (
    <Page>
      <Title>오늘 해낸 일</Title>
      {(completed.length > 0 || stampedToday) && (
        <Card>
          <Label>오늘의 결산</Label>
          <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 26, fontWeight: "800", letterSpacing: -0.6 }}>
            {completed.length}개 해냈어요
          </Text>
          <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 21 }}>
            {latestLine(data, completed, late, stampedToday)}
          </Text>
        </Card>
      )}
      {stampedToday && (
        <Card>
          <Label>첫 체험 · 2분 완료 도장</Label>
          <Title>{trialTasks[trial.character].title}</Title>
          <Label>
            {withJosa(characterInfo(data, trial.character).name, "와/과")} 2분을
            채웠어요.
          </Label>
        </Card>
      )}
      {completed.map((t) => (
        <Card key={t.id}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={{ color: colors.success, fontSize: 15, fontWeight: "800" }}>
              {t.completion!.at > t.due ? "지각 완료" : "완료"}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              {doneTime.format(t.completion!.at)}
            </Text>
          </View>
          <Title>{t.title}</Title>
          <Label>{proofLabel(t.completion!.proof)}</Label>
        </Card>
      ))}
      {!stampedToday && !completed.length && (
        <Label>오늘 완료한 일이 아직 없어요.</Label>
      )}
      <Button secondary title="주간 성적표 보기" onPress={() => router.push("/report")} />
      <Button title="할 일 등록" onPress={() => router.push("/tasks/new")} />
      {/* dismissTo는 웹 스택에서 아무 일도 하지 않아 replace로 홈에 보낸다. */}
      <Button secondary title="홈으로" onPress={() => router.replace("/home")} />
    </Page>
  );
}

/** 오늘 남긴 결산 한 줄. 없는 수치를 지어내지 않고 있는 것만 말한다. */
function latestLine(
  data: Data,
  completed: Task[],
  late: number,
  stampedToday: boolean,
) {
  const first = completed[0];
  const parts: string[] = [];
  if (first) {
    const name = characterInfo(data, first.character).name;
    parts.push(`${name}도 이건 인정할 거예요`);
  }
  if (late > 0) parts.push(`그중 ${late}건은 지각이지만 끝낸 건 끝낸 거예요`);
  if (completed.length >= 2) parts.push("이대로만 가면 이번 주 성적표가 달라져요");
  if (stampedToday && completed.length === 0) parts.push("2분 체험부터 시작한 하루예요");
  return parts.length ? parts.join(" · ") + "." : "이제 첫 번째를 남겨 볼까요?";
}
