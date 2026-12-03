import { AppDataV2, DataV1, emptyData } from "./types";

/**
 * v1 → v2 이관. 기존 할 일·완료·집중 세션·이탈 횟수는 그대로 살리고,
 * 새 기록(행동·마감 결과·대출·캐릭터 상태)은 비운 채 시작한다.
 * `judgedFrom`을 이관 시각으로 잡아 예전에 놓친 마감이 소급 실패로 잡히지 않게 한다.
 */
export function migrateV1(v1: DataV1, now: number): AppDataV2 {
  const initial = emptyData(now);
  return {
    ...initial,
    settings: { ...initial.settings, prompted: v1.tasks.length > 0 },
    ...(v1.tasks.some(t=>t.completion) ? {firstRewardSeen:true} : {}),
    onboarded: v1.onboarded,
    tasks: v1.tasks,
    sessions: v1.sessions,
  };
}
