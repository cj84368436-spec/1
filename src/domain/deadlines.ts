import { AppDataV2, DeadlineOutcome, Task } from "./types";
import { recordEvent, stateOf, writeState } from "./state";

/**
 * 마감 결과 확정. 앱을 며칠 만에 열어도 지난 마감을 마감 시각 순서로 한 번씩 확정한다.
 * - 기한 내 완료 → achieved (연속 실패 0)
 * - 지각 완료·미완료 → missed (연속 실패 +1)
 * - v2 이관 전에 이미 지나간 마감은 counted:false 로 기록만 하고 집계하지 않는다.
 * - 두 번째 연속 실패가 확정되면 그 캐릭터는 가출 상태가 된다.
 */
export function settleDeadlines(data: AppDataV2, now: number): AppDataV2 {
  const settled = new Set(data.outcomes.map((o) => o.taskId));
  const due = data.tasks
    .filter((t) => t.due < now && !settled.has(t.id))
    .sort((a, b) => a.due - b.due || a.id.localeCompare(b.id));
  if (due.length === 0) return data;

  let outcomes = data.outcomes;
  let states = data.characterStates;
  let events = data.events;
  let next = data;

  for (const task of due) {
    const outcome = outcomeOf(task, now, data.judgedFrom);
    outcomes = [...outcomes, outcome];
    if (!outcome.counted) continue;

    const state = stateOf({ ...data, characterStates: states }, task.character);
    if (outcome.result === "achieved") {
      states = writeState(
        { ...data, characterStates: states },
        { ...state, failures: 0, lastOutcomeDue: task.due },
      );
      continue;
    }

    const failures = state.failures + 1;
    const runaway = state.runawayAt === undefined && failures >= 2;
    const updated = {
      ...state,
      failures,
      lastOutcomeDue: task.due,
      ...(runaway ? { runawayAt: now } : {}),
    };
    states = writeState({ ...data, characterStates: states }, updated);
    if (runaway) {
      next = recordEvent(
        { ...next, characterStates: states },
        {
          actionId: `runaway:${task.character}:${task.id}`,
          kind: "runaway",
          at: now,
          taskId: task.id,
          characterId: task.character,
          source: "deadline",
        },
      );
      events = next.events;
    }
  }

  next = { ...next, outcomes, characterStates: states, events };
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
