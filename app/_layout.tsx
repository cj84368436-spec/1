import React, { useCallback, useEffect, useState } from "react";
import { Stack } from "expo-router";
import { Alert, Text, View } from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { hydrate, reset } from "../src/services/store";
import { Banner, Button, Page, Label } from "../src/features/ui";
import { useLifecycle } from "../src/services/lifecycle";

const recovered: Record<string, string> = {
  reset: "저장 데이터가 손상되어 새로 시작했어요. 이전 기록은 기기에 백업해 뒀어요.",
  repaired: "저장 데이터 일부가 손상되어 그 항목만 정리했어요.",
};

function Routes({ notice: initial }: { notice?: string }) {
  const [notice, set] = useState<{ message: string } | null>(
    initial ? { message: initial } : null,
  );
  const banner = useCallback((message: string) => set({ message }), []);
  useLifecycle(banner);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => set(null), 3600);
      return () => clearTimeout(t);
    }
  }, [notice]);
  return (
    <Banner.Provider value={banner}>
      <View style={{ flex: 1 }}>
        <Stack
          screenOptions={({ route }) => ({
            headerShown: false,
            presentation:
              route.name === "call/[taskId]" ? "fullScreenModal" : "card",
          })}
        />
        {notice && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 16,
              right: 16,
              top: insets.top + 8,
              backgroundColor: "#662D29",
              padding: 16,
              borderRadius: 14,
            }}
          >
            <Text
              accessibilityLiveRegion="polite"
              style={{ color: "white", fontWeight: "700" }}
            >
              {notice.message}
            </Text>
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
      {state === "ready" ? (
        <Routes notice={notice} />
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
    </SafeAreaProvider>
  );
}
