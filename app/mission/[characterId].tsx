import { useRef, useState } from "react";
import { Alert, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import { File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import { useIsFocused } from "@react-navigation/native";
import { useData, update, snapshot } from "../../src/services/store";
import { activeMission, completeMission, startMission } from "../../src/domain/missions";
import { stateOf } from "../../src/domain/state";
import { characterInfo } from "../../src/content/characters";
import { withJosa } from "../../src/content/josa";
import {
  farewellFor,
  missionOptions,
  returnLine,
} from "../../src/content/missions";
import { CharacterAvatar } from "../../src/features/CharacterAvatar";
import { HoldCheck } from "../../src/features/HoldCheck";
import {
  Button,
  Card,
  Label,
  Page,
  Title,
  colors,
  failure,
  goBack,
  row,
} from "../../src/features/ui";
import type { CharacterId, MissionProof } from "../../src/domain/types";

export default function Mission() {
  const data = useData(),
    { characterId } = useLocalSearchParams<{ characterId: CharacterId }>(),
    focused = useIsFocused();
  const [permission, request] = useCameraPermissions(),
    [camera, setCamera] = useState(false),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [returned, setReturned] = useState(false);
  const lens = useRef<CameraView>(null),
    lock = useRef(false);

  const state = stateOf(data, characterId);
  if (state.runawayAt === undefined && !returned)
    return (
      <Page>
        <Title>이미 돌아왔어요</Title>
        <Label>
          {withJosa(characterInfo(data, characterId).name, "이/가")} 지금 지켜보고 있어요.
        </Label>
        <Button title="홈으로" onPress={() => router.dismissTo("/home")} />
      </Page>
    );

  const info = characterInfo(data, characterId);
  const mission = activeMission(data, characterId);

  function choose(id: string) {
    if (!mission) {
      const title = missionOptions.find((m) => m.id === id)?.title;
      if (!title) return;
      void update((d) =>
        startMission(d, characterId, title, Date.now(), `mission:${characterId}:${Date.now()}`),
      ).catch(failure);
    }
  }

  async function finish(proof: MissionProof) {
    if (!mission) return;
    const before = snapshot().missions.find((m) => m.id === mission.id);
    if (before?.completedAt) return;
    await update((d) => completeMission(d, mission.id, proof, Date.now()));
    const saved = snapshot().missions.find((m) => m.id === mission.id);
    if (!saved?.completedAt) throw new Error("미션을 인증하지 못했어요");
    setReturned(true);
    setCamera(false);
  }

  async function submit(proof: MissionProof) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await finish(proof);
    } catch {
      failure();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function shoot() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    let photo: File | undefined;
    try {
      const picture = await lens.current?.takePictureAsync({ quality: 0.7 });
      if (!picture) throw new Error("촬영 오류");
      photo = new File(Paths.document, "mission-" + randomUUID() + ".jpg");
      new File(picture.uri).move(photo);
      const uri = photo.uri;
      photo = undefined; // 인증에 쓴 파일은 지우지 않는다.
      await finish({ kind: "photo", uri, at: Date.now() });
    } catch {
      if (photo?.exists) photo.delete();
      failure();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function openCamera() {
    if (permission?.granted || (await request()).granted) {
      setReady(false);
      setCamera(true);
    } else
      Alert.alert(
        "카메라 권한이 필요해요",
        "기기 설정에서 허용하거나 3초 양심 체크로 인증해 주세요.",
      );
  }

  return (
    <Page>
      <Label>복귀 미션</Label>
      <Title>{info.name}의 빈자리</Title>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 18,
              borderWidth: 2,
              borderStyle: "dashed",
              borderColor: colors.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: colors.muted, fontWeight: "700" }}>빈자리</Text>
          </View>
          <CharacterAvatar info={info} stage="calm" size={56} />
        </View>
        <Text style={{ color: colors.text, fontSize: 17, lineHeight: 26 }}>{farewellFor(info)}</Text>
        <Label>
          작은 미션 하나를 사진 또는 3초 양심 체크로 인증하면 돌아와요. 복귀
          미션은 주간 달성률에는 들어가지 않아요.
        </Label>
      </Card>

      {returned ? (
        <Card>
          <Text style={{ color: colors.success, fontSize: 22, fontWeight: "800" }}>
            {withJosa(info.name, "이/가")} 돌아왔어요
          </Text>
          <Label>{returnLine(info.tone, Date.now())}</Label>
          <Button title="홈으로" onPress={() => router.dismissTo("/home")} />
        </Card>
      ) : mission ? (
        <Card>
          <Label>오늘의 복귀 미션</Label>
          <Text style={{ color: colors.text, fontSize: 22, fontWeight: "800" }}>{mission.title}</Text>
          {camera && focused ? (
            <>
              <CameraView
                ref={lens}
                facing="back"
                style={{ height: 320 }}
                onCameraReady={() => setReady(true)}
                onMountError={() => {
                  setCamera(false);
                  failure();
                }}
              />
              <Button
                title="촬영하고 인증"
                disabled={busy || !ready}
                onPress={() => void shoot()}
              />
              <Button
                secondary
                title="다른 방식 선택"
                disabled={busy}
                onPress={() => setCamera(false)}
              />
            </>
          ) : (
            <>
              <Button
                title="카메라로 인증"
                disabled={busy}
                onPress={() => void openCamera().catch(failure)}
              />
              <HoldCheck
                disabled={busy}
                onComplete={() =>
                  void submit({ kind: "hold", at: Date.now() })
                }
              />
            </>
          )}
        </Card>
      ) : (
        <Card>
          <Label>미션 하나를 골라 주세요</Label>
          {missionOptions.map((option) => (
            <Button
              key={option.id}
              title={option.title}
              secondary
              onPress={() => choose(option.id)}
            />
          ))}
        </Card>
      )}

      <View style={row}>
        <Button variant="ghost" title="돌아가기" onPress={goBack} />
      </View>
    </Page>
  );
}
