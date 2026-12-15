import React, {
  createContext,
  PropsWithChildren,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  Text,
  View,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useData } from "../services/store";
import { colors } from "./theme";
export { colors } from "./theme";

export const ink = colors.text, paper = colors.background, accent = colors.primary;
export const InMainTabs = createContext(false);
export interface NoticeAction {
  label: string;
  run: () => void;
}
export const Banner = createContext<
  (message: string, action?: NoticeAction) => void
>(() => {});
export function useBanner() {
  return useContext(Banner);
}
export function failure() {
  Alert.alert("처리하지 못했어요", "잠시 뒤 다시 시도해 주세요.");
}
export function useClock() {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
export function useTask() {
  const { taskId } = useLocalSearchParams<{ taskId: string }>();
  return useData().tasks.find((t) => t.id === taskId);
}
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/home");
}
export function Page({
  children, tone = paper, floating, contentContainerStyle,
}: PropsWithChildren<{ tone?: string; floating?: ReactNode; contentContainerStyle?: StyleProp<ViewStyle> }>) {
  const tabPage = useContext(InMainTabs);
  return (
    <SafeAreaView
      edges={tabPage ? ["top", "left", "right"] : ["top", "bottom", "left", "right"]}
      style={[styles.page, { backgroundColor: tone }]}
    >
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, tabPage && styles.tabContent, floating != null && styles.floatingClearance, contentContainerStyle]}
      >
        {children}
      </ScrollView>
      {floating != null && <View pointerEvents="box-none" style={styles.floating}>{floating}</View>}
    </SafeAreaView>
  );
}

export function Title({ children }: PropsWithChildren) {
  return <Text accessibilityRole="header" style={styles.heading}>{children}</Text>;
}

export function Label({ children }: PropsWithChildren) {
  return <Text style={styles.label}>{children}</Text>;
}

export function Card({ children, tone = colors.surface }: PropsWithChildren<{ tone?: string }>) {
  return <View style={[styles.card, { backgroundColor: tone }]}>{children}</View>;
}

type ButtonVariant = "primary" | "secondary" | "ghost";
export function Button({
  title, onPress, secondary = false, variant = secondary ? "secondary" : "primary", disabled = false,
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  variant?: ButtonVariant;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button, styles[variant], pressed && styles.pressed, disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.buttonLabel, variant === "primary" && styles.primaryLabel,
        variant === "ghost" && styles.ghostLabel, disabled && styles.disabledLabel]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: {
    paddingHorizontal: 20, paddingTop: 16, paddingBottom: 28, gap: 16,
    width: "100%", maxWidth: 640, alignSelf: "center", flexGrow: 1,
  },
  floatingClearance: { paddingBottom: 88 },
  // 탭 화면은 하단 탭바 바로 위까지 내용이 붙어, 마지막 카드·버튼이 12px쯤 가린다.
  // 탭바 높이에 얹히지 않도록 아래 여백을 넉넉히 둔다.
  tabContent: { paddingBottom: 44 },
  floating: { position: "absolute", right: 20, bottom: 16 },
  heading: { color: colors.text, fontSize: 30, lineHeight: 39, fontWeight: "800", letterSpacing: -1 },
  label: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  card: {
    borderRadius: 20, padding: 20, gap: 12, borderWidth: 1, borderColor: colors.border,
    shadowColor: colors.text, shadowOpacity: 0.055, shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8, elevation: 2,
  },
  button: {
    minHeight: 52, paddingHorizontal: 16, paddingVertical: 10, justifyContent: "center",
    alignItems: "center", borderRadius: 16, borderWidth: 1, borderColor: "transparent",
  },
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: colors.surface, borderColor: colors.border },
  ghost: { backgroundColor: "transparent" },
  buttonLabel: { color: colors.text, fontSize: 16, lineHeight: 22, textAlign: "center", fontWeight: "700" },
  primaryLabel: { color: colors.onPrimary, fontWeight: "800" },
  ghostLabel: { color: colors.accentInk },
  pressed: { opacity: 0.78 },
  // 꺼진 버튼도 글자가 읽히도록 흐리게 덮지 않고, 배경과 글자색만 낮춘다.
  disabled: { opacity: 1, backgroundColor: colors.primaryTint, borderColor: colors.border },
  disabledLabel: { color: colors.muted },
});
export const row = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
}).wrap;
export function Missing() {
  return (
    <Page>
      <Title>할 일을 찾을 수 없어요</Title>
      <Button title="홈으로" onPress={() => router.replace("/home")} />
    </Page>
  );
}
