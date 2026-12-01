import type { AppDataV2, CharacterId } from "./types";
import { weekRange } from "./rules";
import { borrowedMinutes } from "./loans";
import { characterInfo } from "../content/characters";
import { WeekBand, weekBand, weeklyComment } from "../content/weekly";

export interface WeeklyMetrics {
  achieved: number;
  failed: number;
  late: number;
  pending: number;
  /** 기한 내 달성 ÷ (달성 + 실패). 분모가 0이면 null = "집계 전". */
  achievementRate: number | null;
  /** 명시적으로 미루기·대출을 고른 횟수(한 행동은 한 번). */
  postponed: number;
  /** 가짜 전화를 거절한 횟수. */
  declined: number;
  /** 집중 중 실제 백그라운드 이탈 횟수. */
  escapes: number;
  /** 이번 주에 빌린 딴짓 시간(분). */
  loanDebtMinutes: number;
  runaways: number;
  character: {
    id: CharacterId;
    name: string;
    band: WeekBand;
    comment: string;
  } | null;
}

const inWeek = (at: number, start: number, end: number) =>
  at >= start && at < end;

/**
 * 주간 성적표 지표. 같은 행동을 여러 화면이 각자 세지 않도록
 * 모든 숫자를 저장된 행동 기록·세션·대출에서 한 번에 계산한다.
 */
export function weeklyMetrics(data: AppDataV2, now: number): WeeklyMetrics {
  const { start, end } = weekRange(now);
  const weekTasks = data.tasks.filter((t) => inWeek(t.due, start, end));
  const achieved = weekTasks.filter(
    (t) => t.completion && t.completion.at <= t.due,
  ).length;
  const settled = weekTasks.filter(
    (t) => (t.completion && t.completion.at > t.due) || (!t.completion && t.due < now),
  ).length;
  const late = weekTasks.filter(
    (t) => t.completion && t.completion.at > t.due,
  ).length;
  const failed = settled;
  const pending = weekTasks.length - achieved - failed;

  const events = data.events.filter((e) => inWeek(e.at, start, end));
  const postponed = events.filter(
    (e) => e.kind === "postponed" || e.kind === "loan_taken",
  ).length;
  const declined = events.filter((e) => e.kind === "call_declined").length;
  const runaways = events.filter((e) => e.kind === "runaway").length;
  const escapes = data.sessions
    .filter((s) => inWeek(s.end, start, end))
    .reduce((sum, s) => sum + s.exits, 0);
  const loanDebtMinutes = borrowedMinutes(data, start, end);
  const rate = achieved + failed === 0 ? null : achieved / (achieved + failed);

  // 이번 주 마감이 가장 많았던 캐릭터가 한줄평을 남긴다(동률이면 실패가 많은 쪽).
  const tally = new Map<CharacterId, { due: number; missed: number }>();
  for (const task of weekTasks) {
    const row = tally.get(task.character) ?? { due: 0, missed: 0 };
    row.due++;
    const missed =
      (task.completion && task.completion.at > task.due) ||
      (!task.completion && task.due < now);
    if (missed) row.missed++;
    tally.set(task.character, row);
  }
  const top = [...tally.entries()].sort(
    (a, b) => b[1].due - a[1].due || b[1].missed - a[1].missed,
  )[0];
  const band = weekBand(rate, failed, postponed);
  const ranked = top
    ? (() => {
        const info = characterInfo(data, top[0]);
        return {
          id: top[0],
          name: info.name,
          band,
          comment: weeklyComment(info.tone, band, top[1].due + failed),
        };
      })()
    : null;

  return {
    achieved,
    failed,
    late,
    pending,
    achievementRate: rate,
    postponed,
    declined,
    escapes,
    loanDebtMinutes,
    runaways,
    character: ranked,
  };
}

export function rateLabel(rate: number | null) {
  return rate === null ? "집계 전" : Math.round(rate * 100) + "%";
}
