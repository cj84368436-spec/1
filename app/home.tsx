import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { File } from "expo-file-system";
import { useData, update } from "../src/services/store";
import { dayLabel, remove, stage, uncomplete } from "../src/domain/rules";
import { characterInfo } from "../src/content/characters";
import { line, linesFor } from "../src/content/select";
import { idleLines } from "../src/content/lines";
import { CharacterAvatar } from "../src/features/CharacterAvatar";
import { WalkingCharacterStage } from "../src/features/WalkingCharacterStage";
import { cancel } from "../src/services/notifications";
import { Task } from "../src/domain/types";
import { canBorrow, runningLoan } from "../src/domain/loans";
import { isRunaway, runawayCharacters } from "../src/domain/state";
import { activeMission } from "../src/domain/missions";
import { needsReassign } from "../src/domain/entitlements";
import { gracePeriod } from "../src/domain/deadlines";
import { deadlineStreak } from "../src/domain/routines";
import { syncCallSchedule } from "../src/services/callSchedule";
import { farewellFor } from "../src/content/missions";
import {
  Button,
  Card,
  Label,
  Page,
  Title,
  failure,
  ink,
  row,
  useClock,
} from "../src/features/ui";

const moods = {
  calm: ["평온", "#DEEEE2"],
  urgent: ["조급", "#FFEBBD"],
  frenzy: ["광기", "#FFD8CC"],
};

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
  const data = useData(),
    now = useClock(),
    [showDone, setShowDone] = useState(false);
  const [expandedId, setExpandedId] = useState<string>();
  const tasks = data.tasks
    .filter((t) => !t.completion)
    .sort((a, b) => a.due - b.due);
  const done = data.tasks
    .filter((t) => t.completion)
    .sort((a, b) => b.completion!.at - a.completion!.at);
  const running = data.sessions.find(s => s.status === "running" && s.end > now);
  const first = tasks.find(t => t.id === running?.taskId) ?? tasks[0];
  const [showOthers, setShowOthers] = useState(false);
  const visibleTasks = first ? [first, ...(showOthers ? tasks.filter(t => t !== first) : [])] : [];
  const resumeFirst = first && data.sessions.some(s => s.taskId === first.id && s.status !== "cancelled");
  const runaways = runawayCharacters(data);
  // 대표 할 일의 담당을 무대에 세우고 가출 중이면 빈자리를 보여 준다.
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

  const drop = (t: Task) =>
    Alert.alert(
      "할 일을 지울까요?",
      `"${t.title}" 을(를) 지우면 그 집중·완료·대출 기록도 함께 사라져요.`,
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
      `"${t.title}" 을(를) 다시 할 일로 되돌려요. 이미 남긴 인증은 지워져요.`,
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

  return (
    <Page tone={first ? moods[stage(first.due, now)][1] : undefined}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <View>
          <Title>내 할 일</Title>
          <Label>연속 {streak}일 마감 지킴</Label>
        </View>
        <Button secondary title="설정" onPress={() => router.push("/settings")} />
      </View>
      <WalkingCharacterStage
        info={roam}
        stage={roamStage}
        mode={roamRunaway ? "runaway" : roamTask ? "walk" : "idle"}
        roasts={roamRoasts}
      />
      {!first && (
        <Card>
          <Label>남은 할 일이 없어요. 새 할 일을 등록해 보세요.</Label>
          <View style={row}>
            <Button title="＋ 할 일 등록" onPress={() => router.push("/tasks/new")} />
            <Button secondary title="오늘 반복" onPress={() => router.push({
              pathname: "/tasks/new", params: { repeat: "daily" },
            })} />
          </View>
        </Card>
      )}

      {visibleTasks.map((t) => {
        const s = stage(t.due, now);
        const info = characterInfo(data, t.character);
        const mins = Math.ceil(Math.abs(t.due - now) / 60000);
        const expanded = expandedId === t.id;
        const expired = needsReassign(data, t, now);
        const canCall = !t.completion && !expired;
        const proofPrimary = !canCall || t.due < now;
        const primary = proofPrimary
          ? { title: "완료 인증", path: "/proof/" }
          : { title: "지금 채찍질", path: "/call/" };
        return (
          <Card key={t.id}>
            {t === first && <Label>지금 할 일</Label>}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={{ flex: 1, color: ink, fontSize: 23, fontWeight: "800" }}>{t.title}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.title + " 더보기"}
                accessibilityState={{ expanded }}
                onPress={() => setExpandedId(expanded ? undefined : t.id)}
                style={({ pressed }) => ({
                  minWidth: 46, minHeight: 46, alignItems: "center", justifyContent: "center",
                  borderRadius: 14, backgroundColor: pressed ? "#D5DFD6" : "#EDF1EC",
                })}
              >
                <Text style={{ color: ink, fontSize: 22 }}>⋯</Text>
              </Pressable>
            </View>
            <Text style={{ color: ink, fontSize: 15, lineHeight: 21 }}>
              {dayLabel(t.due, now) === "D-Day" ? "오늘" : new Date(t.due).toLocaleDateString("ko-KR",{month:"short",day:"numeric"})} {new Date(t.due).toLocaleTimeString("ko-KR",{hour:"2-digit",minute:"2-digit",hour12:false})} · {mins}분 {t.due >= now ? "남음" : "초과"}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <CharacterAvatar info={info} stage={s} size={32} />
              <Label>{t.category} · {info.name} · {moods[s][0]}</Label>
            </View>
            {(t.deferredUntil ?? 0) > now && (
              <Label>딴짓 빌림 · {deadlineTime.format(t.deferredUntil!)}에 복귀</Label>
            )}
            {expired && <Label>{info.name} 사용 권한이 끝났어요. 담당을 바꿔서 이어가세요.</Label>}
            {t === first ? <Button title={resumeFirst ? "집중 이어서" : "2분 시작"} onPress={() =>
              resumeFirst ? router.push("/focus/" + t.id)
                : router.push({ pathname: "/focus/[taskId]", params: { taskId: t.id, start: "quick" } })
            } /> : <Button title={primary.title} onPress={() => router.push(primary.path + t.id)} />}
            {expanded && (
              <View style={{ gap: 10 }}>
                <Label>{line(info.tone, s, t.createdAt, info.tone)}</Label>
                <View style={row}>
                  {canCall && <Button secondary title={t === first ? "지금 채찍질" : "전화 걸기"} onPress={() => router.push("/call/" + t.id)} />}
                  {expired && <Button secondary title="담당 변경" onPress={() => router.push("/assign/" + t.id)} />}
                  <Button secondary title="집중 타이머" onPress={() => router.push("/focus/" + t.id)} />
                  {(t === first || !proofPrimary) && <Button secondary title="완료 인증" onPress={() => router.push("/proof/" + t.id)} />}
                  <Button secondary title="변명 변기통" onPress={() => router.push({
                    pathname: "/excuse/[taskId]", params: { taskId: t.id },
                  })} />
                  {canBorrow(data, t, now).ok && (
                    <Button secondary title="15분만 딴짓 빌리기" onPress={() => router.push({
                      pathname: "/loan/[taskId]", params: { taskId: t.id },
                    })} />
                  )}
                  <Button secondary title="할 일 수정" onPress={() => router.push({
                    pathname: "/tasks/new", params: { taskId: t.id },
                  })} />
                  <Button secondary title="이 할 일 지우기" onPress={() => drop(t)} />
                </View>
              </View>
            )}
          </Card>
        );
      })}

      {first && <View style={row}>
        {tasks.length > 1 && <Button secondary title={showOthers ? "다른 할 일 접기" : `다른 할 일 ${tasks.length - 1}건 보기`}
          onPress={() => setShowOthers(v => !v)} />}
        <Button secondary title="＋ 할 일 등록" onPress={() => router.push("/tasks/new")} />
      </View>}
      <Label>기기 알림을 켜면 잠금화면에 마감 알림이 와요. 누르면 앱 안에서 캐릭터 전화를 받아요.</Label>

      {missing.map((state) => (
        <Card key={"missing-" + state.characterId} tone="#FCEFD8">
          <Label>{characterInfo(data, state.characterId).name} · 잠시 자리 비움</Label>
          <Label>가출 전 24시간 유예 중이에요. {deadlineTime.format(state.missingSince! + gracePeriod)}까지 담당 할 일을 기한 내에 완료해 주세요.</Label>
        </Card>
      ))}

      {loan && loanTask && (
        <Card tone="#F6D7C8">
          <Label>도파민 사채 진행 중</Label>
          <Text style={{ fontSize: 20, fontWeight: "800" }}>
            {new Date(loan.returnAt).toLocaleTimeString("ko-KR", {
              hour: "2-digit",
              minute: "2-digit",
            })}
            에 복귀
          </Text>
          <Label>
            빌린 15분 · {loanTask.title} · 복귀 직후와 5분 뒤에 이자를 받아요.
          </Label>
        </Card>
      )}

      {runaways.map((state) => {
        const info = characterInfo(data, state.characterId);
        const mission = activeMission(data, state.characterId);
        return (
          <Card key={"runaway-" + state.characterId} tone="#E6E6E6">
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 16,
                  borderWidth: 2,
                  borderStyle: "dashed",
                  borderColor: "#9A9A9A",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ fontSize: 20, color: "#8A8A8A" }}>빈자리</Text>
              </View>
              <Label>{info.name}이(가) 나갔어요</Label>
            </View>
            <Text style={{ fontSize: 17, lineHeight: 25 }}>
              {farewellFor(info)}
            </Text>
            <Label>
              {mission
                ? "복귀 미션: " + mission.title
                : "작은 미션 하나만 인증하면 돌아와요."}
            </Label>
            <Button
              title={mission ? "복귀 미션 인증하기" : "복귀 미션 고르기"}
              onPress={() =>
                router.push({
                  pathname: "/mission/[characterId]",
                  params: { characterId: state.characterId },
                })
              }
            />
          </Card>
        );
      })}

      <Card>
        <Button
          secondary
          title={showDone ? "완료한 일 접기" : "완료한 일 " + done.length + "건 보기"}
          onPress={() => setShowDone((v) => !v)}
        />
        {showDone && done.length === 0 && <Label>아직 완료한 일이 없어요.</Label>}
        {showDone &&
          done.map((t) => (
            <View key={t.id} style={{ gap: 6, paddingTop: 4 }}>
              <Label>
                {t.completion!.at > t.due ? "지각 완료" : "완료"}　·　
                {deadlineTime.format(t.completion!.at)}
              </Label>
              <Text style={{ fontSize: 18, fontWeight: "700" }}>{t.title}</Text>
              <View style={row}>
                <Button
                  secondary
                  title="내 인증 보기"
                  onPress={() =>
                    router.push({ pathname: "/report", params: { taskId: t.id } })
                  }
                />
                <Button secondary title="완료 취소" onPress={() => undo(t)} />
              </View>
            </View>
          ))}
      </Card>
      <View style={row}>
        <Button secondary title="게으름 성적표" onPress={() => router.push("/report")} />
        <Button secondary title="스토어" onPress={() => router.push("/store")} />
      </View>
    </Page>
  );
}
