import { AppState, Platform } from "react-native";
import type { PresetCharacter } from "../domain/types";
import { characterPacks, entitlementIds, listPrice, proCopy } from "../content/store";

/**
 * RevenueCat 연동. 키가 없거나 네이티브 모듈이 없는 환경(Expo Go·Jest·`expo export`)에서는
 * 조용히 "unavailable"로 떨어지고, 화면은 결제 버튼 대신 안내만 보여 준다.
 * 결제를 흉내 내는 가짜 구매는 만들지 않는다.
 */

export type StoreMode = "ready" | "unavailable";

export interface CatalogProduct {
  id: string;
  title: string;
  priceLabel: string;
  kind: "subscription" | "pack";
  character?: PresetCharacter;
}

type PurchasesModule = {
  configure: (options: { apiKey: string }) => void;
  getOfferings: () => Promise<unknown>;
  purchasePackage: (pkg: unknown) => Promise<unknown>;
  restorePurchases: () => Promise<unknown>;
  getCustomerInfo: () => Promise<unknown>;
  addCustomerInfoUpdateListener: (listener: (info: unknown) => void) => void;
  removeCustomerInfoUpdateListener: (listener: (info: unknown) => void) => boolean;
  setLogLevel?: (level: unknown) => void;
};

let configured = false;
let mode: StoreMode = "unavailable";
let moduleCache: PurchasesModule | null | undefined;

function sdk(): PurchasesModule | null {
  if (moduleCache !== undefined) return moduleCache;
  try {
    const loaded = require("react-native-purchases") as
      | PurchasesModule
      | { default: PurchasesModule };
    moduleCache =
      (loaded as { default?: PurchasesModule }).default ??
      (loaded as PurchasesModule);
  } catch {
    moduleCache = null;
  }
  return moduleCache;
}

export function apiKey() {
  const platformKey = Platform.OS === "ios" ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY
    : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
  return platformKey || process.env.EXPO_PUBLIC_REVENUECAT_API_KEY || "";
}

/** 앱 시작 시 1회. 실패해도 예외를 던지지 않는다. */
export async function configureStore(): Promise<StoreMode> {
  if (configured) return mode;
  if (!apiKey()) return (mode = "unavailable");
  const purchases = sdk();
  if (!purchases) return (mode = "unavailable");
  try {
    purchases.configure({ apiKey: apiKey() });
    configured = true;
    mode = "ready";
  } catch {
    mode = "unavailable";
  }
  return mode;
}

export function storeModeSync() {
  return mode;
}

/** 키가 없을 때도 화면에 상품 구조와 기준 가격을 보여 주기 위한 표시용 목록. */
export function fallbackCatalog(): CatalogProduct[] {
  return [
    { id: proCopy.monthlyProductId, title: "Pro 월간", priceLabel: listPrice(proCopy.monthlyProductId) ?? "스토어 가격", kind: "subscription" },
    { id: proCopy.yearlyProductId, title: "Pro 연간", priceLabel: listPrice(proCopy.yearlyProductId) ?? "스토어 가격", kind: "subscription" },
    ...characterPacks.map((pack) => ({
      id: pack.productId,
      title: pack.title,
      priceLabel: listPrice(pack.productId) ?? "스토어 가격",
      kind: "pack" as const,
      character: pack.character,
    })),
  ];
}

interface OfferingPackage {
  product?: { identifier?: string; title?: string; priceString?: string };
}

function packagesOf(offerings: unknown): OfferingPackage[] {
  const current = (offerings as { current?: { availablePackages?: unknown } })
    ?.current;
  const list = current?.availablePackages;
  return Array.isArray(list) ? (list as OfferingPackage[]) : [];
}

export async function loadCatalog(): Promise<{
  mode: StoreMode;
  products: CatalogProduct[];
}> {
  const state = await configureStore();
  if (state !== "ready") return { mode: state, products: fallbackCatalog() };
  try {
    const purchases = sdk();
    if (!purchases) return { mode: "unavailable", products: fallbackCatalog() };
    const offerings = await purchases.getOfferings();
    const packages = packagesOf(offerings);
    const products = fallbackCatalog().flatMap((fallback) => {
      const found = packages.find(
        (p) => p.product?.identifier === fallback.id,
      );
      if (!found?.product?.priceString) return [];
      return {
        ...fallback,
        title: found.product?.title || fallback.title,
        priceLabel: found.product?.priceString || fallback.priceLabel,
      };
    });
    return products.length
      ? { mode: "ready", products }
      : { mode: "unavailable", products: fallbackCatalog() };
  } catch {
    return { mode: "unavailable", products: fallbackCatalog() };
  }
}

export interface PurchasedEntitlements {
  pro: boolean;
  proExpiresAt?: number;
  packs: PresetCharacter[];
}

/** RevenueCat CustomerInfo → 앱 권한. Pro가 끝나도 단건 팩은 남긴다. */
export function entitlementsFrom(info: unknown): PurchasedEntitlements {
  const active = (
    info as { entitlements?: { active?: Record<string, { expirationDate?: string | null }> } }
  )?.entitlements?.active;
  const keys = active ? Object.keys(active) : [];
  const pro = keys.includes(entitlementIds.pro);
  const expires = active?.[entitlementIds.pro]?.expirationDate;
  const packs: PresetCharacter[] = [];
  for (const pack of characterPacks)
    if (keys.includes(pack.entitlement)) packs.push(pack.character);
  return {
    pro,
    ...(expires ? { proExpiresAt: Date.parse(expires) } : {}),
    packs,
  };
}

/** 저장소 복구가 끝난 뒤 구독한다. 조회 중 리스너가 받은 최신 변경이 우선한다. */
export function watchCustomerInfo(onUpdate: (value: PurchasedEntitlements) => void) {
  let live = true;
  let revision = 0;
  let unsubscribe: (() => void) | undefined;
  const receive = (info: unknown) => {
    if (!live || !(info as { entitlements?: { active?: object } } | null)?.entitlements?.active) return;
    revision++;
    onUpdate(entitlementsFrom(info));
  };
  void configureStore().then(mode => {
    if (!live || mode !== "ready") return;
    const purchases = sdk()!;
    const refresh = () => {
      const request = ++revision;
      void purchases.getCustomerInfo().then(info => {
        if (request === revision) receive(info);
      }).catch(() => {}); // 오프라인이면 저장된 권한을 유지한다.
    };
    purchases.addCustomerInfoUpdateListener(receive);
    const sub = AppState.addEventListener("change", state => {
      if (state === "active") refresh();
    });
    unsubscribe = () => {
      purchases.removeCustomerInfoUpdateListener(receive);
      sub.remove();
    };
    refresh();
  }).catch(() => {});
  return () => {
    live = false;
    unsubscribe?.();
  };
}

export async function purchase(productId: string): Promise<
  | { ok: true; entitlements: PurchasedEntitlements }
  | { ok: false; reason: "unavailable" | "not_found" | "cancelled" | "failed" }
> {
  const state = await configureStore();
  if (state !== "ready") return { ok: false, reason: "unavailable" };
  try {
    const purchases = sdk();
    if (!purchases) return { ok: false, reason: "unavailable" };
    const offerings = await purchases.getOfferings();
    const pkg = packagesOf(offerings).find(
      (p) => p.product?.identifier === productId,
    );
    if (!pkg) return { ok: false, reason: "not_found" };
    const result = (await purchases.purchasePackage(pkg)) as {
      customerInfo?: unknown;
    };
    return { ok: true, entitlements: entitlementsFrom(result.customerInfo) };
  } catch (error) {
    const code = (error as { code?: string; userCancelled?: boolean })?.code;
    if (code === "1" || (error as { userCancelled?: boolean })?.userCancelled)
      return { ok: false, reason: "cancelled" };
    return { ok: false, reason: "failed" };
  }
}

export async function restore(): Promise<
  | { ok: true; entitlements: PurchasedEntitlements }
  | { ok: false; reason: "unavailable" | "failed" }
> {
  const state = await configureStore();
  if (state !== "ready") return { ok: false, reason: "unavailable" };
  try {
    const purchases = sdk();
    if (!purchases) return { ok: false, reason: "unavailable" };
    const info = await purchases.restorePurchases();
    return { ok: true, entitlements: entitlementsFrom(info) };
  } catch {
    return { ok: false, reason: "failed" };
  }
}

/** 테스트·개발에서 모드를 강제로 바꾸는 스위치(앱에서는 쓰지 않는다). */
export function setStoreModeForTest(next: StoreMode) {
  mode = next;
  configured = true;
}
