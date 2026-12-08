import { useRef, useState } from "react";
import { Alert, Platform, Text, View } from "react-native";
import { useData } from "../../src/services/store";
import { ShareCard } from "../../src/features/sharing/card";
import { weeklyPresentation } from "../../src/features/sharing/presentation";
import {
  canCaptureCard,
  captureCard,
  saveImageToLibrary,
  shareImage,
  sharePreviewNote,
  shareSizes,
  SharePreviewUnsupported,
  ShareRatio,
} from "../../src/services/sharing";
import {
  Button,
  Page,
  goBack,
  colors,
  Title,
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
  const { card } = weeklyPresentation(data, now);
  const capturable = canCaptureCard();

  async function run(work: (uri: string) => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      const uri = await captureCard(cardRef, ratio);
      await work(uri);
    } catch (error) {
      // 내부 오류 문구(영어 개발자 메시지)는 사용자에게 그대로 보여 주지 않는다.
      Alert.alert(
        "공유할 수 없어요",
        error instanceof SharePreviewUnsupported
          ? sharePreviewNote
          : "카드 이미지를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <Title>공유 카드</Title>
        <View style={row}>
          {(Object.keys(shareSizes) as ShareRatio[]).map((key) => (
            <Button
              key={key}
              title={shareSizes[key].label}
              disabled={busy}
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
        {capturable ? (
          <>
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
          </>
        ) : (
          <View style={{ backgroundColor: colors.primaryTint, borderRadius: 14, padding: 14 }}>
            <Text accessibilityLiveRegion="polite" style={{ color: colors.text, fontSize: 15, lineHeight: 22, fontWeight: "600" }}>
              {Platform.OS === "web" ? sharePreviewNote : "이 기기에서는 카드 이미지 저장을 지원하지 않아요."}
            </Text>
          </View>
        )}
        {saved && <Text style={{ color: colors.success }}>카드를 만들었어요.</Text>}
        <Text style={{ color: colors.muted, fontSize: 14 }}>
          할 일 제목·변명 원문·인증 사진은 공유하지 않아요.
        </Text>
      <Button secondary title="돌아가기" onPress={goBack} />
    </Page>
  );
}
