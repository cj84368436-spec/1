import { AppDataV2, DeadlineOutcome, Task } from "./types";
import { recordEvent, stateOf, writeState } from "./state";

export const gracePeriod = 24 * 60 * 60000;

/** 잠적 유예는 사용자가 두 번째 실패를 확인한 시각부터 시작한다. */
function advanceGrace(data: AppDataV2, now: number) {
  let next = data;
  for (const state of data.characterStates) {
    if (state.missingSince === undefined || state.runawayAt !== undefined) continue;
    const expiresAt = state.missingSince + gracePeriod;
    if (now < expiresAt) continue;
    const characterStates = writeState(next, {...state, missingSince: undefined, runawayAt: expiresAt});
    next = recordEvent({ ...next, characterStates }, {
      actionId: `runaway:${state.characterId}:${expiresAt}`,
      kind: "runaway", at: expiresAt, characterId: state.characterId, source: "deadline",
    });
  }
  return next;
}

/**
 * 마감 결과 확정. 앱을 며칠 만에 열어도 지난 마감을 마감 시각 순서로 한 번씩 확정한다.
 * - 기한 내 완료 → achieved (연속 실패 0)
 * - 지각 완료·미완료 → missed (연속 실패 +1)
 * - v2 이관 전에 이미 지나간 마감은 counted:false 로 기록만 하고 집계하지 않는다.
 * - 두 번째 연속 실패가 확정되면 정상 이용 가능한 24시간 잠적 유예를 시작한다.
 */
export function settleDeadlines(data: AppDataV2, now: number): AppDataV2 {
  const settled = new Set(data.outcomes.map((o) => o.taskId));
  const due = data.tasks
    .filter((t) => t.due < now && !settled.has(t.id))
    .sort((a, b) => a.due - b.due || a.id.localeCompare(b.id));
  let next = advanceGrace(data, now);
  for (const task of due) {
    const outcome = outcomeOf(task, now, data.judgedFrom);
    next = { ...next, outcomes: [...next.outcomes, outcome] };
    if (!outcome.counted) continue;
    const state = stateOf(next, task.character);
    const failures = outcome.result === "achieved" ? 0 : state.failures + 1;
    const missingSince = failures >= 2 && state.runawayAt === undefined
      ? state.missingSince ?? now : undefined;
    next = { ...next, characterStates: writeState(next, {
      ...state, failures, missingSince, lastOutcomeDue: task.due,
    }) };
  }
  return next;
}

export function outcomeOf(
  task: Task,
  now: number,
  judgedFrom: number,
): DeadlineOutcome {
  const onTime = task.completion !== undefined && task.completion.at <= task.due;
  return {
    taskId: task.id,
    characterId: task.character,
    due: task.due,
    result: onTime ? "achieved" : "missed",
    at: now,
    completedAt: task.completion?.at,
    counted: task.due >= judgedFrom,
  };
}

/** 아직 확정하지 않은 지난 마감이 남아 있는지(복구·점검용). */
export function unsettledDeadlines(data: AppDataV2, now: number) {
  const settled = new Set(data.outcomes.map((o) => o.taskId));
  return data.tasks.filter((t) => t.due < now && !settled.has(t.id)).length;
}

export function outcomeFor(data: AppDataV2, taskId: string) {
  return data.outcomes.find((o) => o.taskId === taskId);
}
