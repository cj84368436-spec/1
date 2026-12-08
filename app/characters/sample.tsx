import { useEffect, useState } from "react";
import { AppState, Platform, Text, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import * as Speech from "expo-speech";
import { characterInfo } from "../../src/content/characters";
import { line } from "../../src/content/select";
import { characterPacks } from "../../src/content/store";
import { CharacterAvatar } from "../../src/features/CharacterAvatar";
import { Button, Card, Label, Page, Title, colors, goBack } from "../../src/features/ui";
import { useData } from "../../src/services/store";

export default function CharacterSample() {
  const { character } = useLocalSearchParams<{ character?: string }>();
  const pack = characterPacks.find(p => p.character === character);
  const focused = useIsFocused();
  const data = useData();
  const [play, setPlay] = useState(0);
  const [error, setError] = useState(false);
  const sample = pack && line(pack.character, "urgent", 0);
  useEffect(() => {
    if (!focused || !sample) return;
    let live = true;
    const stop = () => { void Speech.stop().catch(() => {}); };
    const sub = AppState.addEventListener("change", state => {
      if (state !== "active") stop();
    });
    setError(false);
    try {
      Speech.speak(sample, { language: "ko-KR", onError: () => { if (live) setError(true); } });
    } catch {
      setError(true);
    }
    return () => { live = false; sub.remove(); stop(); };
  }, [sample, focused, play]);

  if (!pack) return <Redirect href="/store" />;
  const info = characterInfo(data, pack.character);
  return <Page>
    <Label>캐릭터 대사 샘플</Label>
    <Title>{info.name}</Title>
    <Card>
      <View style={{ alignItems: "center", paddingVertical: 12 }}>
        <CharacterAvatar info={info} stage="urgent" size={132} />
      </View>
      <Text style={{ color: colors.text, fontSize: 23, lineHeight: 33, fontWeight: "700", textAlign: "center" }}>{sample}</Text>
      {error && <Label>{Platform.OS === "web"
        ? "이 브라우저에서는 샘플 음성을 재생할 수 없어요. 앱에서 들어 보세요."
        : "음성을 재생하지 못했어요. 기기의 한국어 음성 설정을 확인해 주세요."}</Label>}
      <Button secondary title="샘플 다시 듣기" onPress={() => setPlay(n => n + 1)} />
    </Card>
    <Button title={pack.title + " 보기"} onPress={() => router.push({
      pathname: "/store", params: { pack: pack.character },
    })} />
    <Button variant="ghost" title="돌아가기" onPress={goBack} />
  </Page>;
}
