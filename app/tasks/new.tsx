import { useRef, useState } from "react";
import { Alert, Platform, TextInput, View } from "react-native";
import Picker from "@react-native-community/datetimepicker";
import { router } from "expo-router";
import { randomUUID } from "expo-crypto";
import { categories, Category, Character, Task } from "../../src/domain/types";
import { characters } from "../../src/content/characters";
import {
  Button,
  Card,
  Label,
  Page,
  Title,
  failure,
  row,
} from "../../src/features/ui";
import { permission, remind, cancel } from "../../src/services/notifications";
import { update } from "../../src/services/store";
export default function NewTask() {
  const [title, setTitle] = useState(""),
    [category, setCategory] = useState<Category>(categories[0]),
    [character, setCharacter] = useState<Character>("mom");
  const [due, setDue] = useState(() => new Date(Date.now() + 3600000)),
    [mode, setMode] = useState<"date" | "time" | null>(null);
  const lock = useRef(false);
  const [saving, setSaving] = useState(false);
  async function save() {
    if (lock.current) return;
    if (!title.trim() || +due <= Date.now())
      return Alert.alert("제목과 미래의 마감 시각을 입력해 주세요.");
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
        if (allowed) task.notification = await remind(task);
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
        {(Object.keys(characters) as Character[]).map((id) => {
          const c = characters[id];
          return (
            <Button
              key={id}
              secondary={id !== character}
              disabled={!c.free}
              title={c.icon + " " + c.name + (c.free ? "" : " 🔒")}
              onPress={() => setCharacter(id)}
            />
          );
        })}
      </View>
      <Button title="등록하기" disabled={saving} onPress={save} />
      <Button
        secondary
        title="홈으로"
        onPress={() => router.replace("/home")}
      />
    </Page>
  );
}
