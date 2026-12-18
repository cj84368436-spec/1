import { useEffect, useState } from "react";
import {
  AccessibilityInfo, Animated, AppState, Platform, Pressable, ScrollView, StyleSheet, Text, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { StatusBar } from "expo-status-bar";
import { useIsFocused } from "@react-navigation/native";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import * as Haptics from "expo-haptics";
import type { CharacterInfo } from "../content/characters";
import { line } from "../content/select";
import { CharacterAvatar } from "./CharacterAvatar";
import { colors, darkScreen, numericFont } from "./theme";
import { useClock } from "./ui";

interface CallProps {
  info: CharacterInfo;
  title: string;
  roast?: string | null;
  due: number;
  startTitle: string;
  onStart: () => void;
  onClose: () => void;
  onDecline: () => void;
  onSnooze?: () => void;
  busy?: boolean;
  demo?: boolean;
}

function startRing() {
  const sound = require("../../assets/ring.wav");
  if (Platform.OS === "web") {
    // Expo's web player drops the play() promise. Answering during load aborts it.
    const { Asset } = require("expo-asset") as typeof import("expo-asset");
    const ring = new Audio(Asset.fromModule(sound).uri);
    ring.loop = true;
    void ring.play().catch(error => {
      if (error.name !== "AbortError" && error.name !== "NotAllowedError") {
        console.warn("벨소리를 재생할 수 없어요.", error);
      }
    });
    return () => ring.pause();
  }
  const player = createAudioPlayer(sound);
  let live = true;
  void setAudioModeAsync({ playsInSilentMode: true }).then(() => {
    if (live) {
      player.loop = true;
      player.play();
    }
  }).catch(() => {});
  return () => {
    live = false;
    player.remove();
  };
}

const openings: Record<CharacterInfo["tone"], (title: string) => string> = {
  mom: t => `‘${t}’ 한다더니, 시작은 했니?`,
  professor: t => `‘${t}’ 진행 상황을 들을 수 있을까요?`,
  boss: t => `‘${t}’ 건으로 전화했어요.`,
  coach: t => `‘${t}’ 시작할 시간입니다!`,
  roommate: t => `‘${t}’ 아직 할 일 목록에 있던데?`,
  ex: t => `‘${t}’ 한다던 거 기억나?`,
};

function RingControl({ answer = false, label, disabled, onPress }: {
  answer?: boolean; label: string; disabled?: boolean; onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.ringControl, (pressed || disabled) && styles.dim]}
    >
      <View style={[styles.roundButton, answer ? styles.green : styles.red]}>
        <Ionicons name="call" size={29} color="white" style={!answer && styles.hangUp} />
      </View>
      <Text style={styles.controlLabel}>{label}</Text>
    </Pressable>
  );
}

export function IncomingCall({
  info, title, roast, due, startTitle, onStart, onClose, onDecline, onSnooze, busy, demo,
}: CallProps) {
  const now = useClock();
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === "active");
  const [answered, setAnswered] = useState(false);
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  const [pulse] = useState(() => new Animated.Value(0));
  const [seed] = useState(Date.now);
  const [visible, setVisible] = useState(0);
  const speech = roast ?? openings[info.tone](title) + " " + line(info.tone, "frenzy", seed);
  const seconds = Math.max(0, Math.ceil((due - now) / 1000));

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => setActive(state === "active"));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    let current = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (current) setReduceMotion(value);
    }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", value => {
      current = false;
      setReduceMotion(value);
    });
    return () => {
      current = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (answered || !focused || !active || reduceMotion !== false) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: true, isInteraction: false }),
      Animated.timing(pulse, { toValue: 0, duration: 1100, useNativeDriver: true, isInteraction: false }),
    ]));
    animation.start();
    return () => {
      animation.stop();
      pulse.setValue(0);
    };
  }, [answered, focused, active, reduceMotion, pulse]);

  useEffect(() => {
    if (answered || !focused || !active) return;
    // A direct web link has no interaction authorizing autoplay or vibration.
    if (Platform.OS === "web" && !navigator.userActivation?.hasBeenActive) return;
    const stopRing = startRing();
    const buzz = () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    buzz();
    const timer = setInterval(buzz, 1900);
    return () => {
      clearInterval(timer);
      stopRing();
    };
  }, [answered, focused, active]);

  useEffect(() => {
    if (!answered || reduceMotion === true) return;
    let count = 0;
    const timer = setInterval(() => {
      count++;
      setVisible(count);
      if (count >= speech.length) clearInterval(timer);
    }, 34);
    return () => clearInterval(timer);
  }, [answered, speech, reduceMotion]);

  return (
    <SafeAreaView style={styles.screen}>
      {focused && <StatusBar style="light" />}
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.content}>
          <View style={styles.status}>
            <View style={[styles.statusDot, answered && styles.green]} />
            <Text style={styles.statusText}>
              {demo ? "체험 전화" : "제발좀해"} · {answered ? "통화 중" : "수신 전화"}
            </Text>
          </View>

          <View style={styles.details}>
            <View style={styles.portraitArea}>
              {!answered && (
                <Animated.View
                  style={[styles.halo, {
                    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0.3] }),
                    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.09] }) }],
                  }]}
                />
              )}
              <View style={styles.portrait}>
                <CharacterAvatar info={info} stage={answered ? "urgent" : "frenzy"} size={184} />
              </View>
            </View>
            <Text accessibilityRole="header" style={styles.name}>{info.name}</Text>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.clock}>
              {seconds === 0 ? "마감 시간이 됐어요" : `마감 ${Math.floor(seconds / 60)}분 ${seconds % 60}초 전`}
            </Text>
            {answered && (
              <View style={styles.bubble}>
                <Text accessibilityLabel={speech} style={styles.speech}>
                  {reduceMotion ? speech : speech.slice(0, visible) || "…"}
                </Text>
              </View>
            )}
          </View>

          {answered ? (
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: !!busy }}
                onPress={onStart}
                style={({ pressed }) => [styles.focusButton, (pressed || busy) && styles.dim]}
              >
                <Text style={styles.focusLabel}>{startTitle}</Text>
              </Pressable>
              <View style={styles.secondaryActions}>
                {onSnooze && (
                  <Pressable
                    accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: !!busy }}
                    onPress={onSnooze}
                    style={({ pressed }) => [styles.secondaryButton, (pressed || busy) && styles.dim]}
                  >
                    <Text style={styles.secondaryLabel}>5분 뒤 다시 전화</Text>
                  </Pressable>
                )}
                <Pressable
                  accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: !!busy }}
                  onPress={onClose}
                  style={({ pressed }) => [styles.secondaryButton, (pressed || busy) && styles.dim]}
                >
                  <Text style={[styles.secondaryLabel, styles.endLabel]}>{demo ? "체험 건너뛰기" : "통화 종료"}</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.ringActions}>
              <RingControl label={demo ? "체험 건너뛰기" : "거절"} disabled={busy} onPress={onDecline} />
              <RingControl answer label="받기" disabled={busy} onPress={() => setAnswered(true)} />
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: darkScreen.background },
  scroll: { flexGrow: 1, alignItems: "center" },
  content: { width: "100%", maxWidth: 520, flexGrow: 1, paddingHorizontal: 24, paddingTop: 26, paddingBottom: 28 },
  status: { alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 8 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary },
  statusText: { fontSize: 14, fontWeight: "600", color: "#CBD5E1" },
  details: { flexGrow: 1, width: "100%", alignItems: "center", justifyContent: "center", paddingVertical: 28 },
  portraitArea: { width: 224, height: 224, alignItems: "center", justifyContent: "center", marginBottom: 16 },
  portrait: { width: 184, height: 184, borderRadius: 92, overflow: "hidden", backgroundColor: "#FFE8A0" },
  halo: { position: "absolute", width: 202, height: 202, borderRadius: 101, borderWidth: 1, borderColor: "#A998FF", backgroundColor: darkScreen.panel },
  name: { color: darkScreen.text, fontSize: 36, fontWeight: "800", textAlign: "center", letterSpacing: -1 },
  title: { color: darkScreen.secondaryText, fontSize: 19, fontWeight: "600", textAlign: "center", marginTop: 12 },
  clock: { ...numericFont, color: colors.primaryTint, fontSize: 15, fontWeight: "600", fontVariant: ["tabular-nums"], textAlign: "center", marginTop: 6 },
  bubble: { alignSelf: "stretch", marginTop: 24, backgroundColor: darkScreen.panel, borderWidth: 1, borderColor: darkScreen.border, borderRadius: 20, borderTopLeftRadius: 5, padding: 16 },
  speech: { color: darkScreen.text, fontSize: 17, lineHeight: 26 },
  ringActions: { flexDirection: "row", justifyContent: "space-evenly", gap: 12, paddingBottom: 8 },
  ringControl: { flex: 1, maxWidth: 140, alignItems: "center", gap: 10 },
  roundButton: { alignItems: "center", justifyContent: "center", width: 68, height: 68, borderRadius: 34 },
  green: { backgroundColor: colors.success },
  red: { backgroundColor: colors.danger },
  hangUp: { transform: [{ rotate: "135deg" }] },
  controlLabel: { color: darkScreen.text, fontSize: 15, fontWeight: "600", textAlign: "center" },
  actions: { width: "100%", gap: 8 },
  focusButton: { minHeight: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, padding: 12 },
  focusLabel: { color: colors.onPrimary, fontWeight: "700", fontSize: 17, textAlign: "center" },
  secondaryActions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  secondaryButton: { flexGrow: 1, minHeight: 48, justifyContent: "center", alignItems: "center", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: darkScreen.panel },
  secondaryLabel: { color: darkScreen.secondaryText, fontSize: 15, fontWeight: "600", textAlign: "center" },
  endLabel: { color: "#FF9D9E" },
  dim: { opacity: 0.65 },
});
