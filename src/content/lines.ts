import { ROASTS, type RoastSet } from "./roasts";
import type { DialogueBook } from "./types";

/**
 * 앱의 캐릭터 키와 로스팅 대사 세트의 키가 두 곳에서 다르다.
 * - 캐릭터: 앱 `coach` ↔ 대사 `trainer`
 * - 단계: 앱 `frenzy` ↔ 대사 `angry`
 * - 반응: 앱 `decline` / `exit` / `praise` ↔ 대사 `callRejected` / `focusEscape` / `completionPraise`
 * 앱 코드는 앱 키만 쓰고, 차이는 이 파일에서만 흡수한다.
 */
function book(roasts: RoastSet) {
  return {
    calm: roasts.calm,
    urgent: roasts.urgent,
    frenzy: roasts.angry,
    exit: roasts.focusEscape,
    praise: roasts.completionPraise,
    decline: roasts.callRejected,
  };
}

export const lines = {
  mom: book(ROASTS.mom),
  professor: book(ROASTS.professor),
  boss: book(ROASTS.boss),
  coach: book(ROASTS.trainer),
  roommate: book(ROASTS.roommate),
  ex: book(ROASTS.ex),
} satisfies DialogueBook;
