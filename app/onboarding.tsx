import { useState } from "react";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { characterInfo } from "../src/content/characters";
import { CharacterAvatar } from "../src/features/CharacterAvatar";
import { Button, Label, Page, Title, accent, ink } from "../src/features/ui";
import { useData } from "../src/services/store";

const choices = ["mom", "professor", "boss"] as const;

export default function Onboarding() {
  const data = useData();
  const [character, setCharacter] = useState<(typeof choices)[number]>("mom");

  return (
    <Page>
      <Label>제발좀해</Label>
      <Title>마감 전에 누가 전화해 줄까요?</Title>
      <Label>캐릭터를 고르고 마감 10분 전 전화를 미리 받아 보세요.</Label>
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
            <CharacterAvatar info={info} stage="calm" size={44} />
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
    </Page>
  );
}

const styles = StyleSheet.create({
  choice: {
    minHeight: 70, padding: 14, borderRadius: 14, backgroundColor: "white",
    flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 2, borderColor: "transparent",
  },
  selected: { borderColor: accent },
  name: { color: ink, fontSize: 19, fontWeight: "700" },
  caption: { color: ink, fontSize: 14, marginTop: 2 },
  mark: { color: accent, fontSize: 22 },
});
