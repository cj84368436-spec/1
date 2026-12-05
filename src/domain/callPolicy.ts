import { isRunaway } from "./state";
import { Data, DopamineLoan, LoanTick, NotificationSettings, Task } from "./types";

export function quietAt(settings: NotificationSettings, at: number) {
  const date = new Date(at);
  const minute = date.getHours() * 60 + date.getMinutes();
  const { quietStart: start, quietEnd: end } = settings;
  return start <= end ? minute >= start && minute < end : minute >= start || minute < end;
}

export function automaticCallsEnabled(data: Data, task: Task) {
  return !task.callsMuted && !task.completion && !isRunaway(data, task.character);
}

/** 등록·마감 변경 당시 이미 10분 이내라면 최초 예약 시각을 고정한다. */
export function deadlineCallAt(task: Task) {
  const standard = task.due - 600000;
  const changed = task.deadlineChangedAt ?? task.createdAt;
  const reminder = standard <= changed ? Math.min(changed + 5000, task.due) : standard;
  return Math.max(reminder, task.deferredUntil ?? 0);
}

export interface CallOccurrence {
  kind: "deadline" | "snooze" | "loan";
  key: string;
  at: number;
  expires: number;
  task: Task;
  loan?: DopamineLoan;
  tick?: LoanTick;
}

export function loanCallExpires(task: Task, tick: LoanTick) {
  return Math.max(task.due, tick.at + 600000);
}

export function occurrences(data: Data): CallOccurrence[] {
  const result: CallOccurrence[] = [];
  for (const task of data.tasks) {
    const at = deadlineCallAt(task);
    result.push({
      kind: "deadline", key: JSON.stringify(["deadline", task.id, task.character, task.due, at]),
      at, task, expires: task.due,
    });
    if (task.snooze) {
      const snoozeAt = Math.max(task.snooze.at, task.deferredUntil ?? 0);
      // 기존에 전달한 스누즈의 기록과 잠금화면 알림도 같은 회차로 식별한다.
      const key = snoozeAt === at ? ["snooze", task.id, task.character, snoozeAt]
        : ["deadline", task.id, task.character, task.due, snoozeAt];
      result.push({
        kind: "snooze", key: JSON.stringify(key),
        at: snoozeAt, task, expires: snoozeAt + 600000,
      });
    }
  }
  for (const loan of data.loans) {
    const task = data.tasks.find(t => t.id === loan.taskId);
    if (!task) continue;
    for (const tick of loan.ticks) result.push({
      kind: "loan", key: JSON.stringify(["loan", loan.id, tick.id]), at: tick.at,
      expires: loanCallExpires(task, tick), task, loan, tick,
    });
  }
  return result.sort((a, b) => a.at - b.at || a.key.localeCompare(b.key));
}

export function eligible(data: Data, c: CallOccurrence, now: number) {
  if (!automaticCallsEnabled(data, c.task) || quietAt(data.settings, c.at) || c.expires < now) return false;
  if (c.tick) return !c.tick.doneAt && !c.loan?.closedAt && !isRunaway(data, c.loan!.characterId);
  // 같은 시각의 대출 이자와 일반 마감 전화가 두 번 울리지 않도록 이자를 우선한다.
  const overlapsInterest = data.loans.some(loan =>
    loan.taskId === c.task.id && loan.ticks.some(tick => tick.at === c.at));
  if (overlapsInterest) return false;
  return c.kind === "snooze" || (!c.task.called && c.at !== c.task.snooze?.at);
}

/** Reserve the earliest eligible calls per local calendar day, including calls already delivered. */
export function plannedCalls(data: Data, now: number) {
  const days = new Map<string, number>();
  const seen = new Set<string>();
  for (const entry of data.callHistory) {
    seen.add(entry.key);
    const day = new Date(entry.at).toDateString();
    days.set(day, (days.get(day) ?? 0) + 1);
  }
  return occurrences(data).filter(c => {
    if (seen.has(c.key) || !eligible(data, c, now)) return false;
    const at = Math.max(c.at, now);
    if (quietAt(data.settings, at)) return false;
    const day = new Date(at).toDateString();
    const used = days.get(day) ?? 0;
    if (data.settings.dailyLimit !== null && used >= data.settings.dailyLimit) return false;
    days.set(day, used + 1);
    return true;
  });
}
