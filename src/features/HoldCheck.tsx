import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { colors } from "./ui";

export function HoldCheck({
  onComplete,
  disabled,
}: {
  onComplete: () => void;
  disabled: boolean;
}) {
  const start = useRef(0),
    timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const [progress, set] = useState(0);
  const reset = useCallback(() => {
    clearInterval(timer.current);
    start.current = 0;
    set(0);
  }, []);
  useFocusEffect(useCallback(() => reset, [reset]));
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") reset();
    });
    return () => sub.remove();
  }, [reset]);
  function begin() {
    reset();
    start.current = Date.now();
    timer.current = setInterval(() => {
      const fraction = Math.min(1, (Date.now() - start.current) / 3000);
      set(fraction);
      if (fraction === 1) {
        reset();
        onComplete();
      }
    }, 40);
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPressIn={begin}
      onPressOut={reset}
      style={{
        padding: 16,
        borderRadius: 14,
        overflow: "hidden",
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Text style={{ color: colors.text, fontSize: 16, fontWeight: "700" }}>
        양심 체크 ·{" "}
        {progress
          ? Math.ceil(3 * (1 - progress)) + "초 남음"
          : "3초 길게 누르기"}
      </Text>
      <View style={{ height: 4, marginTop: 10, borderRadius: 2, backgroundColor: colors.border, overflow: "hidden" }}>
        <View style={{ height: 4, backgroundColor: colors.primary, width: `${progress * 100}%` }} />
      </View>
    </Pressable>
  );
}
