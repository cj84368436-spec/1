import { deadlineCallAt, loanCallExpires } from "./callPolicy";
import { gracePeriod } from "./deadlines";
import { runningLoan } from "./loans";
import { nextOccurrence } from "./routines";
import { Data, Proof, Stage, Task } from "./types";

export function stage(due: number, now: number): Stage {
  const hours = (due - now) / 3600000;
  return hours <= 1 ? "frenzy" : hours <= 24 ? "urgent" : "calm";
}
export function dayLabel(due: number, now: number) {
  const day = (ms: number) => {
    const d = new Date(ms);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  };
  const delta = (day(due) - day(now)) / 86400000;
  return delta === 0 ? "D-Day" : delta > 0 ? "D-" + delta : "D+" + -delta;
}
export function shouldCall(t: Task, now: number) {
  return !t.completion && !t.called && t.due >= now && now >= deadlineCallAt(t);
}
export function complete(
  data: Data,
  id: string,
  proof: Proof,
  now: number,
): Data {
  const task = data.tasks.find((t) => t.id === id);
  if (!task || task.completion) return data;
  if (
    proof.kind === "focus" &&
    !data.sessions.some(
      (s) =>
        s.id === proof.sessionId &&
        s.taskId === id &&
        s.end <= now &&
        s.status !== "cancelled",
    )
  )
    return data;
  // 기한 안에 완료해 잠적을 풀어 준 캐릭터는, 완료를 취소하면 되돌릴 수 있게 원래 상태를 남긴다.
  const forgiven = data.characterStates.find(s =>
    s.characterId === task.character && s.missingSince !== undefined &&
    now < s.missingSince + gracePeriod && now <= task.due);
  const tasks = data.tasks.map(t => t.id === id
    ? {
        ...t, deferredUntil: undefined, snooze: undefined,
        completion: {
          at: now, proof,
          ...(forgiven
            ? { restored: { failures: forgiven.failures, missingSince: forgiven.missingSince } }
            : {}),
        },
      }
    : t);
  if (!tasks.some(t => t.previousOccurrenceId === id)) {
    const next = nextOccurrence(task, now);
    if (next) tasks.push(next);
  }
  return {
    ...data, tasks,
    characterStates: data.characterStates.map(s =>
      s === forgiven ? { ...s, missingSince: undefined, failures: 0 } : s),
    sessions: data.sessions.map((s) =>
      s.taskId === id && s.status === "running"
        ? { ...s, status: s.end <= now ? "finished" : "cancelled" }
        : s,
    ),
    loans: data.loans.map((l) =>
      l.taskId === id && !l.closedAt
        ? { ...l, closedAt: now, closedReason: "task_done" as const }
        : l,
    ),
  };
}
/** 이번 완료로 닫힌 대출만 기존 복귀 시각·이자 회차로 되돌린다. */
export function uncomplete(data: Data, id: string, now = Date.now()): Data {
  const task = data.tasks.find(t => t.id === id);
  if (!task?.completion) return data;
  const completedAt = task.completion.at;
  const activeLoan = runningLoan(data, now);
  let deferredUntil: number | undefined;
  const loans = data.loans.map(loan => {
    if (loan.taskId !== id || loan.closedReason !== "task_done" || loan.closedAt !== completedAt) return loan;
    // 재촉 기한이 모두 지났거나 이후 대출의 휴식 시간과 겹치면 다시 열지 않는다.
    const outstanding = loan.ticks.some(tick => tick.doneAt === undefined && now <= loanCallExpires(task, tick));
    if (!outstanding || (activeLoan && loan.returnAt > now))
      return { ...loan, closedReason: "cancelled" as const };
    if (loan.returnAt > now) deferredUntil = loan.returnAt;
    const { closedAt, closedReason, ...reopened } = loan;
    return { ...reopened, ticks: loan.ticks.map(({ notification, ...tick }) => tick) };
  });
  const restored = task.completion.restored;
  return {
    ...data,
    loans,
    // 완료가 미뤄 두었던 마감 판정·캐릭터 상태를 함께 되돌린다(성적표와 가출 판정이 어긋나지 않게).
    outcomes: data.outcomes.map(o =>
      o.taskId === id && o.result === "achieved"
        ? { ...o, result: "missed" as const, at: now, completedAt: undefined }
        : o),
    characterStates: restored
      ? data.characterStates.map(s => s.characterId === task.character
        ? { ...s, failures: restored.failures, missingSince: restored.missingSince }
        : s)
      : data.characterStates,
    tasks: data.tasks.map(t => {
      if (t.id !== id) return t;
      const { completion, ...rest } = t;
      return { ...rest, deferredUntil };
    }),
  };
}
/** 할 일 삭제 — 오타 난 할 일과 그 집중·대출·마감 기록을 함께 지운다. */
export function remove(data: Data, id: string): Data {
  const tasks = data.tasks.filter((t) => t.id !== id);
  if (tasks.length === data.tasks.length) return data;
  return {
    ...data,
    tasks,
    sessions: data.sessions.filter((s) => s.taskId !== id),
    loans: data.loans.filter((l) => l.taskId !== id),
    outcomes: data.outcomes.filter((o) => o.taskId !== id),
    events: data.events.filter((e) => e.taskId !== id),
  };
}
/** 이번 주 마감의 달성·실패·진행 중. 지각 완료는 실패에 포함하고 late로 따로 센다. */
export function weekRange(now: number) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return { start: +start, end: +end };
}
export function weekReport(tasks: Task[], now: number) {
  const { start, end } = weekRange(now);
  const result = { achieved: 0, failed: 0, pending: 0, late: 0 };
  for (const t of tasks) {
    if (t.due < start || t.due >= end) continue;
    if (t.completion && t.completion.at <= t.due) result.achieved++;
    else if (t.completion || t.due < now) {
      // 지각 완료는 실패에 포함하되 late로 따로 센다.
      result.failed++;
      if (t.completion) result.late++;
    } else result.pending++;
  }
  return result;
}
