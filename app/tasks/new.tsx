import { useRef, useState } from "react";
import { Alert, Linking, Platform, TextInput, View } from "react-native";
import Picker from "@react-native-community/datetimepicker";
import { router, useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import {
  categories, Category, CharacterId, isPresetCharacter, presetCharacters, Repeat,
} from "../../src/domain/types";
import { characterInfo } from "../../src/content/characters";
import { ownsCharacter } from "../../src/domain/entitlements";
import { Button, Card, Label, Missing, Page, Title, failure, row, useClock } from "../../src/features/ui";
import { permission } from "../../src/services/notifications";
import { syncCallSchedule } from "../../src/services/callSchedule";
import { useData, update } from "../../src/services/store";
import { CharacterAvatar } from "../../src/features/CharacterAvatar";

const repeatChoices = [
  { value: "none", label: "없음" },
  { value: "daily", label: "매일" },
  { value: "weekly", label: "매주" },
] as const;

function localHour(now: number, daysAhead: number, hour: number) {
  const date = new Date(now);
  date.setDate(date.getDate() + daysAhead);
  date.setHours(hour, 0, 0, 0);
  return date;
}

function askForCalls() {
  return new Promise<boolean>((resolve) =>
    Alert.alert("마감 10분 전에 기기 알림을 받을까요?", "잠금화면의 마감 알림을 누르면 앱에서 캐릭터 전화가 열려요. 기기 알림을 꺼도 홈에서 직접 전화를 걸 수 있어요.", [
      { text: "기기 알림 없이 저장", onPress: () => resolve(false) },
      { text: "기기 알림 받기", onPress: () => resolve(true) },
    ], { cancelable: false }),
  );
}

export default function NewTask() {
  const params = useLocalSearchParams<{
    taskId?: string; first?: string; character?: string; repeat?: string;
  }>();
  const data = useData();
  const now = useClock();
  const task = data.tasks.find((t) => t.id === params.taskId);
  const first = !params.taskId && params.first === "1";
  const guide = params.character && isPresetCharacter(params.character) ? params.character : "mom";
  const [title, setTitle] = useState(task?.title ?? "");
  const [category, setCategory] = useState<Category>(task?.category ?? categories[0]);
  const [character, setCharacter] = useState<CharacterId>(
    task?.character ?? (ownsCharacter(data.entitlements, guide, now) ? guide : "mom"),
  );
  const [repeat, setRepeat] = useState<Repeat>(
    task?.repeat ?? (params.repeat === "daily" || params.repeat === "weekly" ? params.repeat : "none"),
  );
  const [due, setDue] = useState(() => task ? new Date(task.due)
    : first ? localHour(now, 1, 9) : new Date(now + 3600000));
  const [mode, setMode] = useState<"date" | "time" | null>(null);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const options: CharacterId[] = [
    ...presetCharacters,
    ...data.customCharacters.map((c) => c.id),
  ];

  if (params.taskId && (!task || task.completion)) return <Missing />;

  async function save() {
    if (lock.current) return;
    if (!title.trim() || (+due <= Date.now() && +due !== task?.due))
      return Alert.alert("제목과 미래의 마감 시각을 입력해 주세요.");
    if (!ownsCharacter(data.entitlements, character, Date.now()))
      return Alert.alert("아직 열리지 않은 캐릭터예요", "다른 담당을 고르거나 스토어에서 팩을 확인해 주세요.");
    lock.current = true;
    setSaving(true);
    try {
      let enabled: boolean | undefined;
      let denied = false;
      if (!task && !data.settings.prompted) {
        const wantsCalls = await askForCalls();
        enabled = wantsCalls && await permission().catch(() => false);
        denied = wantsCalls && !enabled;
      }
      const fields = { title: title.trim(), category, character, repeat, due: +due };
      const id = task?.id ?? randomUUID();
      await update((d) => {
        const at = Date.now();
        if (!ownsCharacter(d.entitlements, character, at) ||
            (!isPresetCharacter(character) && !d.customCharacters.some((c) => c.id === character))) {
          throw new Error("character unavailable");
        }
        if (fields.due <= at && fields.due !== task?.due) throw new Error("deadline elapsed");
        if (task) {
          const current = d.tasks.find((t) => t.id === id);
          if (!current || current.completion) throw new Error("task unavailable");
          // Keep the existing reservation ID for reconciliation and retain call history
          // for edits that do not change the assigned character or deadline.
          const scheduleChanged = current.due !== fields.due || current.character !== character;
          if (scheduleChanged && d.outcomes.some(o => o.taskId === id)) {
            throw Error("settled");
          }
          const edited = {
            ...current,
            ...fields,
            ...(scheduleChanged ? { called: false, snooze: undefined, deadlineChangedAt: at } : {}),
          };
          return { ...d, tasks: d.tasks.map((t) => t.id === id ? edited : t) };
        }
        return {
          ...d,
          onboarded: true,
          settings: enabled === undefined || d.settings.prompted
            ? d.settings : { ...d.settings, enabled, prompted: true },
          tasks: [...d.tasks, { id, createdAt: at, ...fields }],
        };
      });
      const syncFailed = await syncCallSchedule().then(() => false, () => true);
      router.replace("/home");
      if (denied) {
        Alert.alert("기기 알림이 꺼져 있어요", "할 일은 저장했어요. 홈의 ‘지금 채찍질’은 바로 쓸 수 있어요. 기기 알림은 설정에서 켤 수 있어요.", [
          { text: "닫기" },
          { text: "기기 설정 열기", onPress: () => void Linking.openSettings().catch(failure) },
        ]);
      } else if (syncFailed) {
        Alert.alert("할 일은 저장했어요", "마감 전화 예약을 갱신하지 못했어요. 알림 설정을 확인해 주세요.");
      }
    } catch (error) {
      if (error instanceof Error && error.message === "settled")
        Alert.alert("마감 결과가 확정됐어요", "제목·카테고리·반복을 수정할 수 있어요. 새 마감은 다른 할 일로 등록해 주세요.");
      else failure();
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  const guideInfo = characterInfo(data, guide);
  return (
    <Page>
      {first ? (
        <Card tone="#DEEEE2">
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <CharacterAvatar info={guideInfo} stage="calm" size={52} />
            <Label>{guideInfo.name}</Label>
          </View>
          <Title>내일 뭐 맡길래요?</Title>
          {guide !== character && !ownsCharacter(data.entitlements, guide, now) && (
            <Label>{guideInfo.name}은 체험 캐릭터예요. 이번 일은 {characterInfo(data, character).name}에게 맡겨요.</Label>
          )}
        </Card>
      ) : <Title>{task ? "할 일 편집" : "할 일 등록"}</Title>}
      <Label>무엇을 끝낼까요?</Label>
      <TextInput
        accessibilityLabel="할 일 제목"
        placeholder="예: 논문 서론 한 문단 쓰기"
        maxLength={100}
        value={title}
        onChangeText={setTitle}
        style={{ backgroundColor: "white", borderRadius: 14, padding: 16, fontSize: 17 }}
      />
      <Label>카테고리</Label>
      <View style={row}>
        {categories.map((c) => (
          <Button key={c} secondary={c !== category} title={c} onPress={() => setCategory(c)} />
        ))}
      </View>
      <Card>
        <Label>마감 시각</Label>
        <View style={row}>
          <Button secondary title="30분 뒤" onPress={() => setDue(new Date(Date.now() + 1800000))} />
          <Button secondary title="오늘 저녁 7시" disabled={+localHour(now, 0, 19) <= now}
            onPress={() => setDue(localHour(Date.now(), 0, 19))} />
          <Button secondary title="내일 아침 9시" onPress={() => setDue(localHour(Date.now(), 1, 9))} />
        </View>
        <View style={row}>
          <Button secondary title={due.toLocaleDateString("ko-KR")} onPress={() => setMode("date")} />
          <Button secondary title={due.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}
            onPress={() => setMode("time")} />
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
                if (mode === "date") next.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
                else next.setHours(date.getHours(), date.getMinutes());
                next.setSeconds(0, 0);
                setDue(next);
              }
            }}
          />
        )}
        {mode && Platform.OS === "ios" && <Button title="선택 완료" onPress={() => setMode(null)} />}
        <Label>반복</Label>
        <View style={row}>
          {repeatChoices.map((choice) => (
            <Button key={choice.value} title={choice.label} secondary={repeat !== choice.value}
              onPress={() => setRepeat(choice.value)} />
          ))}
        </View>
      </Card>
      <Label>담당 캐릭터</Label>
      <View style={row}>
        {options.map((id) => {
          const info = characterInfo(data, id);
          const owned = ownsCharacter(data.entitlements, id, now);
          return (
            <View key={id} style={{ alignItems: "center", gap: 4, minWidth: 96 }}>
              <CharacterAvatar info={info} stage="calm" size={44} />
              <Button
                title={info.name + (owned ? "" : " 🔒")}
                secondary={id !== character}
                onPress={() => {
                  if (owned) return setCharacter(id);
                  if (isPresetCharacter(id)) router.push({
                    pathname: "/characters/sample", params: { character: id },
                  });
                  else Alert.alert("나만의 캐릭터", "Pro 구독 중에 배정할 수 있어요.");
                }}
              />
            </View>
          );
        })}
      </View>
      <Button secondary title="나만의 캐릭터 만들기" onPress={() => router.push("/characters/custom")} />
      <Button title={task ? "변경 저장" : "등록하기"} disabled={saving} onPress={save} />
      <Button secondary title={first ? "체험으로 돌아가기" : "홈으로"} disabled={saving}
        onPress={() => router.replace(first ? "/onboarding" : "/home")} />
    </Page>
  );
}
