import {
  AppDataV2,
  BehaviorEvent,
  CharacterId,
  CharacterState,
} from "./types";

/** 행동 기록은 최근 것만 남긴다(저장 크기·렌더 비용 방지). */
export const maxEvents = 2000;

/**
 * 사용자 행동 한 번을 기록한다. 같은 `actionId`가 이미 있으면 아무것도 바꾸지 않는다.
 * 반환값이 원본과 같으면 중복으로 무시된 것이다.
 */
export function recordEvent(
  data: AppDataV2,
  event: Omit<BehaviorEvent, "id"> & { id?: string },
): AppDataV2 {
  if (!event.actionId) return data;
  if (data.events.some((e) => e.actionId === event.actionId)) return data;
  const saved: BehaviorEvent = {
    ...event,
    id: event.id ?? `${event.kind}:${event.actionId}`,
  };
  const events = [...data.events, saved];
  return {
    ...data,
    events: events.length > maxEvents ? events.slice(-maxEvents) : events,
  };
}

export function stateOf(data: AppDataV2, id: CharacterId): CharacterState {
  return (
    data.characterStates.find((s) => s.characterId === id) ?? {
      characterId: id,
      failures: 0,
    }
  );
}

export function isRunaway(data: AppDataV2, id: CharacterId): boolean {
  return stateOf(data, id).runawayAt !== undefined;
}

export function runawayCharacters(data: AppDataV2) {
  return data.characterStates.filter((s) => s.runawayAt !== undefined);
}

export function writeState(
  data: AppDataV2,
  state: CharacterState,
): CharacterState[] {
  const exists = data.characterStates.some(
    (s) => s.characterId === state.characterId,
  );
  return exists
    ? data.characterStates.map((s) =>
        s.characterId === state.characterId ? state : s,
      )
    : [...data.characterStates, state];
}
