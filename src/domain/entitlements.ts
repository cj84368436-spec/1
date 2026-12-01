import {
  AppDataV2,
  CharacterId,
  EntitlementCache,
  PresetCharacter,
  Task,
  isPresetCharacter,
} from "./types";

/** 구매 없이 쓰는 기본 캐릭터. Phase 1의 인증 기능도 계속 무료다. */
export const freeCharacters: PresetCharacter[] = ["mom", "professor"];
/** 단건 팩으로 파는 캐릭터 4종. */
export const paidCharacters: PresetCharacter[] = [
  "boss",
  "coach",
  "roommate",
  "ex",
];

export function hasPro(entitlements: EntitlementCache, now: number) {
  if (!entitlements.pro) return false;
  return entitlements.proExpiresAt === undefined || entitlements.proExpiresAt > now;
}

/**
 * 캐릭터 사용 권한 = 무료 OR Pro 활성 OR 해당 팩 보유.
 * 커스텀 캐릭터는 Pro에 포함(생성·편집·배정).
 */
export function ownsCharacter(
  entitlements: EntitlementCache,
  id: CharacterId,
  now: number,
): boolean {
  if (isPresetCharacter(id))
    return (
      freeCharacters.includes(id) ||
      entitlements.packs.includes(id) ||
      hasPro(entitlements, now)
    );
  return hasPro(entitlements, now);
}

/** 권한이 끝난 캐릭터가 배정된 미완료 할 일 — 홈에서 담당 변경을 안내한다. */
export function needsReassign(
  data: AppDataV2,
  task: Task,
  now: number,
): boolean {
  return !task.completion && !ownsCharacter(data.entitlements, task.character, now);
}

export function canCreateCustom(
  entitlements: EntitlementCache,
  count: number,
  now: number,
) {
  return hasPro(entitlements, now) && count < maxCustomCharacters;
}

export const maxCustomCharacters = 6;

/** 스토어에서 확인한 권한을 캐시에 반영한다. Pro가 끝나도 산 팩은 남긴다. */
export function cacheEntitlements(
  data: AppDataV2,
  next: {
    pro: boolean;
    proExpiresAt?: number;
    packs?: PresetCharacter[];
  },
  now: number,
): AppDataV2 {
  const packs = new Set([
    ...data.entitlements.packs,
    ...(next.packs ?? []),
  ]);
  return {
    ...data,
    entitlements: {
      pro: next.pro,
      proExpiresAt: next.proExpiresAt,
      packs: [...packs].filter(isPresetCharacter),
      updatedAt: now,
      source: "store",
    },
  };
}

export function assignCharacter(
  data: AppDataV2,
  taskId: string,
  character: CharacterId,
  now: number,
): AppDataV2 {
  const task = data.tasks.find((t) => t.id === taskId);
  if (!task || task.completion) return data;
  if (!ownsCharacter(data.entitlements, character, now)) return data;
  return {
    ...data,
    tasks: data.tasks.map((t) =>
      t.id === taskId ? { ...t, character, called: false } : t,
    ),
  };
}
