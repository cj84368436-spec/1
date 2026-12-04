import { useEffect, useState } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useIsFocused } from "@react-navigation/native";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import * as Haptics from "expo-haptics";
import type { CharacterInfo } from "../content/characters";
import { line } from "../content/select";
import { CharacterAvatar } from "./CharacterAvatar";
import { Button, Page, useClock } from "./ui";

interface CallProps {
  info: CharacterInfo;
  title: string;
  due: number;
  startTitle: string;
  onStart: () => void;
  onClose: () => void;
  onDecline: () => void;
  onSnooze?: () => void;
  busy?: boolean;
  demo?: boolean;
}

const openings: Record<CharacterInfo["tone"], (title: string) => string> = {
  mom: t => `‘${t}’ 한다더니, 시작은 했니?`,
  professor: t => `‘${t}’ 진행 상황을 들을 수 있을까요?`,
  boss: t => `‘${t}’ 건으로 전화했어요.`,
  coach: t => `‘${t}’ 시작할 시간입니다!`,
  roommate: t => `‘${t}’ 아직 할 일 목록에 있던데?`,
  ex: t => `‘${t}’ 한다던 거 기억나?`,
};

export function IncomingCall({
  info, title, due, startTitle, onStart, onClose, onDecline, onSnooze, busy, demo,
}: CallProps) {
  const now = useClock();
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === "active");
  const [answered, setAnswered] = useState(false);
  const [seed] = useState(Date.now);
  const [visible, setVisible] = useState(0);
  const speech = openings[info.tone](title) + " " + line(info.tone, "frenzy", seed);
  const seconds = Math.max(0, Math.ceil((due - now) / 1000));

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => setActive(state === "active"));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (answered || !focused || !active) return;
    const player = createAudioPlayer(require("../../assets/ring.wav"));
    let live = true;
    void setAudioModeAsync({ playsInSilentMode: true }).then(() => {
      if (live) {
        player.loop = true;
        player.play();
      }
    }).catch(() => {});
    const buzz = () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    buzz();
    const timer = setInterval(buzz, 1900);
    return () => {
      live = false;
      clearInterval(timer);
      player.remove();
    };
  }, [answered, focused, active]);

  useEffect(() => {
    if (!answered) return;
    let count = 0;
    const timer = setInterval(() => {
      count++;
      setVisible(count);
      if (count >= speech.length) clearInterval(timer);
    }, 45);
    return () => clearInterval(timer);
  }, [answered, speech]);

  return (
    <Page tone="#153D35">
      {focused && <StatusBar style="light" />}
      <View style={styles.details}>
        <Text style={styles.muted}>
          {demo ? "체험 전화" : "제발좀해"} · {answered ? "통화 중" : "수신 전화"}
        </Text>
        <CharacterAvatar info={info} stage="frenzy" size={100} />
        <Text style={styles.name}>{info.name}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.clock}>
          {seconds === 0 ? "마감 시간이 됐어요" : `마감 ${Math.floor(seconds / 60)}분 ${seconds % 60}초 전`}
        </Text>
        {answered && <Text accessibilityLabel={speech} style={styles.speech}>{speech.slice(0, visible)}</Text>}
      </View>
      {!answered && <Button title="📞 받기" disabled={busy} onPress={() => setAnswered(true)} />}
      {(!demo || answered) && <Button title={startTitle} disabled={busy} onPress={onStart} />}
      {onSnooze && <Button secondary title="5분 뒤 다시 전화" disabled={busy} onPress={onSnooze} />}
      <Button
        secondary
        title={demo ? "체험 건너뛰기" : answered ? "통화 종료" : "거절"}
        disabled={busy}
        onPress={answered ? onClose : onDecline}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  details: { flex: 1, justifyContent: "center", alignItems: "center", gap: 8 },
  muted: { color: "#CBE4D4", fontSize: 15 },
  name: { color: "white", fontSize: 32, fontWeight: "800" },
  title: { color: "white", fontSize: 20, textAlign: "center", fontWeight: "600", marginVertical: 4 },
  clock: { color: "white", fontSize: 34, fontWeight: "800", fontVariant: ["tabular-nums"] },
  speech: { color: "white", fontSize: 21, textAlign: "center", marginTop: 6 },
});
