import { useRef, useState } from "react";
import { Alert, Linking, Platform, StyleSheet, Switch, Text, View } from "react-native";
import Picker from "@react-native-community/datetimepicker";
import Constants from "expo-constants";
import { router } from "expo-router";
import type { AppDataV2, NotificationSettings } from "../src/domain/types";
import { Button, Card, colors, goBack, Label, Page, row, Title } from "../src/features/ui";
import { WebTimeInput } from "../src/features/WebDateTimeInput";
import { exportBackup, pickBackup, restoreBackup } from "../src/services/backup";
import { syncCallSchedule } from "../src/services/callSchedule";
import { permission } from "../src/services/notifications";
import { reset, update, useData } from "../src/services/store";

type QuietKey = "quietStart" | "quietEnd";
const contact = "cjen8436@gmail.com";

function clock(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

function SectionTitle({ children }: { children: string }) {
  return <Text accessibilityRole="header" style={styles.heading}>{children}</Text>;
}

function Toggle({ label, value, disabled, onChange }: {
  label: string; value: boolean; disabled: boolean; onChange: (next: boolean) => void;
}) {
  return (
    <View style={styles.toggle}>
      <Text style={styles.label}>{label}</Text>
      <Switch accessibilityLabel={label} value={value} disabled={disabled}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor={colors.surface} ios_backgroundColor={colors.border}
        // 웹(react-native-web)은 켜졌을 때 손잡이 색을 activeThumbColor로 그린다.
        {...(Platform.OS === "web" ? { activeThumbColor: colors.surface } : {}) as object}
        onValueChange={onChange} />
    </View>
  );
}

function confirmRestore(count: number): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert("백업으로 덮어쓸까요?",
      `현재 할 일과 기록을 백업의 할 일 ${count}건과 기록으로 교체해요. 백업에 담긴 사진도 함께 복원해요.`,
      [
        { text: "취소", style: "cancel", onPress: () => resolve(false) },
        { text: "덮어쓰기", style: "destructive", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) });
  });
}

export default function Settings() {
  const data = useData();
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [editing, setEditing] = useState<QuietKey | null>(null);
  const [time, setTime] = useState(new Date());
  const openTasks = data.tasks.filter((task) => !task.completion);

  async function run(work: () => Promise<void>, message: string) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      await work();
    } catch {
      Alert.alert(message);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  async function save(change: (current: AppDataV2) => AppDataV2) {
    await update(change);
    try {
      await syncCallSchedule();
    } catch {
      Alert.alert("설정은 저장했어요", "예약 알림을 갱신하지 못했어요. 앱을 다시 열어 주세요.");
    }
  }

  function changeSettings(patch: Partial<NotificationSettings>) {
    return run(() => save((d) => ({ ...d, settings: { ...d.settings, ...patch } })), "설정을 저장하지 못했어요");
  }

  function enable(next: boolean) {
    return run(async () => {
      const allowed = next && await permission();
      await save((d) => ({ ...d, settings: { ...d.settings, prompted: true, enabled: allowed } }));
      if (next && !allowed) {
        Alert.alert("기기 알림 권한이 필요해요", "기기 설정에서 알림을 허용한 뒤 다시 켜 주세요.", [
          { text: "닫기", style: "cancel" },
          { text: "기기 설정", onPress: () => void Linking.openSettings().catch(() => Alert.alert("기기 설정에서 알림을 허용해 주세요")) },
        ]);
      }
    }, "알림 설정을 변경하지 못했어요");
  }

  function editTime(key: QuietKey) {
    const date = new Date();
    date.setHours(0, data.settings[key], 0, 0);
    setTime(date);
    setEditing(key);
  }

  function saveTime(minutes: number, key: QuietKey) {
    setEditing(null);
    const other = key === "quietStart" ? data.settings.quietEnd : data.settings.quietStart;
    if (minutes === other) return Alert.alert("시작과 종료 시간을 다르게 골라 주세요");
    void changeSettings({ [key]: minutes });
  }

  function finishTime(date: Date, key: QuietKey) {
    saveTime(date.getHours() * 60 + date.getMinutes(), key);
  }

  function resetAll() {
    Alert.alert(
      "앱 데이터를 초기화할까요?",
      "할 일·완료 기록·캐릭터 진행이 처음으로 돌아가요. 스토어에서 산 캐릭터와 Pro는 그대로 남아요. 이전 데이터는 기기에 백업해 둡니다.",
      [
        { text: "취소", style: "cancel" },
        {
          text: "초기화",
          style: "destructive",
          onPress: () => void run(async () => {
            await reset();
            router.replace("/onboarding");
          }, "초기화하지 못했어요"),
        },
      ],
    );
  }

  async function restore() {
    let imported: AppDataV2 | undefined;
    try {
      imported = await pickBackup();
    } catch {
      Alert.alert("백업 파일을 열 수 없어요", "제발좀해에서 내보낸 JSON 파일을 선택해 주세요. 현재 기록은 그대로예요.");
      return;
    }
    if (!imported || !(await confirmRestore(imported.tasks.length))) return;
    const result = await restoreBackup(imported);
    Alert.alert("기록을 복원했어요", result.notificationsSynced ? undefined : "예약 알림을 갱신하려면 앱을 다시 열어 주세요.");
  }

  return (
    <Page>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Title>설정</Title>
        <Button variant="ghost" title="돌아가기" onPress={goBack} />
      </View>
      <Card>
        <SectionTitle>알림</SectionTitle>
        <Button secondary title="화면 위 잔소리 관리" onPress={() => router.push("/companion")} />
        <Toggle label="기기 알림 받기" value={data.settings.enabled} disabled={busy} onChange={enable} />
        <Text style={styles.note}>기기 알림을 꺼도 홈에서 직접 전화를 걸 수 있어요.</Text>
        <Label>방해 금지 시간</Label>
        <View style={row}>
          <Button secondary title={`시작 ${clock(data.settings.quietStart)}`} disabled={busy} onPress={() => editTime("quietStart")} />
          <Button secondary title={`종료 ${clock(data.settings.quietEnd)}`} disabled={busy} onPress={() => editTime("quietEnd")} />
        </View>
        {editing && (Platform.OS === "web" ? <View style={styles.webPicker}>
          <WebTimeInput label={editing === "quietStart" ? "방해 금지 시작 시간" : "방해 금지 종료 시간"}
            minutes={data.settings[editing]} onChange={(minutes) => saveTime(minutes, editing)} />
          <Button variant="ghost" title="닫기" onPress={() => setEditing(null)} />
        </View> : <>
          <Picker value={time} mode="time" is24Hour display={Platform.OS === "ios" ? "spinner" : "default"}
            onChange={(event, date) => {
              if (event.type !== "set" || !date) return setEditing(null);
              if (Platform.OS === "ios") setTime(date);
              else finishTime(date, editing);
            }} />
          {Platform.OS === "ios" && <Button title="시간 저장" onPress={() => finishTime(time, editing)} />}
        </>)}
        <Label>하루 최대 전화 횟수</Label>
        <View style={row}>
          {([3, 5, null] as const).map((limit) => <Button key={limit ?? "unlimited"}
            secondary={data.settings.dailyLimit !== limit} title={limit === null ? "무제한" : `${limit}회`}
            disabled={busy} onPress={() => changeSettings({ dailyLimit: limit })} />)}
        </View>
      </Card>
      <Card>
        <SectionTitle>할 일별 전화 끄기</SectionTitle>
        {openTasks.length === 0 && <Label>진행 중인 할 일이 없어요.</Label>}
        {openTasks.map((task) => <Toggle key={task.id} label={`${task.title} 전화 끄기`} disabled={busy}
          value={task.callsMuted === true} onChange={(callsMuted) => void run(
            () => save((d) => ({ ...d, tasks: d.tasks.map((t) => t.id === task.id ? { ...t, callsMuted } : t) })),
            "할 일 설정을 저장하지 못했어요",
          )} />)}
      </Card>
      <Card>
        <SectionTitle>데이터 백업 및 복원</SectionTitle>
        <Label>할 일, 인증·캐릭터 사진, 설정이 JSON 파일에 담겨요. 구매 내역은 스토어에서 복원해요.</Label>
        <Button secondary title="JSON 백업 내보내기" disabled={busy} onPress={() => void run(exportBackup, "백업을 내보내지 못했어요")} />
        <Button secondary title="백업 파일 복원" disabled={busy} onPress={() => void run(restore, "복원하지 못했어요. 현재 기록은 그대로예요.")} />
      </Card>
      <Card>
        <SectionTitle>캐릭터·데이터</SectionTitle>
        <Label>담당 캐릭터는 할 일마다 따로 정해져요. 할 일을 수정해 담당을 바꾸거나, 스토어에서 새 캐릭터를 열 수 있어요.</Label>
        <Button secondary title="캐릭터 둘러보기" onPress={() => router.push("/store")} />
        <Button secondary title="앱 데이터 초기화" disabled={busy} onPress={resetAll} />
        <Text style={styles.note}>초기화하면 할 일·기록이 처음으로 돌아가고, 이전 데이터는 기기에 백업해 둬요.</Text>
      </Card>
      <Card>
        <SectionTitle>앱 정보</SectionTitle>
        <Label>버전 {Constants.expoConfig?.version ?? require("../app.json").expo.version}</Label>
        <Button secondary title="이메일 문의" onPress={() => void Linking.openURL(`mailto:${contact}`).catch(() => Alert.alert("문의 이메일", contact))} />
        <Text selectable style={styles.contact}>{contact}</Text>
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  note: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  heading: { color: colors.text, fontSize: 21, fontWeight: "700" },
  label: { flex: 1, color: colors.text, fontSize: 16, lineHeight: 24 },
  toggle: { flexDirection: "row", gap: 12, alignItems: "center", minHeight: 44 },
  contact: { color: colors.muted, fontSize: 15, textAlign: "center" },
  webPicker: { gap: 8 },
});
