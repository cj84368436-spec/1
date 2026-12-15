import { useRef, useState } from "react";
import { router } from "expo-router";
import { characterInfo } from "../../src/content/characters";
import { withJosa } from "../../src/content/josa";
import { line } from "../../src/content/select";
import { isRunaway, recordEvent } from "../../src/domain/state";
import { inAppLine } from "../../src/domain/companion";
import { IncomingCall } from "../../src/features/IncomingCall";
import {
  Button, Card, Label, Page, Title, failure, goBack, Missing, useBanner, useTask,
} from "../../src/features/ui";
import { snoozeCall } from "../../src/services/callSchedule";
import { useData, update } from "../../src/services/store";

export default function Call() {
  const task = useTask();
  const data = useData();
  const banner = useBanner();
  const snoozing = useRef(false);
  const [busy, setBusy] = useState(false);

  if (!task || task.completion) return <Missing />;
  const info = characterInfo(data, task.character);
  // 가출한 캐릭터는 자리에 없으므로 전화도 받을 수 없다(홈 무대·복귀 미션과 같은 상태).
  if (isRunaway(data, task.character))
    return <Page>
      <Label>{task.title}</Label>
      <Title>지금은 전화를 받을 수 없어요</Title>
      <Card>
        <Label>
          {withJosa(info.name, "은/는")} 자리를 비웠어요. 복귀 미션을 인증하면 다시 전화해요.
        </Label>
      </Card>
      <Button title="복귀 미션 가기" onPress={() => router.replace({
        pathname: "/mission/[characterId]", params: { characterId: task.character },
      })} />
      <Button variant="ghost" title="홈으로" onPress={goBack} />
    </Page>;

  function decline() {
    if (!task) return;
    void update((d) => recordEvent(d, {
      actionId: `decline:${task.id}:${task.due}`,
      kind: "call_declined",
      at: Date.now(),
      taskId: task.id,
      characterId: task.character,
      source: "call",
    })).catch(failure);
    goBack();
    banner(info.name + " · " + line(info.tone, "decline"), {
      label: "변명하기",
      run: () => router.push({ pathname: "/excuse/[taskId]", params: { taskId: task.id, source: "call" } }),
    });
  }

  async function snooze() {
    if (!task || snoozing.current) return;
    snoozing.current = true;
    setBusy(true);
    try {
      if (await snoozeCall(task.id)) {
        goBack();
        banner("5분 뒤 다시 전화할게요.");
      } else {
        banner("지금은 이 전화를 미룰 수 없어요.");
      }
    } catch {
      failure();
    } finally {
      snoozing.current = false;
      setBusy(false);
    }
  }

  return (
    <IncomingCall
      key={task.id}
      info={info}
      title={task.title}
      roast={inAppLine(data, task, Date.now())}
      due={task.due}
      startTitle="지금 25분 집중 시작"
      onStart={() => router.replace({ pathname: "/focus/[taskId]", params: { taskId: task.id, start: "1" } })}
      onSnooze={snooze}
      onDecline={decline}
      onClose={goBack}
      busy={busy}
    />
  );
}
