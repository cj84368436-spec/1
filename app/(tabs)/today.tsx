import { router } from "expo-router";
import {
  Button,
  Card,
  Label,
  Page,
  Title,
  useClock,
} from "../../src/features/ui";
import { useData } from "../../src/services/store";
import { characterInfo } from "../../src/content/characters";
import { withJosa } from "../../src/content/josa";
import { trialTasks } from "../../src/domain/trial";
import { proofLabel } from "../../src/features/proof";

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
  const trial = data.trial;
  const stampedToday =
    trial?.completedAt !== undefined &&
    new Date(trial.completedAt).toDateString() === today;
  return (
    <Page>
      <Title>오늘 해낸 일</Title>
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
          <Title>{t.title}</Title>
          <Label>{proofLabel(t.completion!.proof)}</Label>
        </Card>
      ))}
      {!stampedToday && !completed.length && (
        <Label>오늘 완료한 일이 아직 없어요.</Label>
      )}
      <Button title="할 일 등록" onPress={() => router.push("/tasks/new")} />
      {/* dismissTo는 웹 스택에서 아무 일도 하지 않아 replace로 홈에 보낸다. */}
      <Button secondary title="홈으로" onPress={() => router.replace("/home")} />
    </Page>
  );
}
