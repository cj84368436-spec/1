import { useCallback, useRef, useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Picker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { router, useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import {
  categories, Category, CharacterId, isPresetCharacter, presetCharacters, Repeat,
} from "../../src/domain/types";
import { characterInfo } from "../../src/content/characters";
import { withJosa } from "../../src/content/josa";
import { customTones } from "../../src/content/store";
import { ownsCharacter } from "../../src/domain/entitlements";
import { Button, Missing, Page, Title, colors, failure, row, useClock } from "../../src/features/ui";
import { permission } from "../../src/services/notifications";
import { syncCallSchedule } from "../../src/services/callSchedule";
import { useData, update } from "../../src/services/store";
import { CharacterAvatar } from "../../src/features/CharacterAvatar";
import { WebDateTimeInput } from "../../src/features/WebDateTimeInput";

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

const deadlines = [
  { label: "30분 뒤", getDate: (now: number) => new Date(now + 30 * 60000) },
  { label: "1시간 뒤", getDate: (now: number) => new Date(now + 60 * 60000) },
  { label: "오늘 밤 10시", getDate: (now: number) => localHour(now, 0, 22) },
  { label: "내일 오전 9시", getDate: (now: number) => localHour(now, 1, 9) },
] as const;
type DeadlineChoice = (typeof deadlines)[number]["label"] | "직접 선택";

function Chip({ label, selected, disabled = false, onPress }: {
  label: string; selected: boolean; disabled?: boolean; onPress: () => void;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.chip, selected && styles.selected, (pressed || disabled) && styles.dim]}>
    <Text style={[styles.chipLabel, selected && styles.selectedText]}>{label}</Text>
  </Pressable>;
}

function DeadlinePicker({ initial, onConfirm, onCancel }: {
  initial: Date; onConfirm: (date: Date) => void; onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [mode, setMode] = useState<"date" | "time">("date");
  const onChange = useCallback((event: DateTimePickerEvent, date?: Date) => {
    if (event.type !== "set" || !date) return onCancel();
    if (Platform.OS === "ios") {
      setDraft(date);
    } else if (mode === "date") {
      const next = new Date(draft);
      next.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
      setDraft(next);
      setMode("time");
    } else {
      const next = new Date(draft);
      next.setHours(date.getHours(), date.getMinutes(), 0, 0);
      onConfirm(next);
    }
  }, [draft, mode, onCancel, onConfirm]);

  return <View>
    <Picker testID="deadline-picker" value={draft} mode={Platform.OS === "ios" ? "datetime" : mode}
      display={Platform.OS === "ios" ? "spinner" : "default"} textColor={colors.text} onChange={onChange} />
    {Platform.OS === "ios" && <View style={styles.pickerActions}>
      <Button variant="ghost" title="취소" onPress={onCancel} />
      <Button title="선택 완료" onPress={() => onConfirm(draft)} />
    </View>}
  </View>;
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
  const [deadlineChoice, setDeadlineChoice] = useState<DeadlineChoice>(
    task ? "직접 선택" : first ? "내일 오전 9시" : "1시간 뒤",
  );
  const [picking, setPicking] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const closePicker = useCallback(() => setPicking(false), []);
  const confirmDeadline = useCallback((date: Date) => {
    const next = new Date(date);
    next.setSeconds(0, 0);
    setDue(next);
    setDeadlineChoice("직접 선택");
    setPicking(false);
  }, []);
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
  const repeatLabel = repeat === "none" ? "반복 없음" : repeatChoices.find(item => item.value === repeat)!.label;
  const elapsed = +due <= now && +due !== task?.due;
  const optionsSummary = category + " · " + repeatLabel;
  return (
    <Page>
      {first ? <View style={styles.section}>
        <View style={styles.guide}>
          <CharacterAvatar info={guideInfo} stage="calm" size={44} />
          <View style={styles.guideText}>
            <Text style={styles.caption}>{guideInfo.name}</Text>
            <Title>내일 뭐 맡길래요?</Title>
          </View>
        </View>
        {guide !== character && !ownsCharacter(data.entitlements, guide, now) &&
          <Text style={styles.caption}>{withJosa(guideInfo.name, "은/는")} 체험 캐릭터예요. 이번 일은 {characterInfo(data, character).name}에게 맡겨요.</Text>}
      </View> : <Title>{task ? "할 일 편집" : "할 일 등록"}</Title>}

      <View style={styles.section}>
        <Text style={styles.heading}>할 일 제목</Text>
        <TextInput accessibilityLabel="할 일 제목" placeholder="예: 논문 서론 한 문단 쓰기"
          placeholderTextColor={colors.muted} selectionColor={colors.primary} maxLength={100}
          value={title} onChangeText={setTitle} returnKeyType="done" style={styles.input} />
      </View>

      <View style={styles.section}>
        <Text style={styles.heading}>마감 시각</Text>
        <View style={row}>
          {deadlines.map(({ label, getDate }) => (
            <Chip key={label} label={label} selected={!picking && deadlineChoice === label} disabled={+getDate(now) <= now}
              onPress={() => { setDue(getDate(Date.now())); setDeadlineChoice(label); closePicker(); }} />
          ))}
          <Chip label="직접 선택" selected={picking || deadlineChoice === "직접 선택"} onPress={() => setPicking(true)} />
        </View>
        {picking && (Platform.OS === "web" ? <View style={styles.webPicker}>
          <WebDateTimeInput value={due} min={new Date(now + 60000)} onChange={confirmDeadline} />
          <Button variant="ghost" title="닫기" onPress={closePicker} />
        </View> : <DeadlinePicker initial={due} onCancel={closePicker} onConfirm={confirmDeadline} />)}
        <Text style={styles.caption}>{due.toLocaleString("ko-KR", {
          year: "numeric", month: "long", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit",
        })} 마감</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.heading}>담당 캐릭터</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled" style={styles.characterScroll} contentContainerStyle={styles.characters}>
          {options.map((id) => {
            const info = characterInfo(data, id);
            const owned = ownsCharacter(data.entitlements, id, now);
            const selected = id === character;
            const sample = customTones.find(tone => tone.id === info.tone)?.sample;
            const lockedAction = isPresetCharacter(id) ? "샘플 듣기" : "Pro 전용";
            return <Pressable key={id} accessibilityRole="button"
              accessibilityLabel={owned ? info.name : info.name + " · " + lockedAction}
              accessibilityHint={sample} accessibilityState={{ selected }}
              style={({ pressed }) => [styles.character, selected && styles.selected, pressed && styles.dim]}
              onPress={() => {
                if (owned) return setCharacter(id);
                if (isPresetCharacter(id)) router.push({
                  pathname: "/characters/sample", params: { character: id },
                });
                else Alert.alert("나만의 캐릭터", "Pro 구독 중에 배정할 수 있어요.");
              }}>
              <View style={styles.portraitRow}>
                <CharacterAvatar info={info} stage="calm" size={54} />
                {selected && <Text style={styles.selectedText}>✓</Text>}
              </View>
              <Text style={styles.name}>{info.name}</Text>
              {sample && <Text style={styles.sample}>“{sample}”</Text>}
              {!owned && <Text style={styles.locked}>🔒 {lockedAction}</Text>}
            </Pressable>;
          })}
          <Pressable accessibilityRole="button" accessibilityLabel="나만의 캐릭터 만들기"
            onPress={() => router.push("/characters/custom")}
            style={({ pressed }) => [styles.character, styles.createCharacter, pressed && styles.dim]}>
            <Text style={styles.createPlus}>＋</Text>
            <Text style={styles.chipLabel}>나만의 캐릭터 만들기</Text>
          </Pressable>
        </ScrollView>
      </View>

      <View style={styles.options}>
        <Pressable accessibilityRole="button" accessibilityLabel="카테고리·반복 설정"
          accessibilityValue={{ text: optionsSummary }}
          accessibilityState={{ expanded: showOptions }} onPress={() => setShowOptions(open => !open)}
          style={styles.optionsHeader}>
          <Text style={styles.chipLabel}>카테고리 · 반복</Text>
          <Text style={styles.summary}>{optionsSummary}</Text>
          <Ionicons name={showOptions ? "chevron-up" : "chevron-down"} size={16} color={colors.muted} />
        </Pressable>
        {showOptions && <View style={styles.optionGroups}>
          <Text style={styles.heading}>카테고리</Text>
          <View style={row}>
            {categories.map(c => <Chip key={c} label={c} selected={c === category} onPress={() => setCategory(c)} />)}
          </View>
          <Text style={styles.heading}>반복</Text>
          <View style={row}>
            {repeatChoices.map(({ value, label }) =>
              <Chip key={value} label={label} selected={repeat === value} onPress={() => setRepeat(value)} />)}
          </View>
        </View>}
      </View>
      {elapsed && <Text accessibilityRole="alert" style={styles.error}>마감 시각이 지났어요. 앞으로의 시간을 골라 주세요.</Text>}
      <Button title={saving ? "저장 중…" : task ? "변경 저장" : "등록하기"} disabled={saving || elapsed || !title.trim() || (picking && Platform.OS !== "web")} onPress={save} />
      <Button variant="ghost" title={first ? "체험으로 돌아가기" : "홈으로"} disabled={saving}
        onPress={() => router.replace(first ? "/onboarding" : "/home")} />
    </Page>
  );
}

const styles = StyleSheet.create({
  error: { color: colors.danger, fontSize: 15, fontWeight: "600" },
  section: { gap: 8 },
  heading: { color: colors.text, fontSize: 16, fontWeight: "700" },
  caption: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  input: {
    backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.border,
    color: colors.text, fontSize: 17, minHeight: 50, paddingHorizontal: 14, paddingVertical: 10,
  },
  guide: { flexDirection: "row", alignItems: "center", gap: 12 },
  guideText: { flex: 1 },
  chip: {
    minHeight: 44, justifyContent: "center", alignItems: "center", paddingHorizontal: 12,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 12,
  },
  chipLabel: { fontSize: 14, fontWeight: "600", color: colors.text },
  selected: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
  selectedText: { color: colors.primary, fontWeight: "700" },
  dim: { opacity: 0.5 },
  characters: { gap: 8, paddingHorizontal: 20, paddingVertical: 2 },
  characterScroll: { marginHorizontal: -20 },
  character: {
    width: 136, padding: 12, gap: 4, alignItems: "stretch",
    backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.border,
  },
  createCharacter: { justifyContent: "center", alignItems: "center", borderStyle: "dashed" },
  createPlus: { fontSize: 28, color: colors.primary },
  options: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, paddingHorizontal: 14 },
  optionsHeader: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8 },
  summary: { flex: 1, textAlign: "right", color: colors.muted, fontSize: 13 },
  optionGroups: { gap: 8, paddingBottom: 14 },
  portraitRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  name: { color: colors.text, fontSize: 16, fontWeight: "700" },
  sample: { flexGrow: 1, color: colors.muted, fontSize: 13, lineHeight: 18 },
  locked: { color: colors.muted, fontSize: 12, fontWeight: "600" },
  pickerActions: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  webPicker: { gap: 8 },
});
