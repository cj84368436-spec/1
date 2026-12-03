import { useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import { characterInfo } from "../../src/content/characters";
import { line } from "../../src/content/select";
import { shouldCall } from "../../src/domain/rules";
import { recordEvent } from "../../src/domain/state";
import { IncomingCall } from "../../src/features/IncomingCall";
import { failure, goBack, Missing, useBanner, useTask } from "../../src/features/ui";
import { snoozeCall } from "../../src/services/callSchedule";
import { useData, update } from "../../src/services/store";

export default function Call() {
  const task = useTask();
  const data = useData();
  const banner = useBanner();
  const snoozing = useRef(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!task || !shouldCall(task, Date.now())) return;
    void update((d) => ({
      ...d,
      tasks: d.tasks.map((t) =>
        t.id === task.id && shouldCall(t, Date.now()) ? { ...t, called: true } : t,
      ),
    })).catch(failure);
  }, [task]);

  if (!task || task.completion) return <Missing />;
  const info = characterInfo(data, task.character);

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
