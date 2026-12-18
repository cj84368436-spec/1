import { ownsCharacter, hasPro } from "../../src/domain/entitlements";
import { measure } from "../../src/qaMetrics";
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
  const { character, scene: initial } = useLocalSearchParams<{ character?: string; scene?: string }>();
  const pack = characterPacks.find(p => p.character === character);
  const focused = useIsFocused();
  const data = useData();
  const [play, setPlay] = useState(0);
  const reward = initial === "praise";
  const [error, setError] = useState(false);
  const [scene,setScene] = useState<"urgent"|"frenzy"|"praise">(reward ? "praise" : "urgent");
  const sample = pack && line(pack.character, scene, 0);
  useEffect(()=>{ if (pack) measure("preview"); },[pack]);
  useEffect(() => {
    if (!focused || !sample || (reward && !play)) return;
    let live = true;
    const stop = () => { void Speech.stop().catch(() => {}); };
    const sub = AppState.addEventListener("change", state => {
      if (state !== "active") stop();
    });
    setError(false);
    try {
      Speech.speak(sample, { language: "ko-KR",
        pitch: pack?.character==="boss"?0.88:pack?.character==="roommate"?1.18:1,
        rate: pack?.character==="coach"?1.17:pack?.character==="ex"?1.06:1, onError: () => { if (live) setError(true); } });
    } catch {
      setError(true);
    }
    return () => { live = false; sub.remove(); stop(); };
  }, [sample, focused, play, reward]);

  if (!pack) return <Redirect href="/store" />;
  const info = characterInfo(data, pack.character);
  const owned = ownsCharacter(data.entitlements, pack.character, Date.now());
  return <Page>
    <Label>{reward ? "완료 기념 · 캐릭터 미리보기" : "캐릭터 대사 샘플"}</Label>
    <Title>{info.name}</Title>
    <Card>
      <View style={{ alignItems: "center", paddingVertical: 12 }}>
        <CharacterAvatar info={info} stage={scene==="praise"?"calm":scene} size={132} />
      </View>
      <Text style={{ color: colors.text, fontSize: 23, lineHeight: 33, fontWeight: "700", textAlign: "center" }}>{sample}</Text>
      {error && <Label>{Platform.OS === "web"
        ? "이 브라우저에서는 샘플 음성을 재생할 수 없어요. 앱에서 들어 보세요."
        : "음성을 재생하지 못했어요. 기기의 한국어 음성 설정을 확인해 주세요."}</Label>}
      <View style={{flexDirection:"row",gap:8}}>
        {(["urgent","frenzy","praise"] as const).map((kind,i)=><View key={kind} style={{flex:1}}>
          <Button secondary={kind!==scene} title={["재촉","마감","칭찬"][i]} onPress={()=>setScene(kind)}/>
        </View>)}
      </View>
      <Button secondary title={reward && !play ? "목소리 듣기" : "샘플 다시 듣기"} onPress={() => setPlay(n => n + 1)} />
    </Card>
    <Label>단건 팩은 이 캐릭터 한 명을 계속 쓸 수 있어요. Pro는 구독 중 네 명 모두와 내 캐릭터 만들기를 지원해요.</Label>
    {!owned && <Button title={pack.title + " 보기"} onPress={() => router.push({
      pathname: "/store", params: { pack: pack.character },
    })} />}
    {!hasPro(data.entitlements, Date.now()) && <Button secondary title="네 명 모두 쓰는 Pro 비교하기"
      onPress={() => router.push("/store")} />}
    <Button variant="ghost" title="돌아가기" onPress={goBack} />
  </Page>;
}
