import React, { useCallback, useEffect, useState } from "react";
import { Stack } from "expo-router";
import { Text, View } from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { hydrate } from "../src/services/store";
import { Banner, Button, Page, Label } from "../src/features/ui";
import { useLifecycle } from "../src/services/lifecycle";

function Routes() {
  const [notice, set] = useState<{ message: string } | null>(null);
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
  const [state, set] = useState("loading");
  const load = () => {
    set("loading");
    hydrate()
      .then(() => set("ready"))
      .catch(() => set("error"));
  };
  useEffect(load, []);
  return (
    <SafeAreaProvider>
      {state === "ready" ? (
        <Routes />
      ) : (
        <Page>
          <Label>
            {state === "error" ? "저장 데이터를 열 수 없어요." : "불러오는 중…"}
          </Label>
          {state === "error" && <Button title="다시 시도" onPress={load} />}
        </Page>
      )}
    </SafeAreaProvider>
  );
}
