import type { Proof } from "../domain/types";

/** 완료 인증 방식을 사람이 읽는 이름으로 바꾼다. 집중 완주는 이탈 횟수를 덧붙인다. */
export function proofLabel(proof: Proof, exits?: number) {
  if (proof.kind === "photo") return "사진 인증";
  if (proof.kind === "focus")
    return "집중 완주 인증" + (exits ? ` · 이탈 ${exits}회` : "");
  return "양심 체크";
}
