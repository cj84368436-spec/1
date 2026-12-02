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

/**
 * 할 일이 하나도 없을 때 홈 무대에서 대표 캐릭터가 산책하며 중얼거리는 말.
 * 특정 캐릭터 대사가 아니라 앱 전체가 같이 쓰는 유도 문구다(캐릭터 이름을 부르지 않는다).
 */
export const idleLines = [
  "할 일이 하나도 없네. 이렇게 조용하면 나는 뭘 감시하지?",
  "다음 할 일을 등록해 봐. 지켜볼 거리가 있어야 내가 일하는 거지.",
  "지금 이 여유, 마감 10분 전에 다 써버리지 마.",
  "빈손으로 앉아 있네. 새 할 일 하나, 지금 올려 둘까?",
] as const;
