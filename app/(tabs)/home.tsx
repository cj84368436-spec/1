import { comeback, cues, delays, emotionAt, emotions } from "../../src/domain/reaction";
import { inAppLine } from "../../src/domain/companion";
import { floatingId } from "../../src/services/companion";
import { useMemo, useState } from "react";
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { File } from "expo-file-system";
import { useData, update } from "../../src/services/store";
import { remove, uncomplete } from "../../src/domain/rules";
import { characterInfo } from "../../src/content/characters";
import { josa, withJosa } from "../../src/content/josa";
import { line, linesFor } from "../../src/content/select";
import { idleLinesFor } from "../../src/content/lines";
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
  Label,
  Page,
  colors,
  failure,
  row,
  useClock,
} from "../../src/features/ui";
import { numericFont } from "../../src/features/theme";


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
  const [actionTask, setActionTask] = useState<Task>();
  const insets = useSafeAreaInsets();
  const tasks = data.tasks
    .filter((t) => !t.completion)
    .sort((a, b) => a.due - b.due);
  const done = data.tasks
    .filter((t) => t.completion)
    .sort((a, b) => b.completion!.at - a.completion!.at);
  // 완료 직후 홈이 빈 화면으로 돌아가지 않도록, 오늘 해낸 일을 홈에 남겨 보여 준다.
  const todayDone = done.filter(
    (t) => new Date(t.completion!.at).toDateString() === new Date(now).toDateString(),
  );
  const latestDone = todayDone[0];
  const running = data.sessions.find(s => s.status === "running" && s.end > now);
  const first = tasks.find(t => t.id === running?.taskId) ?? tasks[0];
  const others = tasks.filter(t => t !== first);
  const runaways = runawayCharacters(data);
  // 대표 할 일의 담당을 무대에 세우고 가출 중이면 빈자리를 보여 준다.
  const firstRunaway = first ? isRunaway(data, first.character) : false;
  const roamTask = first && !firstRunaway ? first : undefined;
  const roamId =
    roamTask?.character ??
    first?.character ??
    latestDone?.character ??
    runaways[0]?.characterId ??
    data.tasks[0]?.character ??
    "mom";
  const roam = characterInfo(data, roamId);
  const roamRunaway = isRunaway(data, roamId);
  const emotion = roamTask ? emotionAt(cues(roamTask, delays(data, roamTask, now).count), now)
    : latestDone ? "proud" : "ready";
  const roamStage = emotions[emotion].face;
  // 할 일이 없을 때: 오늘 끝낸 게 있으면 칭찬을, 아무것도 없으면 등록을 권한다.
  const voice = !roamTask && latestDone ? latestDone.character : roamId;
  const tone = characterInfo(data, voice).tone;
  const kind = roamTask ? roamStage : latestDone ? "praise" : undefined;
  // 대사 풀은 시간대가 바뀔 때만 다시 고른다.
  const hour = Math.floor(now / 3600000);
  const memory = roamTask ? inAppLine(data, roamTask, now)
    : latestDone && delays(data, latestDone, latestDone.completion!.at).count ? comeback[tone] : null;
  const roamRoasts = useMemo(() => {
    const at = hour * 3600000;
    const pool = kind ? linesFor(voice, kind, tone, at) : idleLinesFor(at);
    return memory ? [memory, ...pool] : pool;
  }, [voice, kind, tone, hour, memory]);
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
      title: "지금 2분만 시작하기",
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

  /** `···`를 눌렀을 때 여는 메뉴. 카드 안에서 펼치면 탭바에 가리므로 시트로 띄운다. */
  function actionRows(task: Task) {
    const expired = needsReassign(data, task, now);
    const away = isRunaway(data, task.character);
    const go = (open: () => void) => () => {
      setActionTask(undefined);
      open();
    };
    const rows: {
      icon: keyof typeof Ionicons.glyphMap;
      label: string;
      onPress: () => void;
      danger?: boolean;
    }[] = [];
    if (expired)
      rows.push({ icon: "person-outline", label: "담당 변경", onPress: go(() => router.push("/assign/" + task.id)) });
    else if (away)
      rows.push({ icon: "home-outline", label: "복귀 미션", onPress: go(() => router.push({
        pathname: "/mission/[characterId]", params: { characterId: task.character },
      })) });
    else rows.push({ icon: "call-outline", label: "지금 채찍질", onPress: go(() => router.push("/call/" + task.id)) });
    rows.push(
      { icon: "chatbubble-outline", label: "화면 위 잔소리", onPress: go(() => router.push({ pathname: "/companion", params: { taskId: task.id } })) },
      { icon: "timer-outline", label: "집중 타이머", onPress: go(() => router.push("/focus/" + task.id)) },
      { icon: "checkmark-circle-outline", label: "완료 인증", onPress: go(() => router.push("/proof/" + task.id)) },
      { icon: "thumbs-down-outline", label: "변명 변기통", onPress: go(() => router.push({
        pathname: "/excuse/[taskId]", params: { taskId: task.id },
      })) },
    );
    if (canBorrow(data, task, now).ok)
      rows.push({ icon: "hourglass-outline", label: "15분만 딴짓 빌리기", onPress: go(() => router.push({
        pathname: "/loan/[taskId]", params: { taskId: task.id },
      })) });
    rows.push(
      { icon: "create-outline", label: "할 일 수정", onPress: go(() => router.push({
        pathname: "/tasks/new", params: { taskId: task.id },
      })) },
      { icon: "trash-outline", label: "이 할 일 지우기", danger: true, onPress: go(() => drop(task)) },
    );
    return rows;
  }

  const updates = missing.length + runaways.length + (loan && loanTask ? 1 : 0);
  const sheetRows = actionTask ? actionRows(actionTask) : [];
  return (
    <>
    <Page contentContainerStyle={styles.page}>
      <View style={styles.header}>
        <View style={styles.wordmark}>
          <Image source={require("../../assets/icon.png")} accessible={false} style={styles.logo} />
          <Text style={styles.brand}>제발좀해</Text>
        </View>
        <View style={styles.streak} accessible accessibilityLabel={`연속 ${streak}일 마감 지킴`}>
          <Ionicons name="flame" size={16} color={colors.accentInk} />
          <Text style={styles.streakText}>연속 {streak}일</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="설정"
          onPress={() => router.push("/settings")}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <Ionicons name="settings-outline" size={21} color={colors.text} />
        </Pressable>
      </View>

      <View style={styles.hero}>
        <WalkingCharacterStage info={roam} stage={roamStage} emotion={emotion}
          mode={roamRunaway ? "runaway" : roamTask ? "walk" : "idle"} roasts={roamRoasts} />
        {first ? (
          <View style={styles.note}>
            <View style={styles.between}>
              <View style={styles.speaker}>
                <View style={[styles.dot, (firstRunaway || roamStage === "frenzy") && styles.urgentDot]} />
                <Text style={styles.speakerText}>
                  {roam.name} · {firstRunaway ? "자리 비움" : emotions[emotion].label}
                </Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={first.title + " 더보기"}
                accessibilityState={{ expanded: actionTask?.id === first.id }}
                onPress={() => setActionTask(first)}
                style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
                <Ionicons name="ellipsis-horizontal" size={22} color={colors.muted} />
              </Pressable>
            </View>
            <View style={styles.taskHeading}>
              <Text style={styles.eyebrow}>지금 해야 할 일</Text>
              <Text accessibilityRole="header" style={styles.title}>{first.title}</Text>
            </View>
            <View style={styles.countdown}>
              <Text style={styles.deadlineLabel}>{first.due < now ? "마감 초과" : "마감까지"}</Text>
              <Text style={[styles.time, first.due < now && { color: colors.danger }]}>
                {remainingTime(first.due, now)}
              </Text>
            </View>
            {(first.deferredUntil ?? 0) > now && (
              <View style={styles.deferred}>
                <Ionicons name="hourglass-outline" size={15} color={colors.accentInk} />
                <Text style={styles.deferredText}>
                  딴짓 빌림 · {deadlineTime.format(first.deferredUntil!)}에 복귀
                </Text>
              </View>
            )}
            {todayDone.length > 0 && (
              <View style={styles.todayChip} accessible accessibilityLabel={`오늘 ${todayDone.length}개 완료`}>
                <Ionicons name="checkmark-circle" size={15} color={colors.success} />
                <Text style={styles.todayChipText}>오늘 {todayDone.length}개 완료</Text>
              </View>
            )}
            <Button {...focusAction(first.id)} />
            <Button secondary title={floatingId() === first.id ? "화면 위 잔소리 관리" : "다른 앱 위에 캐릭터 띄우기"}
              onPress={() => router.push({ pathname: "/companion", params: { taskId: first.id } })} />
          </View>
        ) : (
          <View style={styles.note}>
            <Text accessibilityRole="header" style={styles.title}>
              {todayDone.length > 0 ? "오늘 할 일은 다 끝냈어요" : "남은 할 일이 없어요"}
            </Text>
            {latestDone ? (
              <>
                <View style={styles.doneBadge} accessible accessibilityLabel={`오늘 ${todayDone.length}개 완료`}>
                  <Ionicons name="checkmark-circle" size={17} color={colors.success} />
                  <Text style={styles.doneBadgeText}>오늘 {todayDone.length}개 완료</Text>
                </View>
                <View style={styles.doneSummary}>
                  <Text style={styles.doneTitle}>{latestDone.title}</Text>
                  <Text style={styles.secondary}>
                    {latestDone.completion!.at > latestDone.due ? "지각 완료" : "완료"} · {" "}
                    {deadlineTime.format(latestDone.completion!.at)}
                  </Text>
                </View>
                <Label>
                  {characterInfo(data, latestDone.character).name} · {line(
                    latestDone.character, "praise", latestDone.completion!.at,
                    characterInfo(data, latestDone.character).tone, now,
                  )}
                </Label>
                <Button title="오늘 해낸 일 보기" onPress={() => router.push("/today")} />
                <Button secondary title="하나 더 등록" onPress={() => router.push("/tasks/new")} />
              </>
            ) : (
              <Pressable accessibilityRole="button" accessibilityLabel="할 일 등록"
                style={({pressed}) => [{ backgroundColor: colors.primary, minHeight: 56, justifyContent: "center", alignItems: "center", borderRadius: 16 }, pressed && styles.pressed]}
                onPress={() => router.push("/tasks/new")}>
                <Text style={{ color: colors.onPrimary, fontWeight: "800", fontSize: 17 }}>＋ 첫 할 일 정하기</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>

      <View style={styles.tools}>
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
                  accessibilityState={{ expanded: actionTask?.id === task.id }}
                  onPress={() => setActionTask(task)}
                  style={styles.taskRow}>
                  <View style={styles.taskLabel}>
                    <Text style={styles.drawerTitle}>{task.title}</Text>
                    <Text style={styles.secondary}>{characterInfo(data, task.character).name}{isRunaway(data, task.character) ? " · 자리 비움" : ""} · {deadlineTime.format(task.due)}</Text>
                  </View>
                  <Ionicons name="ellipsis-horizontal" size={21} color={colors.muted} />
                </Pressable>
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
        {!drawerOpen && !!(first || latestDone) && <Pressable accessibilityRole="button" accessibilityLabel="할 일 등록"
          onPress={() => router.push("/tasks/new")}
          style={({ pressed }) => [styles.add, pressed && styles.pressed]}>
          <Ionicons name="add" size={24} color={colors.accentInk} />
        </Pressable>}
      </View>
    </Page>
    <Modal
      visible={actionTask !== undefined}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={() => setActionTask(undefined)}
    >
      <View style={styles.sheetWrap}>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기"
          style={styles.backdrop} onPress={() => setActionTask(undefined)} />
        {actionTask && (
          <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]}>
            <View style={styles.sheetGrip} />
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle} numberOfLines={2}>{actionTask.title}</Text>
              <Text style={styles.sheetMeta}>
                {actionTask.category} · {deadlineTime.format(actionTask.due)} 마감
              </Text>
              {characterInfo(data, actionTask.character).name}
              {needsReassign(data, actionTask, now)
                ? " · 사용 권한이 끝났어요"
                : (actionTask.deferredUntil ?? 0) > now
                  ? ` · ${deadlineTime.format(actionTask.deferredUntil!)}에 복귀`
                  : " · 담당"}
            </View>
            <ScrollView style={styles.sheetList} showsVerticalScrollIndicator={false}>
              {sheetRows.map((item, index) => (
                <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label}
                  onPress={item.onPress}
                  style={({ pressed }) => [styles.sheetRow, index > 0 && styles.sheetDivider, pressed && styles.pressed]}>
                  <Ionicons name={item.icon} size={20} color={item.danger ? colors.danger : colors.accentInk} />
                  <Text style={[styles.sheetRowText, item.danger && { color: colors.danger }]}>{item.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable accessibilityRole="button" accessibilityLabel="메뉴 닫기"
              onPress={() => setActionTask(undefined)}
              style={({ pressed }) => [styles.sheetClose, pressed && styles.pressed]}>
              <Text style={styles.sheetCloseText}>닫기</Text>
            </Pressable>
          </View>
        )}
      </View>
    </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 16, paddingBottom: 48, gap: 16 },
  header: { flexDirection: "row", alignItems: "center", gap: 8 },
  wordmark: { flex: 1, flexDirection: "row", gap: 7, alignItems: "center" },
  logo: { width: 36, height: 36, borderRadius: 10 },
  brand: { flexShrink: 1, color: colors.text, fontWeight: "900", fontSize: 23, letterSpacing: -1.4 },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  streak: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 18, backgroundColor: colors.primaryTint, paddingVertical: 7, paddingHorizontal: 10 },
  streakText: { color: colors.accentInk, fontSize: 14, fontWeight: "700" },
  hero: { backgroundColor: colors.surface, borderRadius: 28, overflow: "hidden" },
  note: { backgroundColor: colors.surface, padding: 24, gap: 16 },
  speaker: { flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.background, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary },
  urgentDot: { backgroundColor: colors.danger },
  speakerText: { flexShrink: 1, color: colors.text, fontSize: 14, fontWeight: "700" },
  taskHeading: { gap: 2 },
  tools: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  iconButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  more: { minWidth: 44, minHeight: 44, marginVertical: -9, alignItems: "center", justifyContent: "center" },
  eyebrow: { fontSize: 14, fontWeight: "700", color: colors.accentInk },
  title: { fontSize: 28, fontWeight: "800", letterSpacing: -0.8, color: colors.text },
  countdown: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", gap: 7 },
  deadlineLabel: { fontSize: 14, fontWeight: "600", color: colors.muted },
  time: { ...numericFont, fontSize: 34, fontWeight: "800", letterSpacing: -1, fontVariant: ["tabular-nums"], color: colors.text },
  actions: { gap: 10, borderTopWidth: 1, borderColor: colors.border, paddingTop: 12 },
  drawer: { flex: 1, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 16, overflow: "hidden" },
  drawerHead: { minHeight: 48, flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  drawerTitle: { flexShrink: 1, color: colors.text, fontSize: 16, fontWeight: "700" },
  drawerCount: { marginLeft: "auto", color: colors.muted, fontSize: 13, flexShrink: 1 },
  drawerBody: { gap: 15, paddingHorizontal: 16, paddingBottom: 16 },
  section: { gap: 8, borderTopWidth: 1, borderColor: colors.border, paddingTop: 12 },
  taskRow: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  taskLabel: { flex: 1, gap: 4 },
  secondary: { fontSize: 14, color: colors.muted },
  add: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primaryTint,
    borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.8, transform: [{ scale: 0.975 }] },
  deferred: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: colors.primaryTint, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  deferredText: { color: colors.accentInk, fontSize: 13, fontWeight: "700" },
  todayChip: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 5,
    backgroundColor: colors.successTint, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 },
  todayChipText: { color: colors.success, fontSize: 13, fontWeight: "800" },
  doneBadge: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: colors.successTint, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7 },
  doneBadgeText: { color: colors.success, fontSize: 15, fontWeight: "800" },
  doneSummary: { gap: 2 },
  doneTitle: { color: colors.text, fontSize: 18, fontWeight: "700" },
  sheetWrap: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(30,22,17,0.38)" },
  sheet: {
    backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingTop: 8, paddingHorizontal: 18, maxHeight: "82%",
  },
  sheetGrip: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 10 },
  sheetHead: { gap: 3, paddingBottom: 12 },
  sheetTitle: { color: colors.text, fontSize: 20, fontWeight: "800", letterSpacing: -0.5 },
  sheetMeta: { color: colors.muted, fontSize: 13 },
  sheetList: { flexGrow: 0 },
  sheetRow: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  sheetDivider: { borderTopWidth: 1, borderColor: colors.border },
  sheetRowText: { flex: 1, color: colors.text, fontSize: 16, fontWeight: "700" },
  sheetClose: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 4 },
  sheetCloseText: { color: colors.muted, fontSize: 15, fontWeight: "700" },
});
