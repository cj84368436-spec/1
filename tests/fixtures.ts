import {
  AppDataV2,
  emptyData,
  Task,
  Session,
  BehaviorEvent,
  DeadlineOutcome,
  DopamineLoan,
} from "../src/domain/types";

/** 2026-12-02(수) 13:00 KST — 주간 범위는 11-30(월) 00:00 ~ 12-07(월) 00:00. */
export const NOW = +new Date(2026, 11, 2, 13, 0, 0);

export function task(overrides: Partial<Task> & { id: string }): Task {
  return {
    title: "서론 쓰기",
    repeat: "none",
    category: "논문·공부",
    character: "professor",
    createdAt: NOW - 3600000,
    due: NOW + 3600000,
    ...overrides,
  };
}

export function session(overrides: Partial<Session> & { id: string }): Session {
  return {
    taskId: "a",
    minutes: 25,
    start: NOW - 1500000,
    end: NOW - 1000,
    exits: 0,
    warn: false,
    status: "finished",
    ...overrides,
  };
}

export function event(
  overrides: Partial<BehaviorEvent> & { actionId: string; kind: BehaviorEvent["kind"] },
): BehaviorEvent {
  return {
    id: overrides.kind + ":" + overrides.actionId,
    at: NOW - 1000,
    ...overrides,
  } as BehaviorEvent;
}

export function outcome(
  overrides: Partial<DeadlineOutcome> & { taskId: string },
): DeadlineOutcome {
  return {
    characterId: "professor",
    due: NOW - 1000,
    result: "missed",
    at: NOW - 500,
    counted: true,
    ...overrides,
  };
}

export function loan(
  overrides: Partial<DopamineLoan> & { id: string },
): DopamineLoan {
  return {
    taskId: "a",
    characterId: "professor",
    actionId: "loan:" + overrides.id,
    takenAt: NOW - 60000,
    returnAt: NOW + 840000,
    principalMinutes: 15,
    tickMinutes: 5,
    ticks: [
      { id: "first", at: NOW + 840000 },
      { id: "second", at: NOW + 1140000 },
    ],
    ...overrides,
  };
}

export function data(overrides: Partial<AppDataV2> = {}): AppDataV2 {
  return { ...emptyData(), onboarded: true, ...overrides };
}
