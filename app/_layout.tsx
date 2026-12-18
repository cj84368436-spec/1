import { measure } from "../src/qaMetrics";
import { CompanionLayer } from "../src/features/CompanionLayer";
import "../src/services/webFont";
import "../src/services/alertWeb";
import React, { useCallback, useEffect, useState } from "react";
import { DefaultTheme, ThemeProvider } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { colors } from "../src/features/theme";
import { Stack } from "expo-router";
import { Alert, AppState, Pressable, Text, View } from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { cacheEntitlements } from "../src/domain/entitlements";
import { watchCustomerInfo } from "../src/services/purchases";
import { hydrate, reset, update } from "../src/services/store";
import { Banner, Button, Page, Label, NoticeAction } from "../src/features/ui";
import { useLifecycle } from "../src/services/lifecycle";
import { setupCategories } from "../src/services/notifications";

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors, primary: colors.primary, background: colors.background,
    card: colors.surface, text: colors.text, border: colors.border, notification: colors.danger,
  },
};

const recovered: Record<string, string> = {
  reset: "저장 데이터가 손상되어 새로 시작했어요. 이전 기록은 기기에 백업해 뒀어요.",
  repaired: "저장 데이터 일부가 손상되어 그 항목만 정리했어요.",
  migrated: "이전 버전의 할 일과 집중 기록을 새 형식으로 옮겼어요.",
};

function Routes({ notice: initial }: { notice?: { message: string } }) {
  const [notice, set] = useState<{
    message: string;
    action?: NoticeAction;
  } | null>(initial ? { message: initial.message } : null);
  const banner = useCallback(
    (message: string, action?: NoticeAction) => set({ message, action }),
    [],
  );
  useLifecycle(banner);
  useEffect(()=>{
    measure("open");
    const sub = AppState.addEventListener("change", state=>{if(state==="active") measure("open");});
    return ()=>sub.remove();
  },[]);
  useEffect(() => watchCustomerInfo(info => {
    void update(data => cacheEntitlements(data, info, Date.now())).catch(() => {});
  }), []);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => set(null), 4200);
      return () => clearTimeout(t);
    }
  }, [notice]);
  return (
    <Banner.Provider value={banner}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Stack
          screenOptions={({ route }) => ({
            headerShown: false,
            presentation:
              route.name === "call/index" ||
              route.name === "call/[taskId]" ||
              route.name === "excuse/[taskId]" ||
              route.name === "loan/[taskId]"
                ? "fullScreenModal"
                : "card",
          })}
        />
        <CompanionLayer />
        {notice && (
          <View
            style={{
              position: "absolute",
              left: 16,
              right: 16,
              top: insets.top + 8,
              backgroundColor: colors.text,
              borderLeftWidth: 4, borderLeftColor: colors.danger,
              padding: 16,
              borderRadius: 14,
              gap: 10,
            }}
          >
            <Text
              accessibilityLiveRegion="polite"
              style={{ color: "white", fontWeight: "700" }}
            >
              {notice.message}
            </Text>
            {notice.action && (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const run = notice.action?.run;
                  set(null);
                  run?.();
                }}
                style={{
                  alignSelf: "flex-start",
                  backgroundColor: colors.surface,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 10,
                }}
              >
                <Text style={{ color: colors.text, fontWeight: "800" }}>
                  {notice.action.label}
                </Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
    </Banner.Provider>
  );
}
export default function Layout() {
  const [state, set] = useState<"loading" | "ready" | "error">("loading");
  const [notice, setNotice] = useState<string | undefined>();
  const load = () => {
    set("loading");
    setNotice(undefined);
    hydrate()
      .then((recovery) => {
        setNotice(recovered[recovery]);
        set("ready");
      })
      .catch(() => set("error"));
  };
  useEffect(load, []);
  // 앱을 열 때마다 마감 알림의 [열기 / 미루기] 버튼을 준비해 둔다.
  useEffect(() => {
    void setupCategories();
  }, []);
  const clear = () =>
    Alert.alert(
      "저장 데이터를 초기화할까요?",
      "할 일과 완료 기록이 모두 사라져요. 이전 데이터는 기기에 백업해 둡니다.",
      [
        { text: "취소", style: "cancel" },
        {
          text: "초기화",
          style: "destructive",
          onPress: () => {
            set("loading");
            reset()
              .then(() => {
                setNotice(undefined);
                set("ready");
              })
              .catch(() => set("error"));
          },
        },
      ],
    );
  return (
    <SafeAreaProvider>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style="dark" />
        {state === "ready" ? (
          <Routes notice={notice ? { message: notice } : undefined} />
        ) : (
          <Page>
            <Label>
              {state === "error" ? "저장 데이터를 열 수 없어요." : "불러오는 중…"}
            </Label>
            {state === "error" && (
              <>
                <Label>
                  다시 시도해도 열리지 않으면 데이터를 초기화해 주세요. 할 일과
                  기록은 새로 시작하게 됩니다.
                </Label>
                <Button title="다시 시도" onPress={load} />
                <Button secondary title="데이터 초기화" onPress={clear} />
              </>
            )}
          </Page>
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
