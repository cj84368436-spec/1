import { useRef, useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { useData, update, snapshot } from "../../src/services/store";
import {
  borrowRefusalText,
  canBorrow,
  loanForTask,
  loanMinutes,
  loanTickMinutes,
  runningLoan,
  takeLoan,
} from "../../src/domain/loans";
import { characterInfo } from "../../src/content/characters";
import { weekRange } from "../../src/domain/rules";
import { CharacterAvatar } from "../../src/features/CharacterAvatar";
import { cancel, loanInterest, remind } from "../../src/services/notifications";
import {
  Button,
  Card,
  Label,
  Missing,
  Page,
  Title,
  failure,
  goBack,
  useClock,
  useTask,
} from "../../src/features/ui";

const time = (ms: number) =>
  new Date(ms).toLocaleTimeString("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
  });

export default function Loan() {
  const task = useTask(),
    data = useData(),
    now = useClock(),
    [busy, setBusy] = useState(false),
    [taken, setTaken] = useState<number | null>(null);
  const action = useRef<string | null>(null);
  if (!task) return <Missing />;

  const borrow = canBorrow(data, task, now);
  const running = runningLoan(data, now);
  const mine = loanForTask(data, task.id);
  const active = mine && !mine.closedAt && mine.returnAt > now ? mine : null;
  const info = characterInfo(data, task.character);
  const { start, end } = weekRange(now);
  const debt = data.loans
    .filter((l) => l.takenAt >= start && l.takenAt < end)
    .reduce((sum, l) => sum + l.principalMinutes, 0);

  async function accept() {
    if (!task || busy || !borrow.ok) return;
    setBusy(true);
    const taskId = task.id;
    const old = task.notification;
    const actionId =
      action.current ??
      (action.current = `loan:${taskId}:${task.due}:${Date.now()}`);
    try {
      await update((d) => takeLoan(d, taskId, Date.now(), actionId));
      const saved = snapshot();
      const loan = loanForTask(saved, taskId);
      if (!loan || loan.closedAt) throw new Error("대출이 만들어지지 않았어요");
      const deferred = { ...task, deferredUntil: loan.returnAt };
      void cancel(old).catch(() => {});
      const notification = await remind(saved, deferred).catch(() => undefined);
      if (notification)
        await update((d) => ({
          ...d,
          tasks: d.tasks.map((t) =>
            t.id === taskId ? { ...t, notification } : t,
          ),
        }));
      for (const tick of loan.ticks) {
        const id = await loanInterest(saved, deferred, loan, tick).catch(
          () => undefined,
        );
        if (!id) continue;
        await update((d) => ({
          ...d,
          loans: d.loans.map((l) =>
            l.id === loan.id
              ? {
                  ...l,
                  ticks: l.ticks.map((x) =>
                    x.id === tick.id ? { ...x, notification: id } : x,
                  ),
                }
              : l,
          ),
        }));
      }
      setTaken(loan.returnAt);
    } catch {
      failure();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page tone="#F6E2D6">
      <Label>{task.title}</Label>
      <Title>도파민 사채</Title>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <CharacterAvatar info={info} stage="urgent" size={56} />
          <Label>
            {info.name} · 마감 {time(task.due)}
          </Label>
        </View>
        {taken ? (
          <>
            <Text style={{ fontSize: 26, fontWeight: "800" }}>
              {time(taken)}에 복귀하세요
            </Text>
            <Label>
              복귀 직후와 {loanTickMinutes}분 뒤, 두 번 재촉이 와요. 마감 시각은
              그대로예요.
            </Label>
            <Button title="홈으로" onPress={() => router.dismissTo("/home")} />
          </>
        ) : active ? (
          <>
            <Text style={{ fontSize: 24, fontWeight: "800" }}>
              {time(active.returnAt)}까지 빌린 상태예요
            </Text>
            <Label>
              남은 시간 {Math.max(0, Math.ceil((active.returnAt - now) / 60000))}분 ·
              빌린 {active.principalMinutes}분
            </Label>
            <Label>복귀하면 이자를 두 번 받아요. 지금은 조용히 기다릴게요.</Label>
            <Button secondary title="돌아가기" onPress={goBack} />
          </>
        ) : (
          <>
            <Label>
              {loanMinutes}분만 딴짓을 빌려줄게요. 그동안 이 할 일의 전화와 마감
              알림은 조용해져요.
            </Label>
            <Label>
              대신 마감 시각은 그대로고, 복귀 직후 1회·{loanTickMinutes}분 뒤 1회,
              회당 두 줄로 이자를 받아요.
            </Label>
            <Label>이번 주 딴짓 빚: {debt}분</Label>
            {borrow.ok ? (
              <Button
                title={busy ? "빌리는 중…" : "15분만 빌리기"}
                disabled={busy}
                onPress={() => void accept()}
              />
            ) : (
              <Label>{borrowRefusalText(borrow.reason)}</Label>
            )}
            {!borrow.ok && running && running.taskId === task.id && (
              <Label>이미 이 할 일로 빌렸어요. 복귀 시각까지 기다려 주세요.</Label>
            )}
            <Button secondary title="그냥 하기" onPress={goBack} />
          </>
        )}
      </Card>
      <Label>
        빌린 15분은 이번 주 성적표의 '딴짓 빚'에 남아요. 갚는 방법은 하나뿐이에요.
        지금 하는 것.
      </Label>
    </Page>
  );
}
