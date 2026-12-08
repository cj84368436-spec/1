import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { File } from "expo-file-system";
import { useData, update } from "../../src/services/store";
import { remove, stage, uncomplete } from "../../src/domain/rules";
import { characterInfo } from "../../src/content/characters";
import { josa, withJosa } from "../../src/content/josa";
import { linesFor } from "../../src/content/select";
import { idleLines } from "../../src/content/lines";
import { WalkingCharacterStage } from "../../src/features/WalkingCharacterStage";
import { cancel } from "../../src/services/notifications";
import { Task } from "../../src/domain/types";
import { canBorrow, runningLoan } from "../../src/domain/loans";
import { isRunaway, runawayCharacters } from "../../src/domain/state";
import { activeMission } from "../../src/domain/missions";
import { needsReassign } from "../../src/domain/entitlements";
import { gracePeriod } from "../../src/domain/deadlines";
import { deadlineStreak } from "../../src/domain/routines";
import { syncCallSchedule } from "../../src/services/callSchedule";
import { farewellFor } from "../../src/content/missions";
import {
  Button,
  Card,
  Label,
  Page,
  colors,
  failure,
  row,
  useClock,
} from "../../src/features/ui";
import { numericFont } from "../../src/features/theme";

const moods = { calm: "평온", urgent: "조급", frenzy: "광기" };

function remainingTime(due: number, now: number) {
  const minutes = Math.ceil(Math.abs(due - now) / 60000);
  if (minutes >= 1440) return Math.floor(minutes / 1440) + "일 " + Math.floor(minutes % 1440 / 60) + "시간";
  if (minutes >= 60) return Math.floor(minutes / 60) + "시간 " + minutes % 60 + "분";
  return minutes + "분";
}

const deadlineTime = new Intl.DateTimeFormat("ko-KR", {
  month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
});

/** 지운 할 일의 인증 사진 파일도 같이 치운다(참조가 사라지므로). */
function dropPhoto(task: Task) {
  if (task.completion?.proof.kind !== "photo" || !task.completion.proof.uri) return;
  try {
    const file = new File(task.completion.proof.uri);
    if (file.exists) file.delete();
  } catch {
    // 파일이 이미 없거나 지울 수 없어도 할 일 삭제는 그대로 진행한다.
  }
}

export default function Home() {
  const data = useData();
  const now = useClock();
  const [showDone, setShowDone] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string>();
  const tasks = data.tasks
    .filter((t) => !t.completion)
    .sort((a, b) => a.due - b.due);
  const done = data.tasks
    .filter((t) => t.completion)
    .sort((a, b) => b.completion!.at - a.completion!.at);
  const running = data.sessions.find(s => s.status === "running" && s.end > now);
  const first = tasks.find(t => t.id === running?.taskId) ?? tasks[0];
  const others = tasks.filter(t => t !== first);
  const runaways = runawayCharacters(data);
  const firstInfo = first ? characterInfo(data, first.character) : undefined;
  // 대표 할 일의 담당을 무대에 세우고 가출 중이면 빈자리를 보여 준다.
  const firstRunaway = first ? isRunaway(data, first.character) : false;
  const roamTask = first && !isRunaway(data, first.character) ? first : undefined;
  const roamId =
    roamTask?.character ??
    first?.character ??
    runaways[0]?.characterId ??
    data.tasks[0]?.character ??
    "mom";
  const roam = characterInfo(data, roamId);
  const roamRunaway = isRunaway(data, roamId);
  const roamStage = roamTask ? stage(roamTask.due, now) : "calm";
  const roamRoasts = roamTask ? linesFor(roamId, roamStage, roam.tone) : idleLines;
  const loan = runningLoan(data, now);
  const loanTask = loan ? data.tasks.find((t) => t.id === loan.taskId) : undefined;
  const streak = deadlineStreak(data.tasks, now);
  const missing = data.characterStates.filter(
    (state) => state.missingSince !== undefined && state.runawayAt === undefined,
  );

  function focusAction(taskId: string) {
    if (running?.taskId === taskId)
      return { title: "집중 계속하기", onPress: () => router.push("/focus/" + taskId) };
    if (data.sessions.some(s => s.taskId === taskId && s.status !== "cancelled" && s.end <= now))
      return { title: "완주 인증하기", onPress: () => router.push("/proof/" + taskId) };
    return {
      title: "2분 시작",
      onPress: () => router.push({ pathname: "/focus/[taskId]", params: { taskId, start: "quick" } }),
    };
  }

  const drop = (t: Task) =>
    Alert.alert(
      "할 일을 지울까요?",
      `"${t.title}"${josa(t.title, "을/를")} 지우면 그 집중·완료·대출 기록도 함께 사라져요.`,
      [
        { text: "취소", style: "cancel" },
        {
          text: "지우기",
          style: "destructive",
          onPress: () => {
            const pending = data.sessions.filter(
              (s) => s.taskId === t.id && s.notification,
            );
            const scheduled = data.loans
              .filter((l) => l.taskId === t.id)
              .flatMap((l) => l.ticks.map((tick) => tick.notification));
            void update((d) => remove(d, t.id))
              .then(() => {
                dropPhoto(t);
                void cancel(t.notification).catch(() => {});
                pending.forEach((s) => void cancel(s.notification).catch(() => {}));
                scheduled.forEach((n) => void cancel(n).catch(() => {}));
                return syncCallSchedule();
              })
              .catch(failure);
          },
        },
      ],
    );

  const undo = (t: Task) =>
    Alert.alert(
      "완료를 취소할까요?",
      `"${t.title}"${josa(t.title, "을/를")} 다시 할 일로 되돌려요. 이미 남긴 인증은 지워져요.`,
      [
        { text: "취소", style: "cancel" },
        {
          text: "되돌리기",
          style: "destructive",
          onPress: () => {
            void update((d) => uncomplete(d, t.id))
              .then(() => syncCallSchedule())
              .catch(failure);
          },
        },
      ],
    );

  function taskActions(task: Task) {
    const expired = needsReassign(data, task, now);
    const away = isRunaway(data, task.character);
    return (
      <View style={styles.actions}>
        <Label>{task.category} · {deadlineTime.format(task.due)} 마감</Label>
        {(task.deferredUntil ?? 0) > now &&
          <Label>딴짓 빌림 · {deadlineTime.format(task.deferredUntil!)}에 복귀</Label>}
        {expired && <Label>{characterInfo(data, task.character).name} 사용 권한이 끝났어요.</Label>}
        <View style={row}>
          {expired
            ? <Button secondary title="담당 변경" onPress={() => router.push("/assign/" + task.id)} />
            : away
              ? <Button secondary title="복귀 미션" onPress={() => router.push({
                pathname: "/mission/[characterId]", params: { characterId: task.character },
              })} />
              : <Button secondary title="지금 채찍질" onPress={() => router.push("/call/" + task.id)} />}
          <Button secondary title="집중 타이머" onPress={() => router.push("/focus/" + task.id)} />
          <Button secondary title="완료 인증" onPress={() => router.push("/proof/" + task.id)} />
          <Button secondary title="변명 변기통" onPress={() => router.push({
            pathname: "/excuse/[taskId]", params: { taskId: task.id },
          })} />
          {canBorrow(data, task, now).ok && <Button secondary title="15분만 딴짓 빌리기" onPress={() => router.push({
            pathname: "/loan/[taskId]", params: { taskId: task.id },
          })} />}
          <Button secondary title="할 일 수정" onPress={() => router.push({
            pathname: "/tasks/new", params: { taskId: task.id },
          })} />
          <Button secondary title="이 할 일 지우기" onPress={() => drop(task)} />
        </View>
      </View>
    );
  }

  const updates = missing.length + runaways.length + (loan && loanTask ? 1 : 0);
  return (
    <Page floating={
      drawerOpen ? undefined : (
      <Pressable accessibilityRole="button" accessibilityLabel="할 일 등록"
        onPress={() => router.push("/tasks/new")}
        style={({ pressed }) => [styles.add, pressed && styles.pressed]}>
        <Ionicons name="add" size={28} color={colors.surface} />
      </Pressable>
      )
    }>
      <View style={styles.between}>
        <View style={styles.streak}>
          <Text style={styles.streakText}>🔥  연속 {streak}일 마감 지킴</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="설정"
          onPress={() => router.push("/settings")}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <Ionicons name="settings-outline" size={21} color={colors.text} />
        </Pressable>
      </View>

      <WalkingCharacterStage info={roam} stage={roamStage}
        mode={roamRunaway ? "runaway" : roamTask ? "walk" : "idle"} roasts={roamRoasts} />

      {first ? (
        <Card>
          <View style={styles.between}>
            <Text style={styles.eyebrow}>지금 할 일</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={first.title + " 더보기"}
              accessibilityState={{ expanded: expandedId === first.id }}
              onPress={() => setExpandedId(expandedId === first.id ? undefined : first.id)}
              style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
              <Ionicons name="ellipsis-horizontal" size={21} color={colors.muted} />
            </Pressable>
          </View>
          <Text accessibilityRole="header" style={styles.title}>{first.title}</Text>
          <View style={styles.countdown}>
            <Text style={styles.deadlineLabel}>{first.due < now ? "마감 초과" : "마감까지"}</Text>
            <Text style={[styles.time, first.due < now && { color: colors.danger }]}>
              {remainingTime(first.due, now)}
            </Text>
          </View>
          <View style={row}>
            <Text style={styles.badge}>{firstInfo?.name}</Text>
            <Text style={[styles.badge, { color: firstRunaway || stage(first.due, now) === "frenzy" ? colors.danger : colors.text }]}>
              {firstRunaway ? "자리 비움" : moods[stage(first.due, now)]}
            </Text>
          </View>
          <Button {...focusAction(first.id)} />
          {expandedId === first.id && taskActions(first)}
        </Card>
      ) : (
        <Card>
          <Text accessibilityRole="header" style={styles.title}>남은 할 일이 없어요</Text>
          <Label>오른쪽 아래 +를 눌러 새 할 일을 등록해 보세요.</Label>
        </Card>
      )}

      <View style={styles.drawer}>
        <Pressable accessibilityRole="button" accessibilityLabel="할 일 관리"
          accessibilityState={{ expanded: drawerOpen }} onPress={() => setDrawerOpen(v => !v)}
          style={({ pressed }) => [styles.drawerHead, pressed && styles.pressed]}>
          <Text style={styles.drawerTitle}>할 일 관리</Text>
          <Text style={styles.drawerCount}>
            {updates ? "상태 " + updates + "건" : "다른 할 일 " + others.length + " · 완료 " + done.length}
          </Text>
          <Ionicons name={drawerOpen ? "chevron-up" : "chevron-down"} size={16} color={colors.muted} />
        </Pressable>
        {drawerOpen && <View style={styles.drawerBody}>
          {others.map(task => (
            <View key={task.id} style={styles.section}>
              <Pressable accessibilityRole="button" accessibilityLabel={task.title + " 더보기"}
                accessibilityState={{ expanded: expandedId === task.id }}
                onPress={() => setExpandedId(expandedId === task.id ? undefined : task.id)}
                style={styles.taskRow}>
                <View style={styles.taskLabel}>
                  <Text style={styles.drawerTitle}>{task.title}</Text>
                  <Text style={styles.secondary}>{characterInfo(data, task.character).name}{isRunaway(data, task.character) ? " · 자리 비움" : ""} · {deadlineTime.format(task.due)}</Text>
                </View>
                <Ionicons name="ellipsis-horizontal" size={21} color={colors.muted} />
              </Pressable>
              {expandedId === task.id && taskActions(task)}
            </View>
          ))}
          {missing.map(state => (
            <View key={"missing-" + state.characterId} style={styles.section}>
              <Text style={styles.drawerTitle}>{characterInfo(data, state.characterId).name} · 잠시 자리 비움</Text>
              <Label>{deadlineTime.format(state.missingSince! + gracePeriod)}까지 담당 할 일을 기한 내에 완료하면 돌아와요.</Label>
            </View>
          ))}
          {loan && loanTask && <View style={styles.section}>
            <Text style={styles.drawerTitle}>도파민 사채 진행 중</Text>
            <Label>{loanTask.title} · {deadlineTime.format(loan.returnAt)}에 복귀</Label>
            <Label>빌린 15분 · 복귀 직후와 5분 뒤에 이자를 받아요.</Label>
          </View>}
          {runaways.map(state => {
            const info = characterInfo(data, state.characterId);
            const mission = activeMission(data, state.characterId);
            return (
              <View key={"runaway-" + state.characterId} style={styles.section}>
                <Text style={styles.drawerTitle}>{withJosa(info.name, "이/가")} 나갔어요</Text>
                <Label>{farewellFor(info)}</Label>
                <Label>{mission ? "복귀 미션 · " + mission.title : "작은 미션 하나만 인증하면 돌아와요."}</Label>
                <Button secondary title={mission ? "복귀 미션 인증하기" : "복귀 미션 고르기"}
                  onPress={() => router.push({ pathname: "/mission/[characterId]", params: { characterId: state.characterId } })} />
              </View>
            );
          })}
          <View style={styles.section}>
            <Button secondary title={showDone ? "완료한 일 접기" : "완료한 일 " + done.length + "건 보기"}
              onPress={() => setShowDone(v => !v)} />
            {showDone && done.length === 0 && <Label>아직 완료한 일이 없어요.</Label>}
            {showDone && done.map(task => (
              <View key={task.id} style={styles.section}>
                <Text style={styles.drawerTitle}>{task.title}</Text>
                <Text style={styles.secondary}>{task.completion!.at > task.due ? "지각 완료" : "완료"} · {deadlineTime.format(task.completion!.at)}</Text>
                <View style={row}>
                  <Button secondary title="내 인증 보기" onPress={() => router.push({ pathname: "/report", params: { taskId: task.id } })} />
                  <Button secondary title="완료 취소" onPress={() => undo(task)} />
                </View>
              </View>
            ))}
          </View>
          <Button secondary title="오늘 반복" onPress={() => router.push({ pathname: "/tasks/new", params: { repeat: "daily" } })} />
          <Button title="새 할 일 등록" onPress={() => router.push("/tasks/new")} />
        </View>}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  streak: { flexShrink: 1, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingVertical: 6, paddingHorizontal: 11 },
  streakText: { color: colors.text, fontSize: 13, fontWeight: "700" },
  iconButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  more: { minWidth: 44, minHeight: 44, marginVertical: -9, alignItems: "center", justifyContent: "center" },
  eyebrow: { fontSize: 13, fontWeight: "700", color: colors.primary },
  title: { fontSize: 28, fontWeight: "800", letterSpacing: -0.8, color: colors.text },
  countdown: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", gap: 7 },
  deadlineLabel: { fontSize: 14, fontWeight: "600", color: colors.muted },
  time: { ...numericFont, fontSize: 23, fontWeight: "700", letterSpacing: -0.6, fontVariant: ["tabular-nums"], color: colors.text },
  badge: { borderRadius: 9, overflow: "hidden", backgroundColor: colors.background, paddingVertical: 4, paddingHorizontal: 9, fontSize: 13, fontWeight: "600", color: colors.text },
  actions: { gap: 10, borderTopWidth: 1, borderColor: colors.border, paddingTop: 12 },
  drawer: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 16, overflow: "hidden" },
  drawerHead: { minHeight: 48, flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  drawerTitle: { flexShrink: 1, color: colors.text, fontSize: 16, fontWeight: "700" },
  drawerCount: { marginLeft: "auto", color: colors.muted, fontSize: 13, flexShrink: 1 },
  drawerBody: { gap: 15, paddingHorizontal: 16, paddingBottom: 16 },
  section: { gap: 8, borderTopWidth: 1, borderColor: colors.border, paddingTop: 12 },
  taskRow: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  taskLabel: { flex: 1, gap: 4 },
  secondary: { fontSize: 14, color: colors.muted },
  add: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", elevation: 4, shadowColor: colors.text, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.16, shadowRadius: 5 },
  pressed: { opacity: 0.7 },
});
