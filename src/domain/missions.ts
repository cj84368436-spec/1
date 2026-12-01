import {
  AppDataV2,
  CharacterId,
  MissionProof,
  ReturnMission,
} from "./types";
import { recordEvent, stateOf, writeState } from "./state";

export function missionsFor(data: AppDataV2, characterId: CharacterId) {
  return data.missions.filter((m) => m.characterId === characterId);
}

export function activeMission(data: AppDataV2, characterId: CharacterId) {
  return missionsFor(data, characterId).find((m) => !m.completedAt);
}

/** 가출한 캐릭터의 빈자리에서 작은 미션 하나를 고른다. 같은 미션이 또 생기지 않게 한다. */
export function startMission(
  data: AppDataV2,
  characterId: CharacterId,
  title: string,
  now: number,
  id = `mission:${characterId}:${now}`,
): AppDataV2 {
  const state = stateOf(data, characterId);
  if (state.runawayAt === undefined) return data;
  if (activeMission(data, characterId)) return data;
  if (data.missions.some((m) => m.id === id)) return data;
  const mission: ReturnMission = {
    id,
    characterId,
    title,
    createdAt: now,
  };
  return { ...data, missions: [...data.missions, mission] };
}

/**
 * 미션 인증(사진 또는 3초 양심 체크) → 캐릭터 복귀.
 * 복귀 미션은 일반 할 일이 아니므로 달성률·연속 실패 판정에는 들어가지 않는다.
 */
export function completeMission(
  data: AppDataV2,
  missionId: string,
  proof: MissionProof,
  now: number,
): AppDataV2 {
  const mission = data.missions.find((m) => m.id === missionId);
  if (!mission || mission.completedAt) return data;
  const state = stateOf(data, mission.characterId);
  if (state.runawayAt === undefined) return data;
  const missions = data.missions.map((m) =>
    m.id === missionId ? { ...m, verification: proof, completedAt: now } : m,
  );
  const characterStates = writeState(data, {
    ...state,
    failures: 0,
    runawayAt: undefined,
    returnedAt: now,
  });
  return recordEvent(
    { ...data, missions, characterStates },
    {
      actionId: `mission:${missionId}`,
      kind: "return_mission",
      at: now,
      characterId: mission.characterId,
      source: "mission",
    },
  );
}

/** 가출 직후 남기는 쪽지에 들어갈 최근 실패 수. */
export function failuresOf(data: AppDataV2, characterId: CharacterId) {
  return stateOf(data, characterId).failures;
}
