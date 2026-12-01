import {
  cacheEntitlements,
  canCreateCustom,
  freeCharacters,
  hasPro,
  maxCustomCharacters,
  needsReassign,
  ownsCharacter,
  paidCharacters,
} from "../src/domain/entitlements";
import { data, NOW, task } from "./fixtures";
import { noEntitlements } from "../src/domain/types";

const ents = (over: Partial<typeof noEntitlements> = {}) => ({
  ...noEntitlements,
  ...over,
});

test("엄마·지도교수님은 무료, 잠금 캐릭터 4종은 권한이 없으면 잠긴다", () => {
  expect(freeCharacters).toEqual(["mom", "professor"]);
  expect(paidCharacters).toEqual(["boss", "coach", "roommate", "ex"]);
  for (const id of freeCharacters)
    expect(ownsCharacter(ents(), id, NOW)).toBe(true);
  for (const id of paidCharacters)
    expect(ownsCharacter(ents(), id, NOW)).toBe(false);
});

test("Pro가 살아 있으면 잠금 캐릭터와 커스텀 캐릭터를 쓸 수 있다", () => {
  expect(ownsCharacter(ents({ pro: true }), "boss", NOW)).toBe(true);
  expect(ownsCharacter(ents({ pro: true }), "custom:abc", NOW)).toBe(true);
});

test("Pro가 만료돼도 단건으로 산 팩은 남고, 만료된 Pro는 잠긴다", () => {
  const expired = ents({ pro: true, proExpiresAt: NOW - 1, packs: ["coach"] });
  expect(hasPro(expired, NOW)).toBe(false);
  expect(ownsCharacter(expired, "coach", NOW)).toBe(true);
  expect(ownsCharacter(expired, "boss", NOW)).toBe(false);
  expect(ownsCharacter(expired, "custom:abc", NOW)).toBe(false);
});

test("만료된 권한이 배정된 미완료 할 일은 담당 변경 대상이고, 완료한 일은 아니다", () => {
  const base = data({
    entitlements: ents({ pro: true, proExpiresAt: NOW - 1 }),
  });
  const open = task({ id: "a", character: "boss" });
  expect(needsReassign({ ...base, tasks: [open] }, open, NOW)).toBe(true);
  const done = task({
    id: "a",
    character: "boss",
    completion: { at: NOW - 1000, proof: { kind: "hold" } },
  });
  expect(needsReassign({ ...base, tasks: [done] }, done, NOW)).toBe(false);
});

test("커스텀 캐릭터는 Pro에서만 만들 수 있고 6명까지다", () => {
  expect(canCreateCustom(ents(), 0, NOW)).toBe(false);
  expect(canCreateCustom(ents({ pro: true }), 0, NOW)).toBe(true);
  expect(canCreateCustom(ents({ pro: true }), maxCustomCharacters, NOW)).toBe(false);
});

test("스토어 권한을 캐시하면 Pro와 팩을 합쳐 남기고 만료 시각을 기록한다", () => {
  const d = data({ entitlements: ents({ packs: ["boss"] }) });
  const next = cacheEntitlements(
    d,
    { pro: true, proExpiresAt: NOW + 1000, packs: ["coach"] },
    NOW,
  );
  expect(next.entitlements.pro).toBe(true);
  expect(next.entitlements.proExpiresAt).toBe(NOW + 1000);
  expect(next.entitlements.packs.sort()).toEqual(["boss", "coach"]);
  expect(next.entitlements.source).toBe("store");
  expect(next.entitlements.updatedAt).toBe(NOW);
});

test("스토어가 Pro 만료를 알려도 이미 산 팩은 유지된다", () => {
  const d = data({ entitlements: ents({ pro: true, packs: ["ex"] }) });
  const next = cacheEntitlements(d, { pro: false }, NOW);
  expect(next.entitlements.packs).toEqual(["ex"]);
  expect(ownsCharacter(next.entitlements, "ex", NOW)).toBe(true);
});
