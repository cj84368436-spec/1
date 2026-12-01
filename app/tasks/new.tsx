import { useRef, useState } from "react";
import { Alert, Platform, Text, TextInput, View } from "react-native";
import Picker from "@react-native-community/datetimepicker";
import { router } from "expo-router";
import { randomUUID } from "expo-crypto";
import {
  categories,
  Category,
  CharacterId,
  presetCharacters,
  Task,
} from "../../src/domain/types";
import { characterInfo } from "../../src/content/characters";
import { line } from "../../src/content/select";
import { ownsCharacter } from "../../src/domain/entitlements";
import {
  Button,
  Card,
  Label,
  Page,
  Title,
  failure,
  row,
  useClock,
} from "../../src/features/ui";
import { permission, remind, cancel } from "../../src/services/notifications";
import { useData, update } from "../../src/services/store";
import { CharacterAvatar } from "../../src/features/CharacterAvatar";
export default function NewTask() {
  const data = useData(),
    now = useClock(),
    [title, setTitle] = useState(""),
    [category, setCategory] = useState<Category>(categories[0]),
    [character, setCharacter] = useState<CharacterId>("mom");
  const [due, setDue] = useState(() => new Date(Date.now() + 3600000)),
    [mode, setMode] = useState<"date" | "time" | null>(null);
  const lock = useRef(false);
  const [saving, setSaving] = useState(false);
  const options: CharacterId[] = [
    ...presetCharacters,
    ...data.customCharacters.map((c) => c.id),
  ];

  async function save() {
    if (lock.current) return;
    if (!title.trim() || +due <= Date.now())
      return Alert.alert("제목과 미래의 마감 시각을 입력해 주세요.");
    if (!ownsCharacter(data.entitlements, character, now))
      return Alert.alert("아직 열리지 않은 캐릭터예요", "스토어에서 팩이나 Pro를 확인해 주세요.");
    lock.current = true;
    setSaving(true);
    const task: Task = {
      id: randomUUID(),
      title: title.trim(),
      category,
      character,
      due: +due,
      createdAt: Date.now(),
    };
    try {
      let allowed = false;
      try {
        allowed = await permission();
        if (allowed) task.notification = await remind(data, task);
      } catch {
        allowed = false;
      }
      await update((d) => ({ ...d, tasks: [...d.tasks, task] }));
      router.replace("/home");
      if (!allowed)
        Alert.alert(
          "기기 알림이 꺼져 있어요",
          "홈에서는 마감 전화를 받을 수 있어요. 기기 설정에서 알림 권한을 확인해 주세요.",
        );
    } catch {
      await cancel(task.notification).catch(() => {});
      failure();
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  return (
    <Page>
      <Title>할 일 등록</Title>
      <Label>무엇을 끝낼까요?</Label>
      <TextInput
        accessibilityLabel="할 일 제목"
        placeholder="예: 논문 서론 한 문단 쓰기"
        maxLength={100}
        value={title}
        onChangeText={setTitle}
        style={{
          backgroundColor: "white",
          borderRadius: 14,
          padding: 16,
          fontSize: 17,
        }}
      />
      <Label>카테고리</Label>
      <View style={row}>
        {categories.map((c) => (
          <Button
            key={c}
            secondary={c !== category}
            title={c}
            onPress={() => setCategory(c)}
          />
        ))}
      </View>
      <Card>
        <Label>마감 시각</Label>
        <View style={row}>
          <Button
            secondary
            title={due.toLocaleDateString("ko-KR")}
            onPress={() => setMode("date")}
          />
          <Button
            secondary
            title={due.toLocaleTimeString("ko-KR", {
              hour: "2-digit",
              minute: "2-digit",
            })}
            onPress={() => setMode("time")}
          />
        </View>
        {mode && (
          <Picker
            value={due}
            mode={mode}
            display={Platform.OS === "ios" ? "spinner" : "default"}
            onChange={(e, date) => {
              if (Platform.OS !== "ios") setMode(null);
              if (e.type === "set" && date) {
                const next = new Date(due);
                if (mode === "date")
                  next.setFullYear(
                    date.getFullYear(),
                    date.getMonth(),
                    date.getDate(),
                  );
                else next.setHours(date.getHours(), date.getMinutes());
                next.setSeconds(0, 0);
                setDue(next);
              }
            }}
          />
        )}
        {mode && Platform.OS === "ios" && (
          <Button title="선택 완료" onPress={() => setMode(null)} />
        )}
      </Card>
      <Label>담당 캐릭터</Label>
      <View style={row}>
        {options.map((id) => {
          const info = characterInfo(data, id);
          const owned = ownsCharacter(data.entitlements, id, now);
          return (
            <View
              key={id}
              style={{ alignItems: "center", gap: 4, minWidth: 96 }}
            >
              <CharacterAvatar info={info} stage="calm" size={44} />
              <Button
                title={info.name + (owned ? "" : " 🔒")}
                secondary={id !== character}
                onPress={() => {
                  if (!owned) {
                    Alert.alert(
                      info.name + "은 아직 잠겨 있어요",
                      `"${line(info.tone, "urgent", 0)}"\n\nPro 구독 또는 단건 팩으로 열 수 있어요. 가격은 스토어에서 확인해 주세요.`,
                      [
                        { text: "닫기", style: "cancel" },
                        {
                          text: "스토어",
                          onPress: () => router.push("/store"),
                        },
                      ],
                    );
                    return;
                  }
                  setCharacter(id);
                }}
              />
            </View>
          );
        })}
      </View>
      <Button secondary title="나만의 캐릭터 만들기" onPress={() => router.push("/characters/custom")} />
      <Button title="등록하기" disabled={saving} onPress={save} />
      <Button secondary title="홈으로" onPress={() => router.replace("/home")} />
    </Page>
  );
}
