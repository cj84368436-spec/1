import React, {
  createContext,
  PropsWithChildren,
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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useData } from "../services/store";
export const ink = "#20312F",
  paper = "#F7F5ED",
  accent = "#135746";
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
  children,
  tone = paper,
}: PropsWithChildren<{ tone?: string }>) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tone }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 24, gap: 16, flexGrow: 1 }}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
export function Title({ children }: PropsWithChildren) {
  return (
    <Text
      accessibilityRole="header"
      style={{
        color: ink,
        fontSize: 34,
        fontWeight: "800",
        letterSpacing: -1.5,
      }}
    >
      {children}
    </Text>
  );
}
export function Label({ children }: PropsWithChildren) {
  return (
    <Text style={{ fontSize: 16, color: ink, lineHeight: 24 }}>{children}</Text>
  );
}
export function Card({
  children,
  tone = "white",
}: PropsWithChildren<{ tone?: string }>) {
  return (
    <View
      style={{ backgroundColor: tone, padding: 20, borderRadius: 20, gap: 12 }}
    >
      {children}
    </View>
  );
}
export function Button({
  title,
  onPress,
  secondary = false,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 46,
        justifyContent: "center",
        alignItems: "center",
        paddingHorizontal: 16,
        borderRadius: 14,
        backgroundColor: secondary ? "#E4EAE4" : accent,
        opacity: disabled ? 0.45 : pressed ? 0.72 : 1,
      })}
    >
      <Text
        style={{
          color: secondary ? ink : "white",
          fontWeight: "700",
          fontSize: 16,
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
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
