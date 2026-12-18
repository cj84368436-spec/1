import { emotions, type Emotion } from "../domain/reaction";
import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import type { Stage } from "../domain/types";
import type { CharacterInfo } from "../content/characters";
import { characterImage } from "../content/characterImages";
import { colors } from "./theme";

/**
 * 홈 화면 위쪽 '무대'에서 캐릭터가 좌우로 아장아장 걸어 다니며 잔소리를 뱉는 컴포넌트.
 *
 * - 단계(calm/urgent/frenzy)가 급해질수록 무대를 가로지르는 시간이 짧아지고,
 *   통통 튀는 높이와 좌우 기울기가 커진다(`stageMotion`).
 * - 캐릭터를 탭하면 다음 잔소리로 넘어가고 그 자리에서 작게 점프한다.
 * - 이미지가 아직 없으면 이모지로, 전신 이미지(투명 PNG·JPG)가 들어오면 잘라내지 않고
 *   전신 그대로 세워서 걷게 한다. 이동 방향이 바뀌면 좌우가 반전된다(이미지일 때).
 */
export type WalkingMode = "walk" | "idle" | "runaway";

/**
 * 단계별 걸음. `stride`는 무대 한쪽 끝에서 반대쪽 끝까지 걷는 시간(ms).
 * `hop`은 한 걸음(통통) 주기, `hopHeight`·`lean`은 튀는 높이(px)와 기우는 각도(도),
 * `pause`는 끝에 닿았을 때 돌아서기 전에 쉬는 시간(ms)이다.
 */
export const stageMotion = {
  calm: { stride: 8400, hop: 780, hopHeight: 3, lean: 2.5, pause: 520 },
  urgent: { stride: 5200, hop: 520, hopHeight: 6, lean: 4.5, pause: 200 },
  frenzy: { stride: 2600, hop: 340, hopHeight: 9, lean: 7, pause: 0 },
} as const;

/** 할 일이 없을 때는 calm보다 더 느릿하게 산책한다(등록할 거리를 기다리는 속도). */
const idleMotion = { stride: 12000, hop: 900, hopHeight: 3, lean: 2, pause: 900 };

export const walkingStageHeight = 328;
const figureWidth = 216;
const figureHeight = 216;
const edge = 8;
// 무대 위에서 발끝이 닿는 선(무대 아래에서 잰 값). 바닥 띠의 윗변과 같은 높이다.
const groundLine = 24;
// 캐릭터 PNG는 투명 여백을 잘라 발끝이 이미지 아래 끝에 맞닿아 있다.
const assetFootInset = 0;

export interface WalkingCharacterStageProps {
  info: CharacterInfo;
  /** 걷는 속도와 흔들림을 정하는 단계. */
  stage: Stage;
  emotion?: Emotion;
  mode?: WalkingMode;
  /** 말풍선에 차례로 보여 줄 잔소리. 탭하면 다음 줄로 넘어간다. */
  roasts: readonly string[];
}

/** 전신 이미지든 이모지든 같은 크기로 세운다. 원형으로 잘라 보지 않는다. */
function Figure({ info, stage }: { info: CharacterInfo; stage: Stage }) {
  const source = info.photoUri
    ? { uri: info.photoUri }
    : characterImage(info.tone, stage);
  if (source)
    return (
      <Image
        source={source}
        accessibilityLabel={info.name}
        style={{ width: figureWidth, height: figureHeight }}
        resizeMode="contain"
      />
    );
  return (
    <Text
      style={{
        width: figureWidth,
        height: figureHeight,
        lineHeight: figureHeight,
        textAlign: "center",
        fontSize: 100,
      }}
    >
      {info.icon}
    </Text>
  );
}

export function WalkingCharacterStage({
  info,
  stage,
  mode = "walk",
  emotion,
  roasts,
}: WalkingCharacterStageProps) {
  const { width: windowWidth } = useWindowDimensions();
  const [measured, setMeasured] = useState(0);
  const [index, setIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  const width =
    measured || Math.max(220, Math.min(windowWidth, 560) - 48);
  const maxX = Math.max(0, width - figureWidth - edge * 2);
  const bubbleWidth = Math.min(width - 32, 400);
  const walking = mode !== "runaway" && !reduceMotion && maxX > 0;
  const sulk = emotion === "sulking";
  const motion = sulk ? { ...idleMotion, stride: 16000, hopHeight: 1, pause: 2400 }
    : emotion === "boiling" ? { ...stageMotion.frenzy, stride: 2100, hopHeight: 11 }
    : mode === "idle" ? idleMotion : stageMotion[stage];

  const x = useState(() => new Animated.Value(0))[0];
  // 몸을 돌리는 방향(1 = 오른쪽, -1 = 왼쪽). React 상태로 두면 걸음마다 화면을 다시 그려야 해서
  // Animated.Value로만 바꾼다 — 네이티브가 알아서 뒤집는다.
  const facing = useState(() => new Animated.Value(1))[0];
  const hop = useState(() => new Animated.Value(0))[0];
  const lean = useState(() => new Animated.Value(0))[0];
  const jump = useState(() => new Animated.Value(0))[0];

  // 잔소리 목록이 바뀌면(단계·담당이 바뀌면) 첫 줄부터 다시 시작한다.
  useEffect(() => setIndex(0), [roasts]);
  useEffect(() => {
    if (reduceMotion || roasts.length < 2 || mode === "runaway") return;
    const timer = setTimeout(() => setIndex(i => (i + 1) % roasts.length), 9000);
    return () => clearTimeout(timer);
  }, [index, reduceMotion, roasts, mode]);

  useEffect(() => {
    let alive = true;
    try {
      void AccessibilityInfo.isReduceMotionEnabled()
        .then((on) => {
          if (alive && on) setReduceMotion(true);
        })
        .catch(() => {});
    } catch {
      // 모션 감소 설정을 읽을 수 없는 환경이면 그냥 걷게 둔다.
    }
    const listener = AccessibilityInfo.addEventListener?.(
      "reduceMotionChanged",
      (on) => setReduceMotion(on),
    );
    return () => {
      alive = false;
      listener?.remove?.();
    };
  }, []);

  // 좌우로 왕복. 끝에 닿으면 돌아서고(방향 반전), 잠깐 쉬었다가 다시 걷는다.
  useEffect(() => {
    x.setValue(maxX / 2);
    if (!walking) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let direction: 1 | -1 = 1;
    let duration: number = motion.stride / 2;
    facing.setValue(1);
    const walk = () => {
      if (cancelled) return;
      Animated.timing(x, {
        toValue: direction === 1 ? maxX : 0,
        duration,
        easing: Easing.linear,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (cancelled || !finished) return;
        duration = motion.stride;
        direction = direction === 1 ? -1 : 1;
        facing.setValue(direction);
        if (motion.pause > 0) timer = setTimeout(walk, motion.pause);
        else walk();
      });
    };
    walk();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      x.stopAnimation();
    };
  }, [walking, maxX, motion.stride, motion.pause, x, facing]);

  // 통통 튀기 + 좌우로 기우뚱. 걷지 않을 때는 세워 둔다.
  useEffect(() => {
    hop.setValue(0);
    lean.setValue(0);
    if (!walking) return;
    const half = Math.max(120, Math.round(motion.hop / 2));
    const bobbing = Animated.loop(
      Animated.sequence([
        Animated.timing(hop, {
          toValue: 1,
          duration: half,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(hop, {
          toValue: 0,
          duration: half,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    const swaying = Animated.loop(
      Animated.sequence([
        Animated.timing(lean, {
          toValue: 1,
          duration: motion.hop,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(lean, {
          toValue: -1,
          duration: motion.hop,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    bobbing.start();
    swaying.start();
    return () => {
      bobbing.stop();
      swaying.stop();
    };
  }, [walking, motion.hop, hop, lean]);

  const [poked, setPoked] = useState(0);
  useEffect(() => {
    if (!poked) return;
    const timer = setTimeout(() => setPoked(0), 1000);
    return () => clearTimeout(timer);
  }, [poked]);
  useEffect(() => setPoked(0), [roasts]);
  const poke = () => {
    setPoked(n => n + 1);
    setIndex((i) => (roasts.length > 1 ? (i + 1) % roasts.length : i));
    if (reduceMotion) return;
    jump.setValue(0);
    Animated.sequence([
      Animated.timing(jump, {
        toValue: 1,
        duration: 120,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(jump, {
        toValue: 0,
        duration: 240,
        easing: Easing.bounce,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const hopY = hop.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -motion.hopHeight],
  });
  const jumpY = jump.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -16],
  });
  const tilt = lean.interpolate({
    inputRange: [-1, 1],
    outputRange: [`-${motion.lean}deg`, `${motion.lean}deg`],
  });
  // 이모지를 좌우로 뒤집으면 어색하므로, 이미지일 때만 몸을 돌린다.
  const mirror = Boolean(info.photoUri) || characterImage(info.tone, stage) !== undefined;
  const expression = poked && mode === "walk" ? stage === "calm" ? "urgent" : stage === "urgent" ? "frenzy" : "urgent" : stage;
  const text = roasts.length > 0 ? roasts[index % roasts.length] : "";

  return (
    <View
      testID="walking-stage"
      accessible={false}
      onLayout={(e) => setMeasured(Math.round(e.nativeEvent.layout.width))}
      style={[styles.stage, info.photoUri && styles.photoStage, mode === "runaway" && styles.emptyStage]}
    >
      {mode === "runaway" ? (
        <View style={styles.empty}>
          <View style={styles.vacancy}><Text style={styles.vacancyText}>빈자리</Text></View>
          <Text style={styles.absentName}>{info.name} · 자리 비움</Text>
          <Text style={styles.absentHint}>복귀 미션을 인증하면 다시 걸어 나와요.</Text>
        </View>
      ) : (
        <>
          <View pointerEvents="none" style={[styles.spotlight, emotion && { backgroundColor: emotions[emotion].light }]} />
          <View pointerEvents="none" style={styles.floor} />
          <View style={[styles.bubble, { width: bubbleWidth }]}>
            <Text accessibilityLiveRegion="polite" style={styles.quote}>{text}</Text>
            <View pointerEvents="none" style={styles.tail} />
          </View>
          <Animated.View pointerEvents="none"
            style={[styles.shadowTrack, { transform: [{ translateX: x }] }]}>
            <View style={styles.shadow} />
          </Animated.View>
          <Animated.View style={[styles.figure, {
            bottom: groundLine - (info.photoUri || !mirror ? 0 : assetFootInset),
            transform: [
              { translateX: x }, { translateY: hopY }, { translateY: jumpY },
              { scaleX: mirror ? facing : 1 }, { rotate: sulk && !poked ? "-9deg" : tilt },
            ],
          }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={info.name + (emotion === "proud" ? " 다른 칭찬 듣기" : " 다른 잔소리 듣기")}
              accessibilityHint="탭하면 말풍선에 다른 대사가 나와요."
              accessibilityValue={{ text }}
              onPress={poke}
              style={{ width: figureWidth, height: figureHeight }}
            >
              <Figure info={info} stage={expression} />
            </Pressable>
          </Animated.View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    minHeight: walkingStageHeight, alignItems: "center", paddingTop: 24,
    // 말풍선이 길어져도 캐릭터 머리와 겹치지 않게, 그림 높이만큼 아래를 비워 둔다.
    paddingBottom: figureHeight + groundLine + 8, overflow: "hidden",
    backgroundColor: colors.primaryTint,
  },
  photoStage: { paddingBottom: figureHeight + groundLine + 12 },
  spotlight: {
    position: "absolute", bottom: -30, width: 300, height: 300, borderRadius: 150,
    backgroundColor: "#FFF0AF",
  },
  floor: {
    position: "absolute", bottom: -88, left: "-10%", width: "120%", height: 114,
    borderTopLeftRadius: "50%", borderTopRightRadius: "50%", backgroundColor: "#D6CDFE",
  },
  bubble: {
    borderRadius: 20, backgroundColor: colors.surface, paddingHorizontal: 15,
    paddingVertical: 16, alignItems: "center",
  },
  quote: { color: colors.text, textAlign: "center", fontSize: 17, fontWeight: "700", lineHeight: 24 },
  tail: {
    position: "absolute", bottom: -4, width: 10, height: 10,
    backgroundColor: colors.surface, transform: [{ rotate: "45deg" }],
  },
  shadowTrack: {
    position: "absolute", left: edge, bottom: groundLine - 3, width: figureWidth, alignItems: "center",
  },
  shadow: { width: 92, height: 8, borderRadius: "50%", backgroundColor: colors.muted, opacity: 0.2 },
  figure: { position: "absolute", left: edge, width: figureWidth, height: figureHeight },
  emptyStage: { padding: 16, paddingBottom: 16, justifyContent: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  empty: { alignItems: "center", gap: 8 },
  vacancy: {
    width: 64, height: 64, borderRadius: 20, alignItems: "center", justifyContent: "center",
    borderColor: colors.muted, borderWidth: 1, borderStyle: "dashed",
  },
  vacancyText: { color: colors.muted, fontSize: 14 },
  absentName: { fontWeight: "700", color: colors.text, fontSize: 17 },
  absentHint: { color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: "center" },
});
