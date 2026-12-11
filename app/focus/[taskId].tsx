import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useIsFocused } from "@react-navigation/native";
import { router, useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import {
  Button,
  Card,
  Missing,
  Page,
  colors,
  failure,
  goBack,
  row,
  useClock,
  useTask,
} from "../../src/features/ui";
import { useData, update } from "../../src/services/store";
import { darkScreen, numericFont } from "../../src/features/theme";
import { characterInfo } from "../../src/content/characters";
import { withJosa } from "../../src/content/josa";
import { isRunaway } from "../../src/domain/state";
import { CharacterAvatar } from "../../src/features/CharacterAvatar";
import { syncCallSchedule } from "../../src/services/callSchedule";
import { useScreenAwake } from "../../src/services/awake";
async function startFocus(taskId: string, minutes: 2 | 15 | 25 | 50) {
  const start = Date.now();
  const end = start + minutes * 60000;
  const sessionId = randomUUID();
  try {
    await update((d) => {
      const task = d.tasks.find((t) => t.id === taskId);
      if (!task || task.completion || d.sessions.some((s) =>
        (s.taskId === taskId && s.status !== "cancelled") ||
        (s.status === "running" && s.end > start)
      )) return d;
      return {
        ...d,
        sessions: [
          ...d.sessions.map((s) =>
            s.status === "running" ? { ...s, status: "finished" as const } : s,
          ),
          { id: sessionId, taskId, minutes, start, end, status: "running", exits: 0, warn: false },
        ],
      };
    });
  } catch {
    failure();
    return;
  }
  await syncCallSchedule();
}

export default function Focus() {
  const task = useTask(),
    data = useData(),
    now = useClock(),
    [minutes, set] = useState<15 | 25 | 50>(25);
  useScreenAwake("jebal-focus");
  const focused = useIsFocused();
  const { start } = useLocalSearchParams<{ start?: string }>();
  const attempted = useRef<string | null>(null);
  const running = data.sessions.find(
    (s) => s.status === "running" && s.end > now,
  );
  const session = data.sessions
    .slice()
    .reverse()
    .find((s) => s.taskId === task?.id && s.status !== "cancelled");
  useEffect(() => {
    if ((start !== "1" && start !== "quick") || !task || task.completion || attempted.current === task.id) return;
    attempted.current = task.id;
    if (running && running.taskId !== task.id) {
      router.replace("/focus/" + running.taskId);
    } else if (!session) {
      void startFocus(task.id, start === "quick" ? 2 : 25).catch(failure);
    }
  }, [start, task, running, session]);
  if (!task) return <Missing />;
  const finished = session && session.end <= now;
  const seconds = session
    ? Math.max(0, Math.ceil((session.end - now) / 1000))
    : minutes * 60;
  const info = characterInfo(data, task.character);
  // 가출한 캐릭터는 집중 화면에 다시 세우지 않는다(홈 무대와 같은 상태를 따른다).
  const runaway = isRunaway(data, task.character);
  async function stop() {
    if (!session) return;
    try {
      await update((d) => ({
        ...d,
        sessions: d.sessions.map((s) =>
          s.id === session.id ? { ...s, status: "cancelled" as const } : s,
        ),
      }));
      await syncCallSchedule();
    } catch {
      failure();
    }
  }
  return (
    <Page tone={darkScreen.background}>
      {focused && <StatusBar style="light" />}
      <Text style={styles.caption}>{task.title}</Text>
      <Text accessibilityRole="header" style={styles.heading}>째려보기 집중</Text>
      <Card tone={darkScreen.panel}>
        <View style={{ alignItems: "center", gap: 12 }}>
          {runaway ? (
            <View
              accessible
              accessibilityLabel={`${info.name} 자리 비움`}
              style={{
                width: 96, height: 96, borderRadius: 48, borderWidth: 2, borderStyle: "dashed",
                borderColor: darkScreen.secondaryText, backgroundColor: darkScreen.background,
                alignItems: "center", justifyContent: "center",
              }}
            >
              <Text style={{ color: darkScreen.secondaryText, fontWeight: "700" }}>빈자리</Text>
            </View>
          ) : (
            <CharacterAvatar
              info={info}
              stage={finished ? "calm" : "frenzy"}
              size={124}
              face="👀"
            />
          )}
          <Text style={{ color: darkScreen.secondaryText, fontSize: 15, lineHeight: 22, textAlign: "center" }}>
            {runaway
              ? `${withJosa(info.name, "은/는")} 자리를 비웠어요. 타이머는 그대로 돌아가요.`
              : `${info.name} · ${finished ? "끝까지 봤어요." : "지켜보고 있어요."}`}
            {session && session.exits > 0 ? `　·　이탈 ${session.exits}회` : ""}
          </Text>
        </View>
        <Text
          style={{
            ...numericFont,
            textAlign: "center",
            color: finished ? colors.successTint : darkScreen.text,
            fontSize: 56,
            fontWeight: "800",
            fontVariant: ["tabular-nums"],
          }}
        >
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </Text>
      </Card>
      {task.completion ? (
        <Text style={styles.caption}>이미 인증한 할 일이에요.</Text>
      ) : finished ? (
        <>
          {session.exits > 0 && (
            <Text style={styles.caption}>
              집중 중 {session.exits}번 나갔지만 시간은 채웠어요. 완주로 인정하고
              이탈 횟수만 남겨 둘게요.
            </Text>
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
          <Button title="집중 시작" onPress={() => void startFocus(task.id, minutes).catch(failure)} />
        </>
      )}
      <Button secondary title="돌아가기" onPress={goBack} />
    </Page>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 30, lineHeight: 39, color: darkScreen.text, fontWeight: "800" },
  caption: { fontSize: 15, lineHeight: 22, color: darkScreen.secondaryText },
});
