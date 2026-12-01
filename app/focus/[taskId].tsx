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
import { useData, update } from "../../src/services/store";
import { characters } from "../../src/content/characters";
export default function Focus() {
  const task = useTask(),
    data = useData(),
    now = useClock(),
    [minutes, set] = useState<15 | 25 | 50>(25);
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
  const c = characters[task.character];
  function start() {
    if (!task) return;
    const id = task.id;
    void update((d) => {
      const start = Date.now();
      if (
        d.sessions.some((s) => s.status === "running" && s.end > start) ||
        d.tasks.find((t) => t.id === id)?.completion
      )
        return d;
      return {
        ...d,
        sessions: [
          ...d.sessions.map((s) =>
            s.status === "running" ? { ...s, status: "finished" as const } : s,
          ),
          {
            id: randomUUID(),
            taskId: id,
            minutes,
            start,
            end: start + minutes * 60000,
            status: "running",
            exits: 0,
            warn: false,
          },
        ],
      };
    }).catch(failure);
  }
  return (
    <Page>
      <Label>{task.title}</Label>
      <Title>째려보기 집중</Title>
      <Card>
        <Text style={{ fontSize: 64, textAlign: "center" }}>{c.icon} 👀</Text>
        <Label>
          {c.name} · {finished ? "끝까지 봤어요." : "지켜보고 있어요."}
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
        <Button
          title="완주 인증하기"
          onPress={() => router.replace("/proof/" + task.id)}
        />
      ) : session ? (
        <Button
          secondary
          title="집중 중단"
          onPress={() =>
            update((d) => ({
              ...d,
              sessions: d.sessions.map((s) =>
                s.id === session.id ? { ...s, status: "cancelled" } : s,
              ),
            })).catch(failure)
          }
        />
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
          <Button title="집중 시작" onPress={start} />
        </>
      )}
      <Button secondary title="돌아가기" onPress={goBack} />
    </Page>
  );
}
