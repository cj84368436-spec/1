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
  return !t.completion && !t.called && t.due >= now && t.due - now <= 600000;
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
  return {
    ...data,
    tasks: data.tasks.map((t) =>
      t.id === id ? { ...t, completion: { at: now, proof } } : t,
    ),
    sessions: data.sessions.map((s) =>
      s.taskId === id && s.status === "running"
        ? { ...s, status: s.end <= now ? "finished" : "cancelled" }
        : s,
    ),
  };
}
/** 완료 취소 — 실수로 완료한 일을 되돌린다. 완료 기록만 지우고 할 일은 남긴다. */
export function uncomplete(data: Data, id: string): Data {
  const task = data.tasks.find((t) => t.id === id);
  if (!task?.completion) return data;
  return {
    ...data,
    tasks: data.tasks.map((t) => {
      if (t.id !== id) return t;
      const { completion: _done, ...rest } = t;
      return rest;
    }),
  };
}
/** 할 일 삭제 — 오타 난 할 일과 그 집중 세션 기록을 함께 지운다. */
export function remove(data: Data, id: string): Data {
  const tasks = data.tasks.filter((t) => t.id !== id);
  if (tasks.length === data.tasks.length) return data;
  return {
    ...data,
    tasks,
    sessions: data.sessions.filter((s) => s.taskId !== id),
  };
}
export function weekReport(tasks: Task[], now: number) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const result = { achieved: 0, failed: 0, pending: 0, late: 0 };
  for (const t of tasks) {
    if (t.due < +start || t.due >= +end) continue;
    if (t.completion && t.completion.at <= t.due) result.achieved++;
    else if (t.completion || t.due < now) {
      // 지각 완료는 실패에 포함하되 late로 따로 센다.
      result.failed++;
      if (t.completion) result.late++;
    } else result.pending++;
  }
  return result;
}
