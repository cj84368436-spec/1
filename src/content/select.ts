import { lines } from "./lines";
import type { CharacterId, PresetCharacter } from "../domain/types";
import { isPresetCharacter } from "../domain/types";
import type { LineKind } from "./types";

function voiceOf(character: CharacterId, tone?: PresetCharacter) {
  return isPresetCharacter(character) ? character : (tone ?? "mom");
}

/**
 * 캐릭터 한 명의 특정 단계 대사 전체.
 * 말풍선처럼 대사를 여러 개 들고 있다가 하나씩 넘겨야 하는 화면이 쓴다.
 * 돌려주는 배열은 `lines`의 원본이라 매번 같은 참조 — 렌더마다 비교해도 안전하다.
 */
export function linesFor(
  character: CharacterId,
  kind: LineKind,
  tone?: PresetCharacter,
): readonly string[] {
  return lines[voiceOf(character, tone)][kind];
}

/**
 * 캐릭터 대사 한 줄. 커스텀 캐릭터는 고른 말투(tone)의 대사 풀에서 고른다.
 * 시드가 같으면 같은 대사가 나오므로 1초마다 다시 그려도 문장이 바뀌지 않는다.
 */
export function line(
  character: CharacterId,
  kind: LineKind,
  seed = Math.floor(Math.random() * 100000),
  tone?: PresetCharacter,
) {
  const options = linesFor(character, kind, tone);
  return options[seed % options.length];
}
