import type { Character, Stage } from "../domain/types";
export type LineKind = Stage | "exit" | "praise" | "decline";
export type DialogueBook = Record<
  Character,
  Record<LineKind, readonly [string, string, ...string[]]>
>;
