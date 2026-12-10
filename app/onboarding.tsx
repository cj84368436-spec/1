import { useState } from "react";
import { Redirect, router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { characterInfo } from "../src/content/characters";
import { CharacterAvatar } from "../src/features/CharacterAvatar";
import { Button, Label, Page, Title, colors, failure } from "../src/features/ui";
import { leaveTrial } from "../src/domain/trial";
import { update, useData } from "../src/services/store";

const choices = ["mom", "professor", "boss"] as const;

export default function Onboarding() {
  const data = useData();
  const [character, setCharacter] = useState<(typeof choices)[number]>("mom");

  if (data.onboarded) return <Redirect href="/home" />;
  if (data.trial) return <Redirect href="/trial" />;

  return (
    <Page>
      <Label>제발좀해</Label>
      <Title>마감 전에 누가 전화해 줄까요?</Title>
      <Label>앱 안에서 캐릭터 전화를 받고 2분만 시작해 보세요. 첫 체험에는 알림 권한이나 사진이 필요 없어요.</Label>
      {choices.map((id) => {
        const info = characterInfo(data, id);
        const selected = id === character;
        return (
          <Pressable
            key={id}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={info.name}
            onPress={() => setCharacter(id)}
            style={[styles.choice, selected && styles.selected]}
          >
            <CharacterAvatar info={info} stage="calm" size={84} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{info.name}</Text>
              {id === "boss" && <Text style={styles.caption}>체험 가능 · 실제 배정은 팩 또는 Pro</Text>}
            </View>
            <Text style={styles.mark}>{selected ? "●" : "○"}</Text>
          </Pressable>
        );
      })}
      <Button
        title="지금 전화 받아보기"
        onPress={() => router.push({ pathname: "/call", params: { character } })}
      />
      <Button secondary title="체험 건너뛰기" onPress={() => void update(leaveTrial).catch(failure)} />
    </Page>
  );
}

const styles = StyleSheet.create({
  choice: {
    minHeight: 92, paddingHorizontal: 14, paddingVertical: 4, borderRadius: 20, backgroundColor: colors.surface,
    flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: colors.border,
  },
  selected: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
  name: { color: colors.text, fontSize: 19, fontWeight: "700" },
  caption: { color: colors.muted, fontSize: 14, marginTop: 2 },
  mark: { color: colors.primary, fontSize: 22 },
});
