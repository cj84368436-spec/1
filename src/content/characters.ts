import type {
  CharacterId,
  CustomCharacter,
  PresetCharacter,
} from "../domain/types";
import { isPresetCharacter } from "../domain/types";

/**
 * 캐릭터 표시 정보의 단일 출처. 이름을 바꾸려면 여기만 고치면 된다.
 * 이미지는 `characterImages.ts`, 이모지 대체 표시는 `CharacterAvatar`가 맡는다.
 */
export const characters = {
  mom: { name: "엄마", icon: "👩🏻", free: true },
  professor: { name: "지도교수님", icon: "👨🏻‍🏫", free: true },
  boss: { name: "팀장님", icon: "🧑🏻‍💼", free: false },
  coach: { name: "헬스장 관장님", icon: "🏋️", free: false },
  roommate: { name: "결벽증 룸메", icon: "🧹", free: false },
  ex: { name: "전 애인", icon: "💔", free: false },
} satisfies Record<PresetCharacter, { name: string; icon: string; free: boolean }>;

export interface CharacterInfo {
  id: CharacterId;
  name: string;
  icon: string;
  free: boolean;
  /** 대사·이미지를 빌려 올 기본 캐릭터. 커스텀 캐릭터는 고른 말투. */
  tone: PresetCharacter;
  custom: boolean;
  photoUri?: string;
}

/**
 * 할 일·성적표·위젯이 캐릭터를 표시할 때 쓰는 해석기.
 * 커스텀 캐릭터는 이름·사진만 따로 쓰고 대사는 말투에서 가져온다.
 */
export function characterInfo(
  data: { customCharacters: CustomCharacter[] },
  id: CharacterId,
): CharacterInfo {
  if (isPresetCharacter(id)) {
    const preset = characters[id];
    return { id, ...preset, tone: id, custom: false };
  }
  const custom = data.customCharacters.find((c) => c.id === id);
  if (custom)
    return {
      id,
      name: custom.name,
      icon: "🙂",
      free: false,
      tone: custom.tone,
      custom: true,
      photoUri: custom.photoUri,
    };
  // 지워졌거나 깨진 id — 앱이 멈추지 않게 엄마로 대신 표시한다.
  return {
    id,
    name: "알 수 없는 캐릭터",
    icon: "❓",
    free: false,
    tone: "mom",
    custom: false,
  };
}
