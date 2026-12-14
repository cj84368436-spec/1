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
      <View style={styles.top}>
        <Text style={styles.brand}>제발좀해</Text>
        <Button variant="ghost" title="체험 건너뛰기" onPress={() => void update(leaveTrial).catch(failure)} />
      </View>
      <Title>미룰 때마다{"\n"}누가 따라다닐까요?</Title>
      <Label>다른 앱 위에서도 잔소리해요. 먼저 전화로 만나 보세요.</Label>
      <View style={styles.scene}>
        <Text accessibilityLiveRegion="polite" style={styles.quote}>
          {character === "mom" ? "딱 2분만 해. 엄마가 시간 잴게." :
            character === "professor" ? "첫 줄부터 같이 써 볼까요?" : "2분 뒤에 진행 상황 볼게요."}
        </Text>
        <View style={styles.sun} />
        <View style={styles.shadow} />
        <View style={styles.actor} key={character}>
          <CharacterAvatar info={characterInfo(data, character)} stage="urgent" size={184} />
        </View>
      </View>
      <View style={styles.choices}>
        {choices.map(id => {
          const info = characterInfo(data, id);
          const selected = id === character;
          return <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: selected }}
            accessibilityLabel={info.name} onPress={() => setCharacter(id)}
            style={({ pressed }) => [styles.choice, selected && styles.selected, pressed && { transform: [{scale: 0.96}] }]}>
            <CharacterAvatar info={info} stage="calm" size={60} />
            <Text style={[styles.name, selected && { color: colors.primary }]}>{info.name}</Text>
          </Pressable>;
        })}
      </View>
      <Text style={styles.caption}>{character === "boss" ? "팀장님은 무료 체험 후 팩 또는 Pro로 만나요." : "알림 권한이나 사진 없이도 체험할 수 있어요."}</Text>
      <Button
        title="지금 전화 받아보기"
        onPress={() => router.push({ pathname: "/call", params: { character } })}
      />

    </Page>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  brand: { fontSize: 20, fontWeight: "900", color: colors.primary, letterSpacing: -1 },
  scene: { backgroundColor: "#DFD9FF", borderRadius: 32, alignItems: "center", overflow: "hidden", padding: 16, gap: 16 },
  quote: { color: colors.text, backgroundColor: colors.surface, fontSize: 16, fontWeight: "700", padding: 16, borderRadius: 20, zIndex: 1 },
  sun: { position: "absolute", bottom: -64, width: 272, height: 272, borderRadius: 136, backgroundColor: "#FFF0AF" },
  actor: { alignItems: "center", paddingBottom: 8 },
  shadow: { position: "absolute", bottom: 16, width: 112, height: 16, borderRadius: 56, backgroundColor: "#E3C87C" },
  choices: { flexDirection: "row", gap: 8 },
  choice: { flex: 1, paddingVertical: 8, borderRadius: 20, backgroundColor: colors.surface, alignItems: "center", gap: 8, borderWidth: 2, borderColor: "transparent" },
  selected: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
  name: { color: colors.text, fontSize: 15, fontWeight: "700" },
  caption: { color: colors.muted, fontSize: 14, textAlign: "center" },
});
