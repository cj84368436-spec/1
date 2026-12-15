import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Redirect, router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { characterInfo } from "../src/content/characters";
import { CharacterAvatar } from "../src/features/CharacterAvatar";
import { Button, Label, Page, Title, colors, failure } from "../src/features/ui";
import { leaveTrial } from "../src/domain/trial";
import { update, useData } from "../src/services/store";

const prompts = {
  mom: "밥 먹었어? 이제 딱 2분만 하자.",
  professor: "진행 상황, 같이 확인해 볼까요?",
  boss: "마감 전에 잠깐 통화 가능하죠?",
};
const choices = ["mom", "professor", "boss"] as const;

export default function Onboarding() {
  const data = useData();
  const [character, setCharacter] = useState<(typeof choices)[number]>("mom");

  if (data.onboarded) return <Redirect href="/home" />;
  if (data.trial) return <Redirect href="/trial" />;

  return (
    <Page>
      <View style={styles.brand}>
        <Ionicons name="call" size={19} color={colors.primary} />
        <Text style={styles.wordmark}>제발좀해</Text>
      </View>
      <View style={{ gap: 10 }}>
        <Title>{"마감 10분 전,\n누가 전화해 줄까요?"}</Title>
        <Label>앱 안에서 응원 전화를 받고 2분만 시작해 보세요. 알림 권한이나 사진 없이 체험할 수 있어요.</Label>
      </View>
      {choices.map((id) => {
        const info = characterInfo(data, id);
        const selected = id === character;
        return (
          <Pressable
            key={id}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={info.name}
            accessibilityHint={prompts[id] + (id === "boss" ? " 실제 배정은 팩 또는 Pro가 필요해요." : "")}
            onPress={() => setCharacter(id)}
            style={({ pressed }) => [styles.choice, selected && styles.selected, pressed && { opacity: 0.8 }]}
          >
            <CharacterAvatar info={info} stage="calm" size={72} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{info.name}</Text>
              <Text style={styles.caption}>{prompts[id]}</Text>
              {id === "boss" && <Text style={styles.lock}>실제 배정은 팩 또는 Pro 필요</Text>}
            </View>
            <Ionicons name={selected ? "checkmark-circle" : "ellipse-outline"} size={24} color={selected ? colors.primary : colors.muted} />
          </Pressable>
        );
      })}
      <Button
        title="지금 전화 받아보기"
        onPress={() => router.push({ pathname: "/call", params: { character } })}
      />
      <Button variant="ghost" title="체험 건너뛰기" onPress={() => void update(leaveTrial).catch(failure)} />
    </Page>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: "row", gap: 7, alignItems: "center", marginTop: 8 },
  wordmark: { color: colors.primary, fontSize: 18, fontWeight: "900" },
  choice: {
    minHeight: 92, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 20, backgroundColor: colors.surface,
    flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 2, borderColor: colors.border,
  },
  selected: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
  name: { color: colors.text, fontSize: 19, fontWeight: "700" },
  caption: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 4 },
  lock: { color: colors.accentInk, fontWeight: "600", fontSize: 12, marginTop: 5 },
});
