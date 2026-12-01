import { lines } from "./lines";
import type { Character } from "../domain/types";
import type { LineKind } from "./types";
export function line(
  character: Character,
  kind: LineKind,
  seed = Math.floor(Math.random() * 100000),
) {
  const options = lines[character][kind];
  return options[seed % options.length];
}
