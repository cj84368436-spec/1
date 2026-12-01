import { useEffect, useState } from "react";
import { AppState, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { router } from "expo-router";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import * as Haptics from "expo-haptics";
import { characterInfo } from "../../src/content/characters";
import { shouldCall } from "../../src/domain/rules";
import { recordEvent } from "../../src/domain/state";
import { useData, update } from "../../src/services/store";
import { line } from "../../src/content/select";
import { CharacterAvatar } from "../../src/features/CharacterAvatar";
import {
  Button,
  Missing,
  Page,
  goBack,
  failure,
  useBanner,
  useTask,
} from "../../src/features/ui";
export default function Call() {
  const task = useTask(),
    data = useData(),
    banner = useBanner(),
    focused = useIsFocused();
  const [answered, setAnswered] = useState(false),
    [count, setCount] = useState(0),
    [active, setActive] = useState(AppState.currentState === "active");
  const [seed] = useState(() => Date.now());
  const info = task ? characterInfo(data, task.character) : undefined;
  const speech = info ? line(info.tone, "frenzy", seed, info.tone) : "";
  useEffect(() => {
    if (!task || !shouldCall(task, Date.now())) return;
    void update((d) => ({
      ...d,
      tasks: d.tasks.map((t) =>
        t.id === task.id ? { ...t, called: true } : t,
      ),
    })).catch(failure);
  }, [task]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) =>
      setActive(s === "active"),
    );
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!task || answered || !focused || !active) return;
    const player = createAudioPlayer(require("../../assets/ring.wav"));
    let live = true;
    void setAudioModeAsync({ playsInSilentMode: true })
      .then(() => {
        if (live) {
          player.loop = true;
          player.play();
        }
      })
      .catch(() => {});
    const buzz = () =>
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Warning,
      ).catch(() => {});
    buzz();
    const id = setInterval(buzz, 1900);
    return () => {
      live = false;
      clearInterval(id);
      player.remove();
    };
  }, [task?.id, answered, focused, active]);
  useEffect(() => {
    if (!answered) return;
    const id = setInterval(
      () =>
        setCount((n) => {
          if (n + 1 >= speech.length) clearInterval(id);
          return n + 1;
        }),
      70,
    );
    return () => clearInterval(id);
  }, [answered, speech]);
  if (!task || !info) return <Missing />;
  const decline = () => {
    one("call_declined");
    goBack();
    banner(info.name + " · " + line(info.tone, "decline", seed, info.tone), {
      label: "변명하기",
      run: () =>
        router.push({
          pathname: "/excuse/[taskId]",
          params: { taskId: task.id, source: "call" },
        }),
    });
  };
  /**
   * 거절·미루기는 같은 마감에 한 번만 쌓는다.
   * 화면을 다시 열거나 알림을 다시 눌러도 actionId가 같아 중복 집계되지 않는다.
   */
  const one = (kind: "call_declined") => {
    const actionId = `decline:${task.id}:${task.due}`;
    void update((d) =>
      recordEvent(d, {
        actionId,
        kind,
        at: Date.now(),
        taskId: task.id,
        characterId: task.character,
        source: "call",
      }),
    ).catch(failure);
  };
  return (
    <Page tone="#153D35">
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: 18,
        }}
      >
        <Text style={{ color: "#CBE4D4" }}>
          {answered ? "통화 중" : "제발좀해 · 수신 전화"}
        </Text>
        <View style={{ height: 200, justifyContent: "center" }}>
          <CharacterAvatar info={info} stage="frenzy" size={170} />
        </View>
        <Text style={{ fontSize: 36, color: "white", fontWeight: "800" }}>
          {info.name}
        </Text>
        <Text style={{ color: "#CBE4D4" }}>{task.title}</Text>
        {answered && (
          <Text style={{ fontSize: 22, color: "white", textAlign: "center" }}>
            {speech.slice(0, count)}
          </Text>
        )}
      </View>
      {answered ? (
        <Button secondary title="통화 종료" onPress={goBack} />
      ) : (
        <>
          <Button title="📞 받기" onPress={() => setAnswered(true)} />
          <Button secondary title="거절" onPress={decline} />
        </>
      )}
    </Page>
  );
}
