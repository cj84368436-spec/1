import { AppDataV2, DopamineLoan, LoanTick, Task } from "./types";
import { recordEvent } from "./state";

/** 빌리는 시간 — 설계안의 15분. */
export const loanMinutes = 15;
/** 복귀 직후 첫 재촉과 두 번째 재촉 사이(분). */
export const loanTickMinutes = 5;

export type BorrowRefusal = "completed" | "too_soon" | "running";

export function isRunning(loan: DopamineLoan, now: number) {
  return !loan.closedAt && loan.returnAt > now;
}

/** 지금 진행 중인 대출(복귀 전). 한 번에 하나만 빌릴 수 있다. */
export function runningLoan(data: AppDataV2, now: number) {
  return data.loans.find((l) => isRunning(l, now));
}

export function loanForTask(data: AppDataV2, taskId: string) {
  return data.loans
    .filter((l) => l.taskId === taskId)
    .sort((a, b) => b.takenAt - a.takenAt)[0];
}

/**
 * 마감까지 15분 이상 남았고, 끝내지 않았고, 진행 중인 대출이 없을 때만 빌릴 수 있다.
 * 마감 시각은 그대로 두고 그 할 일의 자동 전화·알림만 유예한다.
 */
export function canBorrow(
  data: AppDataV2,
  task: Task | undefined,
  now: number,
): { ok: true } | { ok: false; reason: BorrowRefusal } {
  if (!task || task.completion) return { ok: false, reason: "completed" };
  if (task.due - now < loanMinutes * 60000) return { ok: false, reason: "too_soon" };
  if (runningLoan(data, now)) return { ok: false, reason: "running" };
  return { ok: true };
}

export function borrowRefusalText(reason: BorrowRefusal) {
  if (reason === "completed") return "이미 끝낸 일이에요.";
  if (reason === "too_soon")
    return `마감까지 ${loanMinutes}분도 안 남아서 빌려줄 시간이 없어요.`;
  return "이미 빌린 시간이 있어요. 먼저 갚으세요.";
}

export function interestTicks(takenAt: number, tickMinutes = loanTickMinutes) {
  const returnAt = takenAt + loanMinutes * 60000;
  const ticks: LoanTick[] = [
    { id: "first", at: returnAt },
    { id: "second", at: returnAt + tickMinutes * 60000 },
  ];
  return { returnAt, ticks };
}

/** 대출 수락 — 대출 기록과 그 할 일의 유예를 함께 만든다. 같은 actionId면 한 번만. */
export function takeLoan(
  data: AppDataV2,
  taskId: string,
  now: number,
  actionId: string,
): AppDataV2 {
  const task = data.tasks.find((t) => t.id === taskId);
  if (!canBorrow(data, task, now).ok || !task) return data;
  if (data.loans.some((l) => l.actionId === actionId)) return data;
  const { returnAt, ticks } = interestTicks(now);
  const loan: DopamineLoan = {
    id: `loan:${taskId}:${now}`,
    taskId,
    characterId: task.character,
    actionId,
    takenAt: now,
    returnAt,
    principalMinutes: loanMinutes,
    tickMinutes: loanTickMinutes,
    ticks,
  };
  const withLoan = {
    ...data,
    loans: [...data.loans, loan],
    tasks: data.tasks.map((t) =>
      t.id === taskId
        ? { ...t, deferredUntil: returnAt, called: false }
        : t,
    ),
  };
  return recordEvent(withLoan, {
    actionId,
    kind: "loan_taken",
    at: now,
    taskId,
    characterId: task.character,
    source: "loan",
  });
}

/** 복귀 시각이 지난 뒤 아직 전달하지 않은 이자 재촉. */
export function dueTicks(data: AppDataV2, now: number) {
  const due: { loan: DopamineLoan; tick: LoanTick }[] = [];
  for (const loan of data.loans) {
    if (loan.closedAt) continue;
    for (const tick of loan.ticks)
      if (!tick.doneAt && tick.at <= now) due.push({ loan, tick });
  }
  return due.sort((a, b) => a.tick.at - b.tick.at);
}

/** 이자 재촉 하나를 전달한 것으로 표시. 둘 다 끝나면 대출을 갚은 것으로 닫는다. */
export function markTickDone(
  data: AppDataV2,
  loanId: string,
  tickId: LoanTick["id"],
  now: number,
): AppDataV2 {
  const loans = data.loans.map((loan) => {
    if (loan.id !== loanId) return loan;
    const ticks = loan.ticks.map((tick) =>
      tick.id === tickId && !tick.doneAt ? { ...tick, doneAt: now } : tick,
    );
    const allDone = ticks.every((tick) => tick.doneAt);
    return allDone && !loan.closedAt
      ? { ...loan, ticks, closedAt: now, closedReason: "repaid" as const }
      : { ...loan, ticks };
  });
  return { ...data, loans };
}

export function closeLoan(
  data: AppDataV2,
  loanId: string,
  reason: NonNullable<DopamineLoan["closedReason"]>,
  now: number,
): AppDataV2 {
  return {
    ...data,
    loans: data.loans.map((l) =>
      l.id === loanId && !l.closedAt
        ? { ...l, closedAt: now, closedReason: reason }
        : l,
    ),
  };
}

/** 이번 주에 빌린 딴짓 시간(분).*/
export function borrowedMinutes(data: AppDataV2, start: number, end: number) {
  return data.loans
    .filter((l) => l.takenAt >= start && l.takenAt < end)
    .reduce((sum, l) => sum + l.principalMinutes, 0);
}

export function remainingDebtMinutes(data: AppDataV2, now: number) {
  return data.loans
    .filter((l) => !l.closedAt && l.returnAt > now)
    .reduce((sum, l) => sum + l.principalMinutes, 0);
}
