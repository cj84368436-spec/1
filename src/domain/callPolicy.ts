import { isRunaway } from "./state";
import { Data, DopamineLoan, LoanTick, NotificationSettings, Task } from "./types";

export function quietAt(settings: NotificationSettings, at: number) {
  const date = new Date(at);
  const minute = date.getHours() * 60 + date.getMinutes();
  const { quietStart: start, quietEnd: end } = settings;
  return start <= end ? minute >= start && minute < end : minute >= start || minute < end;
}

export function callsEnabled(data: Data, task: Task) {
  return data.settings.enabled && !task.callsMuted && !task.completion && !isRunaway(data, task.character);
}

export interface CallOccurrence {
  key: string;
  at: number;
  expires: number;
  task: Task;
  loan?: DopamineLoan;
  tick?: LoanTick;
}

export function occurrences(data: Data): CallOccurrence[] {
  const result: CallOccurrence[] = [];
  for (const task of data.tasks) {
    const at = Math.max(task.snoozeAt ?? task.due - 600000, task.deferredUntil ?? 0);
    result.push({
      key: JSON.stringify(["deadline", task.id, task.character, task.due, at]),
      at, task, expires: task.snoozeAt ? Math.max(task.due, at + 600000) : task.due,
    });
  }
  for (const loan of data.loans) {
    const task = data.tasks.find(t => t.id === loan.taskId);
    if (!task) continue;
    for (const tick of loan.ticks) result.push({
      key: JSON.stringify(["loan", loan.id, tick.id]), at: tick.at,
      expires: Math.max(task.due, tick.at + 600000), task, loan, tick,
    });
  }
  return result.sort((a, b) => a.at - b.at || a.key.localeCompare(b.key));
}

export function eligible(data: Data, c: CallOccurrence, now: number) {
  if (!callsEnabled(data, c.task) || quietAt(data.settings, c.at) || c.expires < now) return false;
  if (c.tick) return !c.tick.doneAt && !c.loan?.closedAt && !isRunaway(data, c.loan!.characterId);
  // 같은 시각의 대출 이자와 일반 마감 전화가 두 번 울리지 않도록 이자를 우선한다.
  const overlapsInterest = !c.task.snoozeAt && data.loans.some(loan =>
    loan.taskId === c.task.id && loan.ticks.some(tick => tick.at === c.at));
  return !c.task.called && !overlapsInterest;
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
