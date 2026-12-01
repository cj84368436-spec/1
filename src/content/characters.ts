import type { Character } from "../domain/types";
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
} satisfies Record<Character, { name: string; icon: string; free: boolean }>;
