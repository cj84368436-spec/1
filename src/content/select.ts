import { lines } from "./lines";
import type { CharacterId, PresetCharacter } from "../domain/types";
import { isPresetCharacter } from "../domain/types";
import type { LineKind } from "./types";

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
  const voice: PresetCharacter = isPresetCharacter(character)
    ? character
    : (tone ?? "mom");
  const options = lines[voice][kind];
  return options[seed % options.length];
}
