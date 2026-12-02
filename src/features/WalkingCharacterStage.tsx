import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import type { Stage } from "../domain/types";
import type { CharacterInfo } from "../content/characters";
import { characterImage } from "../content/characterImages";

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

const toneOf: Record<Stage, string> = {
  calm: "#E5EFE6",
  urgent: "#FCEFD8",
  frenzy: "#FBDED4",
};

const groundTone: Record<Stage, string> = {
  calm: "#C3D5C6",
  urgent: "#E3CDA1",
  frenzy: "#EBB9A7",
};

export const walkingStageHeight = 254;
const figureWidth = 104;
const figureHeight = 118;
const edge = 10;
/** 캐릭터 발끝과 바닥선이 만나는 높이. */
const groundLine = 18;

export interface WalkingCharacterStageProps {
  info: CharacterInfo;
  /** 걷는 속도와 흔들림을 정하는 단계. */
  stage: Stage;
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
        fontSize: 78,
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
  roasts,
}: WalkingCharacterStageProps) {
  const { width: windowWidth } = useWindowDimensions();
  const [measured, setMeasured] = useState(0);
  const [index, setIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  const width =
    measured || Math.max(220, Math.min(windowWidth, 560) - 48);
  const maxX = Math.max(0, width - figureWidth - edge * 2);
  const bubbleWidth = Math.min(Math.max(180, width - 16), 340);
  const walking = mode !== "runaway" && !reduceMotion && maxX > 0;
  const motion = mode === "idle" ? idleMotion : stageMotion[stage];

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
    if (!walking) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let direction: 1 | -1 = 1;
    x.setValue(0);
    facing.setValue(1);
    const walk = () => {
      if (cancelled) return;
      Animated.timing(x, {
        toValue: direction === 1 ? maxX : 0,
        duration: motion.stride,
        easing: Easing.linear,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (cancelled || !finished) return;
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
    if (!walking) return;
    hop.setValue(0);
    lean.setValue(0);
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

  const poke = () => {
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

  const bubbleAt = (at: number) => {
    const left = edge + at + figureWidth / 2 - bubbleWidth / 2;
    return Math.round(
      Math.min(Math.max(left, 4), Math.max(4, width - bubbleWidth - 4)),
    );
  };
  const bubbleX = x.interpolate({
    inputRange: [0, Math.max(1, maxX)],
    outputRange: [bubbleAt(0), bubbleAt(maxX)],
    extrapolate: "clamp",
  });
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
  const text = roasts.length > 0 ? roasts[index % roasts.length] : "";

  return (
    <View
      testID="walking-stage"
      accessible={false}
      onLayout={(e) => setMeasured(Math.round(e.nativeEvent.layout.width))}
      style={{
        height: walkingStageHeight,
        borderRadius: 22,
        backgroundColor: mode === "runaway" ? "#EFEFE9" : toneOf[stage],
        overflow: "hidden",
      }}
    >
      {mode === "runaway" ? (
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            padding: 20,
          }}
        >
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 18,
              borderWidth: 2,
              borderStyle: "dashed",
              borderColor: "#A6A6A0",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 15, color: "#8A8A84" }}>빈자리</Text>
          </View>
          <Text style={{ fontSize: 17, fontWeight: "800", color: "#20312F" }}>
            {info.name} · 자리 비움
          </Text>
          <Text
            style={{
              fontSize: 14,
              lineHeight: 21,
              color: "#5E5E58",
              textAlign: "center",
            }}
          >
            여기가 원래 서 있던 자리예요. 복귀 미션을 인증하면 다시 걸어 나옵니다.
          </Text>
        </View>
      ) : (
        <>
          <View
            style={{
              position: "absolute",
              left: 14,
              right: 14,
              bottom: groundLine,
              height: 2,
              borderRadius: 2,
              backgroundColor: groundTone[stage],
            }}
          />
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: edge,
              bottom: groundLine - 10,
              width: figureWidth,
              alignItems: "center",
              transform: [{ translateX: x }],
            }}
          >
            <View
              style={{ width: 62, height: 9, borderRadius: 9, backgroundColor: "rgba(32,49,47,0.10)" }}
            />
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 12,
              left: 0,
              width: bubbleWidth,
              transform: [{ translateX: bubbleX }],
            }}
          >
            <View
              style={{
                backgroundColor: "#FFFFFF",
                borderRadius: 16,
                borderWidth: 1.5,
                borderColor: "rgba(32,49,47,0.16)",
                paddingHorizontal: 12,
                paddingVertical: 10,
                gap: 2,
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  lineHeight: 16,
                  fontWeight: "800",
                  color: "#135746",
                  letterSpacing: -0.2,
                }}
              >
                {info.name}
              </Text>
              <Text
                accessibilityLiveRegion="polite"
                style={{ fontSize: 14, lineHeight: 19, color: "#20312F", fontWeight: "600" }}
                numberOfLines={3}
              >
                {text}
              </Text>
              <View
                style={{
                  alignSelf: "center",
                  width: 10,
                  height: 10,
                  marginBottom: -16,
                  marginTop: 3,
                  backgroundColor: "#FFFFFF",
                  borderRightWidth: 1.5,
                  borderBottomWidth: 1.5,
                  borderColor: "rgba(32,49,47,0.16)",
                  transform: [{ rotate: "45deg" }],
                }}
              />
            </View>
          </Animated.View>
          <Animated.View
            style={{
              position: "absolute",
              left: edge,
              bottom: groundLine,
              width: figureWidth,
              height: figureHeight,
              transform: [
                { translateX: x },
                { translateY: hopY },
                { translateY: jumpY },
                { scaleX: mirror ? facing : 1 },
                { rotate: tilt },
              ],
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={info.name + " 다른 잔소리 듣기"}
              accessibilityHint="탭하면 말풍선에 다른 잔소리가 나와요."
              onPress={poke}
              style={{ width: figureWidth, height: figureHeight }}
            >
              <Figure info={info} stage={stage} />
            </Pressable>
          </Animated.View>
        </>
      )}
    </View>
  );
}
