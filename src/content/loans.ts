import type { PresetCharacter } from "../domain/types";
import { excuseReplies, interestLines } from "./excuses";
import type { LoanTickId } from "../domain/types";

/** 이자 재촉 두 줄 — 반박 한 줄 + 이자 한 줄. 앱 안 배너와 로컬 알림이 같은 문장을 쓴다. */
export function interestScript(tone: PresetCharacter, tickId: LoanTickId) {
  const index = tickId === "first" ? 0 : 1;
  const reply = excuseReplies[tone].tired;
  const interest = interestLines[tone];
  return [
    reply[index % reply.length],
    interest[index % interest.length],
  ] as const;
}
