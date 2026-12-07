import { useRef, useState } from "react";
import { Alert, Image, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import { File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import { useIsFocused } from "@react-navigation/native";
import { useData, update } from "../../src/services/store";
import {
  canCreateCustom,
  hasPro,
  maxCustomCharacters,
} from "../../src/domain/entitlements";
import {
  assignedOpenTasks,
  createCustom,
  removeCustom,
  validateCustomName,
} from "../../src/domain/custom";
import { customTones } from "../../src/content/store";
import { characterInfo } from "../../src/content/characters";
import { CharacterAvatar } from "../../src/features/CharacterAvatar";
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
  useClock,
} from "../../src/features/ui";
import type { CharacterId, PresetCharacter } from "../../src/domain/types";

export default function CustomCharacters() {
  const data = useData(),
    now = useClock(),
    focused = useIsFocused();
  const [permission, request] = useCameraPermissions(),
    [camera, setCamera] = useState(false),
    [ready, setReady] = useState(false),
    [name, setName] = useState(""),
    [tone, setTone] = useState<PresetCharacter>("mom"),
    [photo, setPhoto] = useState<string | undefined>(),
    [busy, setBusy] = useState(false);
  const lens = useRef<CameraView>(null);

  const pro = hasPro(data.entitlements, now);
  const allowed = canCreateCustom(data.entitlements, data.customCharacters.length, now);

  async function openCamera() {
    if (permission?.granted || (await request()).granted) {
      setReady(false);
      setCamera(true);
    } else
      Alert.alert(
        "카메라 권한이 필요해요",
        "기기 설정에서 허용하거나 사진 없이 만들 수 있어요.",
      );
  }

  async function shoot() {
    if (busy) return;
    setBusy(true);
    let saved: File | undefined;
    try {
      const picture = await lens.current?.takePictureAsync({ quality: 0.7 });
      if (!picture) throw new Error("촬영 오류");
      saved = new File(Paths.document, "custom-" + randomUUID() + ".jpg");
      new File(picture.uri).move(saved);
      setPhoto(saved.uri);
      setCamera(false);
    } catch {
      if (saved?.exists) saved.delete();
      failure();
    } finally {
      setBusy(false);
    }
  }

  function save() {
    const error = validateCustomName(name);
    if (error) return Alert.alert("이름을 확인해 주세요", error);
    const id = ("custom:" + randomUUID()) as CharacterId;
    void update((d) => createCustom(d, { name, tone, photoUri: photo }, Date.now(), id))
      .then(() => {
        setName("");
        setPhoto(undefined);
        setTone("mom");
        Alert.alert("만들었어요", "할 일을 등록할 때 담당 캐릭터로 고를 수 있어요.");
      })
      .catch(failure);
  }

  const drop = (id: CharacterId) => {
    const assigned = assignedOpenTasks(data, id);
    if (assigned > 0)
      return Alert.alert(
        "아직 맡은 일이 있어요",
        "미완료 할 일의 담당을 먼저 바꾼 뒤 지울 수 있어요.",
      );
    Alert.alert("이 캐릭터를 지울까요?", "지워도 과거 기록은 남아요.", [
      { text: "취소", style: "cancel" },
      {
        text: "지우기",
        style: "destructive",
        onPress: () => void update((d) => removeCustom(d, id)).catch(failure),
      },
    ]);
  };

  return (
    <Page>
      <Title>나만의 캐릭터</Title>
      {!pro ? (
        <Card>
          <Label>
            나만의 캐릭터 만들기·편집은 Pro에 들어 있어요. 사진과 이름, 말투를
            고르면 그 목소리로 잔소리해요.
          </Label>
          <Button title="스토어 보기" onPress={() => router.push("/store")} />
        </Card>
      ) : (
        <Card>
          <Label>사진 · 이름 · 말투를 고르면 끝나요.</Label>
          <View style={{ alignItems: "center" }}>
            {photo ? (
              <Image
                source={{ uri: photo }}
                accessibilityLabel="고른 캐릭터 사진"
                style={{ width: 120, height: 120, borderRadius: 36 }}
              />
            ) : camera && focused ? (
              <CameraView
                ref={lens}
                facing="back"
                style={{ width: "100%", height: 280 }}
                onCameraReady={() => setReady(true)}
                onMountError={() => {
                  setCamera(false);
                  failure();
                }}
              />
            ) : (
              <View
                style={{
                  width: 120,
                  height: 120,
                  borderRadius: 36,
                  backgroundColor: colors.background,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ fontSize: 40 }}>🙂</Text>
              </View>
            )}
          </View>
          {camera && focused ? (
            <>
              <Button
                title="이 사진 쓰기"
                disabled={busy || !ready}
                onPress={() => void shoot()}
              />
              <Button secondary title="취소" onPress={() => setCamera(false)} />
            </>
          ) : (
            <Button
              secondary
              title={photo ? "사진 다시 찍기" : "사진 찍기 (선택)"}
              onPress={() => void openCamera().catch(failure)}
            />
          )}
          <TextInput
            accessibilityLabel="캐릭터 이름"
            placeholder="예: 옆집 아저씨"
            placeholderTextColor={colors.muted}
            maxLength={12}
            value={name}
            onChangeText={setName}
            style={{
              color: colors.text,
              backgroundColor: colors.background,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: 14,
              padding: 16,
              fontSize: 17,
            }}
          />
          <Label>말투</Label>
          <View style={row}>
            {customTones.map((option) => (
              <Button
                key={option.id}
                title={option.label}
                secondary={tone !== option.id}
                onPress={() => setTone(option.id)}
              />
            ))}
          </View>
          <Label>예: {customTones.find((t) => t.id === tone)?.sample}</Label>
          <Button
            title={allowed ? "만들기" : `최대 ${maxCustomCharacters}명까지`}
            disabled={!allowed || busy}
            onPress={save}
          />
        </Card>
      )}

      <Card>
        <Label>만든 캐릭터 {data.customCharacters.length}명</Label>
        {data.customCharacters.length === 0 && (
          <Label>아직 만든 캐릭터가 없어요.</Label>
        )}
        {data.customCharacters.map((custom) => {
          const info = characterInfo(data, custom.id);
          return (
            <View
              key={custom.id}
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <CharacterAvatar info={info} stage="calm" size={48} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 17, fontWeight: "700" }}>{info.name}</Text>
                <Label>
                  {customTones.find((t) => t.id === custom.tone)?.label ?? "말투"}
                </Label>
              </View>
              <Button variant="ghost" title="지우기" onPress={() => drop(custom.id)} />
            </View>
          );
        })}
      </Card>
      <Button variant="ghost" title="돌아가기" onPress={goBack} />
    </Page>
  );
}
