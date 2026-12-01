import type { Character, Stage } from "../domain/types";
/** calm·urgent·frenzy(단계) + 이탈·칭찬·거절 반응 */
export type LineKind = Stage | "exit" | "praise" | "decline";
/**
 * 캐릭터별 대사 묶음. 종류마다 최소 2개를 갖추는지는 테스트가 보장한다
 * (`tests/lines.test.ts`). 데이터는 `roasts.ts` 270개에서 온다.
 */
export type DialogueBook = Record<Character, Record<LineKind, readonly string[]>>;
