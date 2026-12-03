import { useRef, useState } from "react";
import { Alert, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { characterInfo } from "../../src/content/characters";
import { useData } from "../../src/services/store";
import { weeklyMetrics } from "../../src/domain/report";
import { ShareCard, shareCardData } from "../../src/features/sharing/card";
import {
  captureCard,
  saveImageToLibrary,
  shareImage,
  shareSizes,
  ShareRatio,
} from "../../src/services/sharing";
import {
  Button,
  Page,
  goBack,
  row,
  useClock,
} from "../../src/features/ui";

export default function Share() {
  const data = useData(),
    now = useClock(),
    [ratio, setRatio] = useState<ShareRatio>("story"),
    [busy, setBusy] = useState(false),
    [saved, setSaved] = useState(false);
  const cardRef = useRef<View>(null);
  const metrics = weeklyMetrics(data, now);
  const voice = characterInfo(data, metrics.character?.id ?? "mom").tone;
  const card = shareCardData(metrics, now, voice);

  async function run(work: (uri: string) => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      const uri = await captureCard(cardRef, ratio);
      await work(uri);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "이미지를 만들지 못했어요.";
      Alert.alert("공유할 수 없어요", message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page tone="#152421">
      <StatusBar style="light" />
      <Text accessibilityRole="header" style={{ color: "#F7F5ED", fontSize: 32, fontWeight: "800" }}>
        공유 카드
      </Text>
        <View style={row}>
          {(Object.keys(shareSizes) as ShareRatio[]).map((key) => (
            <Button
              key={key}
              title={shareSizes[key].label}
              secondary={ratio !== key}
              onPress={() => {
                setRatio(key);
                setSaved(false);
              }}
            />
          ))}
        </View>
        <View style={{ alignItems: "center", paddingVertical: 8 }}>
          <ShareCard data={card} ratio={ratio} cardRef={cardRef} />
        </View>
        <Button
          title={busy ? "만드는 중…" : "공유하기"}
          disabled={busy}
          onPress={() =>
            void run(async (uri) => {
              await shareImage(uri);
              setSaved(true);
            })
          }
        />
        <Button
          secondary
          title="사진에 저장"
          disabled={busy}
          onPress={() =>
            void run(async (uri) => {
              await saveImageToLibrary(uri);
              setSaved(true);
            })
          }
        />
        {saved && <Text style={{ color: "white" }}>카드를 만들었어요.</Text>}
        <Text style={{ color: "#C8D9D0", fontSize: 14 }}>
          할 일 제목·변명 원문·인증 사진은 공유하지 않아요.
        </Text>
      <Button secondary title="돌아가기" onPress={goBack} />
    </Page>
  );
}
