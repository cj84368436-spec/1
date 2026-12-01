import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { randomUUID } from "expo-crypto";
import {
  Button,
  Card,
  Label,
  Missing,
  Page,
  Title,
  failure,
  goBack,
  row,
  useClock,
  useTask,
} from "../../src/features/ui";
import { useData, update, snapshot } from "../../src/services/store";
import { characterInfo } from "../../src/content/characters";
import { CharacterAvatar } from "../../src/features/CharacterAvatar";
import { focusDone, cancel } from "../../src/services/notifications";
import { useScreenAwake } from "../../src/services/awake";
export default function Focus() {
  const task = useTask(),
    data = useData(),
    now = useClock(),
    [minutes, set] = useState<15 | 25 | 50>(25);
  useScreenAwake("jebal-focus");
  if (!task) return <Missing />;
  const running = data.sessions.find(
    (s) => s.status === "running" && s.end > now,
  );
  const session = data.sessions
    .slice()
    .reverse()
    .find((s) => s.taskId === task.id && s.status !== "cancelled");
  const finished = session && session.end <= now;
  const seconds = session
    ? Math.max(0, Math.ceil((session.end - now) / 1000))
    : minutes * 60;
  const info = characterInfo(data, task.character);
  async function start() {
    if (!task) return;
    const taskId = task.id,
      start = Date.now(),
      sessionId = randomUUID(),
      end = start + minutes * 60000;
    try {
      await update((d) => {
        // 이미 다른 타이머가 돌고 있거나 이미 인증한 일이면 아무것도 바꾸지 않는다.
        if (
          d.sessions.some((s) => s.status === "running" && s.end > start) ||
          d.tasks.find((t) => t.id === taskId)?.completion
        )
          return d;
        return {
          ...d,
          sessions: [
            ...d.sessions.map((s) =>
              s.status === "running" ? { ...s, status: "finished" as const } : s,
            ),
            {
              id: sessionId,
              taskId,
              minutes,
              start,
              end,
              status: "running" as const,
              exits: 0,
              warn: false,
            },
          ],
        };
      });
    } catch {
      failure();
      return;
    }
    if (!snapshot().sessions.some((s) => s.id === sessionId)) return;
    // 앱을 나가 있어도 끝나는 시각에 알림이 오도록 예약한다.
    const notification = await focusDone(data, task, end).catch(() => undefined);
    if (notification)
      await update((d) => ({
        ...d,
        sessions: d.sessions.map((s) =>
          s.id === sessionId ? { ...s, notification } : s,
        ),
      })).catch(() => {});
  }
  async function stop() {
    if (!session) return;
    try {
      await update((d) => ({
        ...d,
        sessions: d.sessions.map((s) =>
          s.id === session.id ? { ...s, status: "cancelled" as const } : s,
        ),
      }));
      void cancel(session.notification).catch(() => {});
    } catch {
      failure();
    }
  }
  return (
    <Page>
      <Label>{task.title}</Label>
      <Title>째려보기 집중</Title>
      <Card>
        <View style={{ alignItems: "center" }}>
          <CharacterAvatar
            info={info}
            stage={finished ? "calm" : "frenzy"}
            size={96}
            face="👀"
          />
        </View>
        <Label>
          {info.name} · {finished ? "끝까지 봤어요." : "지켜보고 있어요."}
          {session && session.exits > 0 ? `　·　이탈 ${session.exits}회` : ""}
        </Label>
        <Text
          style={{
            textAlign: "center",
            fontSize: 56,
            fontWeight: "800",
            fontVariant: ["tabular-nums"],
          }}
        >
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </Text>
      </Card>
      {task.completion ? (
        <Label>이미 인증한 할 일이에요.</Label>
      ) : finished ? (
        <>
          {session.exits > 0 && (
            <Label>
              집중 중 {session.exits}번 나갔지만 시간은 채웠어요. 완주로 인정하고
              이탈 횟수만 남겨 둘게요.
            </Label>
          )}
          <Button
            title="완주 인증하기"
            onPress={() => router.replace("/proof/" + task.id)}
          />
        </>
      ) : session ? (
        <Button secondary title="집중 중단" onPress={stop} />
      ) : running ? (
        <Button
          title="진행 중인 타이머 보기"
          onPress={() => router.replace("/focus/" + running.taskId)}
        />
      ) : (
        <>
          <View style={row}>
            {([15, 25, 50] as const).map((m) => (
              <Button
                key={m}
                title={m + "분"}
                secondary={m !== minutes}
                onPress={() => set(m)}
              />
            ))}
          </View>
          <Button title="집중 시작" onPress={() => void start()} />
        </>
      )}
      <Button secondary title="돌아가기" onPress={goBack} />
    </Page>
  );
}
