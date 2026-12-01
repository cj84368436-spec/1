import {
  entitlementsFrom,
  fallbackCatalog,
  loadCatalog,
  purchase,
  restore,
} from "../src/services/purchases";

test("키가 없으면 스토어는 unavailable로 떨어지고 상품 구조는 그대로 보여 준다", async () => {
  delete process.env.EXPO_PUBLIC_REVENUECAT_API_KEY;
  const { mode, products } = await loadCatalog();
  expect(mode).toBe("unavailable");
  expect(products.map((p) => p.id)).toEqual([
    "jebal_pro_monthly",
    "jebal_pro_yearly",
    "jebal_pack_boss",
    "jebal_pack_coach",
    "jebal_pack_roommate",
    "jebal_pack_ex",
  ]);
  expect(products.filter((p) => p.kind === "subscription")).toHaveLength(2);
  expect(products.filter((p) => p.kind === "pack")).toHaveLength(4);
});

test("스토어가 없으면 구매·복원을 흉내 내지 않고 실패를 돌려준다", async () => {
  await expect(purchase("jebal_pack_boss")).resolves.toEqual({
    ok: false,
    reason: "unavailable",
  });
  await expect(restore()).resolves.toEqual({ ok: false, reason: "unavailable" });
});

test("RevenueCat CustomerInfo를 Pro·팩 권한으로 옮긴다", () => {
  const entitlements = entitlementsFrom({
    entitlements: {
      active: {
        pro: { expirationDate: "2026-12-31T00:00:00Z" },
        pack_boss: {},
        pack_ex: {},
      },
    },
  });
  expect(entitlements.pro).toBe(true);
  expect(entitlements.proExpiresAt).toBe(Date.parse("2026-12-31T00:00:00Z"));
  expect(entitlements.packs.sort()).toEqual(["boss", "ex"]);
});

test("아무 권한도 없으면 빈 캐시가 된다", () => {
  expect(entitlementsFrom({}).packs).toEqual([]);
  expect(entitlementsFrom({}).pro).toBe(false);
  expect(entitlementsFrom(null).pro).toBe(false);
});

test("상품 목록은 스토어 가격을 모를 때도 결제 전 구조를 보여 준다", () => {
  expect(fallbackCatalog().every((p) => p.priceLabel === "스토어 가격")).toBe(true);
});
