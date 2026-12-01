import { useEffect, useState } from "react";
import { AppState, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import * as Haptics from "expo-haptics";
import { characters } from "../../src/content/characters";
import { shouldCall } from "../../src/domain/rules";
import { update } from "../../src/services/store";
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
    banner = useBanner(),
    focused = useIsFocused();
  const [answered, setAnswered] = useState(false),
    [count, setCount] = useState(0),
    [active, setActive] = useState(AppState.currentState === "active");
  const [seed] = useState(() => Date.now());
  const speech = task ? line(task.character, "frenzy", seed) : "";
  useEffect(() => {
    if (!task || !shouldCall(task, Date.now())) return;
    void update((data) => ({
      ...data,
      tasks: data.tasks.map((t) =>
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
  if (!task) return <Missing />;
  const c = characters[task.character];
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
          <CharacterAvatar character={task.character} stage="frenzy" size={170} />
        </View>
        <Text style={{ fontSize: 36, color: "white", fontWeight: "800" }}>
          {c.name}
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
          <Button
            secondary
            title="거절"
            onPress={() => {
              goBack();
              banner(c.name + " · " + line(task.character, "decline"));
            }}
          />
        </>
      )}
    </Page>
  );
}
