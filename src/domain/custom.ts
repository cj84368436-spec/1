import {
  AppDataV2,
  CharacterId,
  CustomCharacter,
  PresetCharacter,
  isCustomCharacterId,
} from "./types";
import { canCreateCustom } from "./entitlements";

export function validateCustomName(name: string): string | null {
  const value = name.trim().replace(/\s+/g, " ");
  if (!value) return "이름을 적어 주세요.";
  if (value.length > 12) return "이름은 12자까지 쓸 수 있어요.";
  if (/[\n\r]/.test(name)) return "이름은 한 줄로 적어 주세요.";
  return null;
}

/**
 * 커스텀 캐릭터 만들기 — Pro 권한이 있어야 하고, 최대 6명까지.
 * 사진은 기기 안 경로만 저장하고 외부로 보내지 않는다.
 */
export function createCustom(
  data: AppDataV2,
  input: { name: string; tone: PresetCharacter; photoUri?: string },
  now: number,
  id: CharacterId,
): AppDataV2 {
  if (validateCustomName(input.name)) return data;
  if (!isCustomCharacterId(id)) return data;
  if (data.customCharacters.some((c) => c.id === id)) return data;
  if (!canCreateCustom(data.entitlements, data.customCharacters.length, now))
    return data;
  const custom: CustomCharacter = {
    id,
    name: input.name.trim().replace(/\s+/g, " "),
    tone: input.tone,
    createdAt: now,
  };
  if (input.photoUri) custom.photoUri = input.photoUri;
  return { ...data, customCharacters: [...data.customCharacters, custom] };
}

/** 커스텀 캐릭터 삭제. 미완료 할 일에 배정돼 있으면 먼저 담당을 바꿔야 한다. */
export function removeCustom(data: AppDataV2, id: CharacterId): AppDataV2 {
  if (!data.customCharacters.some((c) => c.id === id)) return data;
  if (data.tasks.some((t) => t.character === id && !t.completion)) return data;
  return {
    ...data,
    customCharacters: data.customCharacters.filter((c) => c.id !== id),
  };
}

export function assignedOpenTasks(data: AppDataV2, id: CharacterId) {
  return data.tasks.filter((t) => t.character === id && !t.completion).length;
}
