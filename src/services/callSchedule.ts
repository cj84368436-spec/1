import { automaticCallsEnabled, CallOccurrence, deadlineCallAt, occurrences, plannedCalls, quietAt } from "../domain/callPolicy";
import { markTickDone } from "../domain/loans";
import { Data } from "../domain/types";
import { cancel, focusDone, loanInterest, nativePermissionGranted, pendingNotifications, remind } from "./notifications";
import { snapshot, update } from "./store";

function finish(data: Data, call: CallOccurrence, at: number): Data {
  let next = data;
  if (call.loan && call.tick) next = markTickDone(data, call.loan.id, call.tick.id, at);
  else if (call.kind === "deadline") {
    next = { ...data, tasks: data.tasks.map(t => t.id === call.task.id ? { ...t, called: true } : t) };
  }
  const cutoff = new Date(at);
  cutoff.setDate(cutoff.getDate() - 2);
  return { ...next, callHistory: [
    ...next.callHistory.filter(h => h.at >= +cutoff && h.key !== call.key),
    { key: call.key, at },
  ] };
}

/** Native requests that became due while JS was asleep count even if the user dismissed the banner. */
export async function accountBackgroundCalls(since: number, now: number) {
  await update(data => {
    let next = data;
    for (const c of occurrences(data)) {
      if (c.at < since || c.at > now || data.callHistory.some(h => h.key === c.key)) continue;
      const reserved = c.kind === "snooze" ? c.task.snooze?.notification
        : c.tick ? !c.tick.doneAt && c.tick.notification : !c.task.called && c.task.notification;
      if (!reserved) continue;
      next = finish(next, c, c.at);
    }
    return next;
  });
}

export async function claimForegroundCall(now: number, canShow: () => boolean) {
  let claimed: CallOccurrence | undefined;
  await update(data => {
    if (!canShow()) return data;
    const c = plannedCalls(data, now).find(candidate => candidate.at <= now);
    if (!c) return data;
    claimed = c;
    return finish(data, c, now);
  });
  return claimed as CallOccurrence | undefined;
}

export async function claimNotification(
  taskId: string, identifier: string, payload: Record<string, unknown>, now: number,
) {
  let allowed = false;
  await update(data => {
    const c = occurrences(data).find(item => {
      if (item.task.id !== taskId || (item.tick ? "loan" : "deadline") !== payload.kind) return false;
      if (typeof payload.occurrence === "string") return item.key === payload.occurrence;
      return (item.kind === "snooze" ? item.task.snooze?.notification : item.tick ? item.tick.notification : item.task.notification) === identifier;
    });
    if (!c || c.at > now || !automaticCallsEnabled(data, c.task) || quietAt(data.settings, now)) return data;
    // 임박 알림이 마감 직전에 도착해도 이미 전달된 알림은 눌러서 열 수 있다.
    const delivered = data.callHistory.some(h => h.key === c.key);
    if (c.expires < now) {
      if (c.kind !== "deadline" || (!delivered && identifier !== c.task.notification)) return data;
      allowed = true;
      return delivered ? data : finish(data, c, c.at);
    }
    if (delivered) {
      allowed = true;
      return data;
    }
    if (!plannedCalls(data, now).some(item => item.key === c.key)) return data;
    allowed = true;
    return finish(data, c, now);
  });
  return allowed;
}

interface Reservation {
  key: string;
  schedule(): Promise<string | undefined>;
  taskId: string;
  title?: string;
}

function reservations(data: Data, now: number) {
  if (!data.settings.enabled) return [];
  const result: Reservation[] = plannedCalls(data, now).filter(c => c.at > now || (c.kind === "deadline" && c.expires > now)).map(c => ({
    key: c.key, taskId: c.task.id, title: c.tick ? undefined : c.task.title,
    schedule: () => c.loan && c.tick ? loanInterest(data, c.task, c.loan, c.tick, c.key) : remind(data, c.task, c.key, c.kind === "snooze"),
  }));
  for (const s of data.sessions) {
    if (s.status !== "running" || s.end <= now) continue;
    const task = data.tasks.find(t => t.id === s.taskId && !t.completion);
    if (task) result.push({
      key: "focus:" + s.id, taskId: task.id, title: task.title,
      schedule: () => focusDone(data, task, s.end, s.id),
    });
  }
  return result;
}

function withNativeIds(data: Data, ids: Map<string, string>): Data {
  const taskIds = new Map<string, string>();
  const snoozeIds = new Map<string, string>();
  const tickIds = new Map<string, string>();
  for (const c of occurrences(data)) {
    const id = ids.get(c.key);
    if (!id) continue;
    if (c.loan && c.tick) tickIds.set(c.key, id);
    else if (c.kind === "snooze") snoozeIds.set(c.task.id, id);
    else taskIds.set(c.task.id, id);
  }
  const apply = <T extends { notification?: string }>(item: T, id?: string) =>
    item.notification === id ? item : { ...item, notification: id };
  const tasks = data.tasks.map(t => {
    const task = apply(t, taskIds.get(t.id));
    const snoozeNotification = snoozeIds.get(t.id);
    return !task.snooze || task.snooze.notification === snoozeNotification ? task
      : { ...task, snooze: { ...task.snooze, notification: snoozeNotification } };
  });
  const sessions = data.sessions.map(s => apply(s, ids.get("focus:" + s.id)));
  const loans = data.loans.map(l => {
    const ticks = l.ticks.map(t => apply(t, tickIds.get(JSON.stringify(["loan", l.id, t.id]))));
    return ticks.some((t, i) => t !== l.ticks[i]) ? { ...l, ticks } : l;
  });
  if (tasks.every((t,i) => t === data.tasks[i]) && sessions.every((s,i) => s === data.sessions[i]) &&
      loans.every((l,i) => l === data.loans[i])) return data;
  return { ...data, tasks, sessions, loans };
}

function sameInputs(a: Data, b: Data) {
  return a.tasks === b.tasks && a.loans === b.loans && a.sessions === b.sessions &&
    a.settings === b.settings && a.callHistory === b.callHistory && a.characterStates === b.characterStates &&
    a.customCharacters === b.customCharacters;
}

let queue = Promise.resolve();

async function reconcile() {
  // One pass normally suffices. If a task/settings edit races a native call, reconcile its result before returning.
  for (;;) {
    const data = snapshot();
    const [pending, granted] = await Promise.all([pendingNotifications(), nativePermissionGranted()]);
    const wanted = granted ? reservations(data, Date.now()) : [];
    const byKey = new Map(wanted.map(r => [r.key, r]));
    const ids = new Map<string, string>();
    for (const request of pending) {
      const payload = request.content.data;
      if (!payload || !["deadline", "loan", "focusDone", "focus"].includes(String(payload.kind))) continue;
      const key = payload.kind === "focusDone" ? "focus:" + payload.sessionId : String(payload.occurrence);
      const r = byKey.get(key);
      if (r && !ids.has(key) && r.taskId === payload.taskId &&
          (!r.title || request.content.body?.startsWith(r.title + " · "))) {
        ids.set(key, request.identifier);
      } else {
        await cancel(request.identifier);
      }
    }
    for (const r of wanted) {
      if (ids.has(r.key)) continue;
      const id = await r.schedule();
      if (id) ids.set(r.key, id);
    }
    let changed = false;
    await update(current => {
      changed = !sameInputs(data, current);
      return changed ? current : withNativeIds(current, ids);
    });
    if (!changed) return;
  }
}

export function syncCallSchedule(): Promise<void> {
  const operation = queue.then(reconcile);
  queue = operation.catch(() => {});
  return operation;
}

export async function snoozeCall(taskId: string): Promise<boolean> {
  let saved = false;
  await update(data => {
    const task = data.tasks.find(t => t.id === taskId);
    if (!task || !automaticCallsEnabled(data, task)) return data;
    const now = Date.now();
    const next = { ...data, tasks: data.tasks.map(t => t === task
      ? { ...t, called: t.called || deadlineCallAt(t) <= now, snooze: { at: now + 300000 } } : t) };
    saved = plannedCalls(next, now).some(c => c.kind === "snooze" && c.task.id === taskId);
    return saved ? next : data;
  });
  if (saved) await syncCallSchedule();
  return saved;
}
