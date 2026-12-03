import type { Task } from "./types";

const calendarDay = (time: number) => {
  const day = new Date(time);
  return Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 86400000;
};

/** 기한 내 완료한 현지 날짜를 센다. 오늘이 끝나기 전까지 어제의 기록을 유지한다. */
export function deadlineStreak(tasks: Task[], now: number) {
  const days = new Set<number>();
  for (const task of tasks) {
    const at = task.completion?.at;
    if (at !== undefined && at <= task.due && at <= now)
      days.add(calendarDay(at));
  }
  let cursor = calendarDay(now);
  if (!days.has(cursor)) cursor--;
  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor--;
  }
  return streak;
}

/** 완료가 늦어진 경우 지난 회차를 쌓지 않고 원래 요일·시각의 다음 회차를 만든다. */
export function nextOccurrence(task: Task, now: number): Task | undefined {
  if (task.repeat === "none") return;
  const period = task.repeat === "daily" ? 1 : 7;
  const daysSince = Math.max(0, calendarDay(now) - calendarDay(task.due));
  const next = new Date(task.due);
  next.setDate(
    next.getDate() + period * Math.max(1, Math.floor(daysSince / period)),
  );
  if (+next <= now) next.setDate(next.getDate() + period);
  const seriesId = task.seriesId ?? task.id;
  return {
    id: seriesId + "~" + Number(next),
    previousOccurrenceId: task.id,
    seriesId,
    title: task.title,
    category: task.category,
    character: task.character,
    createdAt: now,
    due: +next,
    repeat: task.repeat,
    callsMuted: task.callsMuted,
  };
}
