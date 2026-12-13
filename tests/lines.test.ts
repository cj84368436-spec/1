import { ROASTS, ROAST_COUNT } from "../src/content/roasts";
import { lines, idleLines, idleLinesFor, fitsTimeOfDay } from "../src/content/lines";
import { line } from "../src/content/select";
import { characterIds } from "../src/domain/types";
import type { LineKind } from "../src/content/types";

const kinds: LineKind[] = [
  "calm",
  "urgent",
  "frenzy",
  "exit",
  "praise",
  "decline",
];

test("캐릭터 6명 × 단계 12개 × 3 + 반응 3개 × 3 = 270개가 모두 들어 있다", () => {
  let total = 0;
  for (const roasts of Object.values(ROASTS)) {
    expect(roasts.calm).toHaveLength(12);
    expect(roasts.urgent).toHaveLength(12);
    expect(roasts.angry).toHaveLength(12);
    expect(roasts.callRejected).toHaveLength(3);
    expect(roasts.focusEscape).toHaveLength(3);
    expect(roasts.completionPraise).toHaveLength(3);
    total += 12 * 3 + 3 * 3;
  }
  expect(total).toBe(270);
  expect(ROAST_COUNT.total).toBe(270);
});

test("모든 대사가 비어 있지 않고 풀 안에서 중복되지 않는다", () => {
  for (const [id, roasts] of Object.entries(ROASTS))
    for (const [kind, pool] of Object.entries(roasts)) {
      expect(new Set(pool).size).toBe(pool.length);
      for (const text of pool) {
        expect(text.trim().length).toBeGreaterThan(5);
        expect(`${id}/${kind}: ${text}`).not.toMatch(/\s{2,}/);
      }
    }
});

test("앱 키와 대사 키가 어긋나는 5곳만 lines.ts에서 흡수한다", () => {
  expect(Object.keys(lines).sort()).toEqual([...characterIds].sort());
  expect(lines.coach.calm).toBe(ROASTS.trainer.calm);
  expect(lines.mom.frenzy).toBe(ROASTS.mom.angry);
  expect(lines.ex.decline).toBe(ROASTS.ex.callRejected);
  expect(lines.boss.exit).toBe(ROASTS.boss.focusEscape);
  expect(lines.roommate.praise).toBe(ROASTS.roommate.completionPraise);
});

test("시드가 같으면 같은 대사가 나오고, 시드가 돌면 그 풀을 끝까지 쓴다", () => {
  for (const character of characterIds)
    for (const kind of kinds) {
      const pool = lines[character][kind];
      expect(pool.length).toBeGreaterThanOrEqual(3);
      expect(line(character, kind, 42)).toBe(pool[42 % pool.length]);
      expect(line(character, kind, 42)).toBe(line(character, kind, 42));
      const seen = new Set(pool.map((_, i) => line(character, kind, i)));
      expect(seen.size).toBe(pool.length);
    }
});

test("이탈·거절·칭찬 대사도 캐릭터별로 3개씩 서로 다른 말을 한다", () => {
  expect(new Set(characterIds.map((c) => lines[c].exit[0])).size).toBe(6);
  for (const character of characterIds)
    for (const kind of ["exit", "decline", "praise"] as const)
      expect(new Set(lines[character][kind]).size).toBe(3);
});

test("새벽에는 '야! 당장 일어나!' 같은 아침 대사를 골라 주지 않는다", () => {
  const night = +new Date(2026, 11, 13, 2, 20);
  const day = +new Date(2026, 11, 13, 14, 0);
  expect(fitsTimeOfDay("야! 당장 일어나! 엄마 셋 센다!", night)).toBe(false);
  expect(fitsTimeOfDay("야! 당장 일어나! 엄마 셋 센다!", day)).toBe(true);
  for (let seed = 0; seed < 40; seed++)
    expect(line("mom", "frenzy", seed, undefined, night)).not.toMatch(/일어나|출근/);
  expect(idleLinesFor(night)).not.toEqual(idleLines);
  expect(idleLinesFor(night).join(" ")).toMatch(/밤|자|아침/);
});
