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

test("상품 목록은 스토어 가격을 모를 때도 결제 전 구조와 기준 가격을 보여 준다", () => {
  // 가격을 못 받아 화면에서 숫자를 숟기면 "가격 없는 페이월"이 되므로,
  // 미연결·웹 환경에서는 콘솔 등록 기준 가격을 상품 목록에 담아 둔다.
  expect(fallbackCatalog().map((p) => p.priceLabel)).toEqual([
    "₩3,900/월",
    "₩29,000/년",
    "₩2,200",
    "₩2,200",
    "₩2,200",
    "₩2,200",
  ]);
  expect(fallbackCatalog().every((p) => p.priceLabel.includes("₩"))).toBe(true);
});

test("앱 시작·복귀 조회와 리스너로 권한을 갱신하고 이전 응답과 구독 해제 뒤 이벤트를 무시한다", async () => {
  const { AppState } = require("react-native") as typeof import("react-native");
  const { watchCustomerInfo } = require("../src/services/purchases") as typeof import("../src/services/purchases");
  let resolveInitial!: (info: unknown) => void;
  let listener!: (info: unknown) => void;
  const active = { entitlements: { active: { pro: { expirationDate: "2027-01-02Z" }, pack_ex: {} } } };
  const expired = { entitlements: { active: { pack_ex: {} } } };
  const purchases = {
    configure: jest.fn(),
    getCustomerInfo: jest.fn().mockReturnValueOnce(new Promise(resolve => { resolveInitial = resolve; }))
      .mockResolvedValueOnce(expired).mockRejectedValueOnce(Error("offline")),
    addCustomerInfoUpdateListener: jest.fn(cb => { listener = cb; }),
    removeCustomerInfoUpdateListener: jest.fn(),
  };
  jest.doMock("react-native-purchases", () => purchases);
  process.env.EXPO_PUBLIC_REVENUECAT_API_KEY = "test";
  const sub = jest.spyOn(AppState, "addEventListener").mockReturnValue({ remove: jest.fn() } as never);
  const change = jest.fn();
  const stop = watchCustomerInfo(change);
  try {
    await Promise.resolve();
    listener(active);
    expect(change).toHaveBeenLastCalledWith(entitlementsFrom(active));
    resolveInitial(expired);
    await Promise.resolve();
    expect(change).toHaveBeenCalledTimes(1);
    const resume = sub.mock.calls[0][1];
    resume("active");
    await Promise.resolve();
    expect(change).toHaveBeenLastCalledWith(entitlementsFrom(expired));
    resume("active");
    await Promise.resolve();
    expect(change).toHaveBeenCalledTimes(2);
    listener({ entitlements: { active: {} } });
    expect(change).toHaveBeenLastCalledWith({ pro: false, packs: [] });
  } finally {
    stop();
    sub.mockRestore();
    delete process.env.EXPO_PUBLIC_REVENUECAT_API_KEY;
  }
  listener(active);
  expect(change).toHaveBeenCalledTimes(3);
  expect(purchases.removeCustomerInfoUpdateListener).toHaveBeenCalledWith(listener);
});
