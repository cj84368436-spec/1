import { measure } from "../../src/qaMetrics";
import { useEffect, useState } from "react";
import { Alert, Linking, Platform, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useData, update } from "../../src/services/store";
import {
  CatalogProduct,
  loadCatalog,
  purchase,
  restore,
  StoreMode,
} from "../../src/services/purchases";
import { cacheEntitlements, hasPro } from "../../src/domain/entitlements";
import {
  characterPacks,
  legalLinks,
  listPrice,
  proCopy,
  storeCopy,
} from "../../src/content/store";
import { characterInfo, characters } from "../../src/content/characters";
import { CharacterAvatar } from "../../src/features/CharacterAvatar";
import {
  Button,
  Card,
  Label,
  Page,
  Title,
  colors,
  failure,
  goBack,
  row,
  useClock,
} from "../../src/features/ui";

export default function Store() {
  const params = useLocalSearchParams<{ pack?: string }>();
  const selectedPack = characterPacks.find(p => p.character === params.pack);
  const data = useData(),
    now = useClock(),
    [mode, setMode] = useState<StoreMode>("unavailable"),
    [products, setProducts] = useState<CatalogProduct[]>([]),
    [loading, setLoading] = useState(true),
    [attempt, setAttempt] = useState(0),
    [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    setLoading(true);
    loadCatalog()
      .then((result) => {
        if (!live) return;
        setMode(result.mode);
        setProducts(result.products);
      })
      .catch(() => {
        if (live) {
          setMode("unavailable");
          setProducts([]);
        }
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [attempt]);

  useEffect(()=>{measure("offer");},[selectedPack]);
  const productOf = (id: string) => products.find((p) => p.id === id);
  /**
   * 스토어가 실제 가격을 주면 그것을, 못 주면(웹·미연결·미등록) 콘솔 기준 가격을 보여 준다.
   * 예전에는 가격을 모르면 숫자를 숨겨 "가격 없는 페이월"이 됐다.
   */
  const price = (id: string) => {
    const label = productOf(id)?.priceLabel?.trim();
    if (label && label !== "스토어 가격") return label;
    return listPrice(id);
  };
  const planTitle = (name: string, id: string) => {
    const label = price(id);
    return label ? `${name} · ${label}` : name;
  };
  const pro = hasPro(data.entitlements, now);
  const available = (id: string) =>
    !pro && !busy && !loading && mode === "ready" && products.some((p) => p.id === id);
  const storeReady = !loading && mode === "ready";

  async function buy(id: string) {
    if (!available(id)) return;
    setBusy(true);
    try {
      measure("checkout");
      const result = await purchase(id);
      if (!result.ok) {
        measure(result.reason==="cancelled"?"cancel":"failed");
        if (result.reason === "cancelled") return;
        Alert.alert(
          "구매할 수 없어요",
          result.reason === "unavailable" ? storeCopy.unavailable : "잠시 뒤 다시 시도해 주세요.",
        );
        return;
      }
      await update((d) =>
        cacheEntitlements(
          d,
          {
            pro: result.entitlements.pro,
            proExpiresAt: result.entitlements.proExpiresAt,
            packs: result.entitlements.packs,
          },
          Date.now(),
        ),
      );
      measure("entitled");
      Alert.alert("열렸어요", "이제 캐릭터를 고를 수 있어요.");
    } catch {
      failure();
    } finally {
      setBusy(false);
    }
  }

  async function restorePurchases() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await restore();
      if (!result.ok) {
        Alert.alert(
          "복원할 수 없어요",
          result.reason === "unavailable" ? storeCopy.unavailable : "잠시 뒤 다시 시도해 주세요.",
        );
        return;
      }
      await update((d) =>
        cacheEntitlements(
          d,
          {
            pro: result.entitlements.pro,
            proExpiresAt: result.entitlements.proExpiresAt,
            packs: result.entitlements.packs,
          },
          Date.now(),
        ),
      );
      Alert.alert("복원했어요", "이전에 산 캐릭터와 Pro를 다시 켰어요.");
    } catch {
      failure();
    } finally {
      setBusy(false);
    }
  }

  const open = (url: string) => {
    void Linking.openURL(url).catch(() =>
      Alert.alert("링크를 열 수 없어요", url),
    );
  };

  const availableCharacters = [
    "엄마", "지도교수님",
    ...data.entitlements.packs.map(id => characters[id].name),
    ...(data.customCharacters.length ? [`커스텀 ${data.customCharacters.length}명`] : []),
  ];

  return (
    <Page>
      {selectedPack && (
        <View style={styles.back}>
          <Button variant="ghost" title="돌아가기" onPress={goBack} />
        </View>
      )}
      <Title>{selectedPack?.title ?? "스토어"}</Title>

      {!selectedPack && (
        <Card>
          <View style={{ backgroundColor: colors.primaryTint, padding: 16, borderRadius: 20, flexDirection: "row", alignItems: "center" }}>
            <View style={[styles.section, { flex: 1 }]}>
            <Text style={styles.kicker}>정기 구독</Text>
            <Text accessibilityRole="header" style={styles.proTitle}>{proCopy.title}</Text>
            <Text style={styles.note}>{pro ? "Pro 활성" : "무료 플랜 이용 중"}</Text>
            </View>
            <CharacterAvatar info={characterInfo(data, "boss")} stage="urgent" size={80} />
          </View>
          {proCopy.benefits.map(benefit => (
            <View key={benefit} style={styles.benefit}>
              <Text style={styles.check}>✓</Text>
              <Text style={styles.benefitText}>{benefit}</Text>
            </View>
          ))}
          <View style={styles.plans}>
            <Button
              secondary
              title={planTitle("월간 Pro", proCopy.monthlyProductId)}
              disabled={!available(proCopy.monthlyProductId)}
              onPress={() => void buy(proCopy.monthlyProductId)}
            />
            <Button
              title={planTitle("연간 Pro", proCopy.yearlyProductId)}
              disabled={!available(proCopy.yearlyProductId)}
              onPress={() => void buy(proCopy.yearlyProductId)}
            />
          </View>
          {!storeReady && Platform.OS === "web" ? <Text style={styles.note}>{storeCopy.webNote}</Text> : !storeReady && <View style={styles.storeNotice}>
            <Text style={styles.note}>
              {loading ? "가격 확인 중…" : storeCopy.unavailable}
            </Text>
            {!loading && <Button secondary title="다시 시도" onPress={() => setAttempt(n => n + 1)} />}
          </View>}
          <Text style={styles.note}>
            구독은 취소할 때까지 자동 갱신돼요. Google Play에서 다음 결제일을 확인하거나 해지할 수 있어요.
          </Text>
        </Card>
      )}

      {!selectedPack && <Text accessibilityRole="header" style={styles.sectionTitle}>캐릭터 단건 팩</Text>}
      <Label>한 명만 고르면 구독 없이 계속 쓸 수 있어요. Pro에는 네 명이 모두 포함돼요.</Label>
      <Card>
        {(selectedPack ? [selectedPack] : characterPacks).map((pack, index) => {
          const permanent = data.entitlements.packs.includes(pack.character);
          const status = permanent ? "영구 소장 중" : pro ? "구독 중 사용" : "단건 팩";
          return (
            <View key={pack.productId} style={[styles.pack, index > 0 && styles.divider]}>
              <View style={styles.packInfo}>
                <CharacterAvatar info={characterInfo(data, pack.character)} stage="calm" size={52} />
                <View style={styles.packCopy}>
                  <Text style={styles.packTitle}>{selectedPack ? status : `${pack.title} · ${status}`}</Text>
                  <Text style={styles.note}>{pack.tagline}</Text>
                  <Text style={styles.price}>
                    {permanent
                      ? "영구 소장 중"
                      : price(pack.productId)
                        ? `${price(pack.productId)} · 영구 소장`
                        : "가격 확인 중…"}
                  </Text>
                </View>
              </View>
              <Button
                secondary={!selectedPack}
                title={permanent ? "영구 소장 중"
                  : selectedPack && pro ? "Pro에 포함" : selectedPack
                    ? (price(pack.productId) ? "영구 소장 · " + price(pack.productId) : "영구 소장 구매")
                    : "샘플 듣기"}
                disabled={permanent || (Boolean(selectedPack) && !available(pack.productId))}
                onPress={() => selectedPack ? void buy(pack.productId)
                  : router.push({ pathname: "/characters/sample", params: { character: pack.character } })}
              />
            </View>
          );
        })}
      </Card>

      {selectedPack && !pro && <Button secondary title="Pro 구독과 비교하기"
        onPress={() => router.setParams({pack:undefined})} />}
      {selectedPack && !storeReady && (
        <Card>
          <Label>{loading ? "가격 확인 중…" : storeCopy.unavailable}</Label>
          {Platform.OS === "web" && <Label>{storeCopy.webNote}</Label>}
          {!loading && <Button secondary title="다시 시도" onPress={() => setAttempt(n => n + 1)} />}
        </Card>
      )}
      {!selectedPack && <Text style={styles.note}>{storeCopy.priceNote}</Text>}

      <Text accessibilityRole="header" style={styles.sectionTitle}>내 캐릭터</Text>
      <Card>
        <Label>지금 사용 가능: {availableCharacters.join(", ")}{pro ? " · Pro 활성" : ""}</Label>
        <Text style={styles.note}>{storeCopy.freeNote}</Text>
        <Button secondary title="나만의 캐릭터" onPress={() => router.push("/characters/custom")} />
      </Card>

      <View style={row}>
        <Button secondary title={storeCopy.restore} disabled={busy} onPress={() => void restorePurchases()} />
        <Button secondary title={storeCopy.manage} onPress={() => open(
          Platform.OS === "ios"
            ? "https://apps.apple.com/account/subscriptions"
            : "https://play.google.com/store/account/subscriptions",
        )} />
      </View>
      <View style={row}>
        <Button variant="ghost" title="이용약관" onPress={() => open(legalLinks.terms)} />
        <Button variant="ghost" title="개인정보처리방침" onPress={() => open(legalLinks.privacy)} />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: "flex-start" },
  section: { gap: 4, marginBottom: 4 },
  kicker: { color: colors.primary, fontSize: 13, fontWeight: "700" },
  proTitle: { color: colors.text, fontSize: 23, fontWeight: "800", letterSpacing: -0.8 },
  sectionTitle: { color: colors.text, fontSize: 21, fontWeight: "700", marginTop: 8 },
  benefit: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  check: { color: colors.primary, fontSize: 16, fontWeight: "700" },
  benefitText: { flex: 1, color: colors.text, fontSize: 16, lineHeight: 23 },
  plans: { gap: 8, marginTop: 4 },
  pack: { gap: 10 },
  packInfo: { flexDirection: "row", alignItems: "center", gap: 12 },
  packCopy: { flex: 1, gap: 4 },
  packTitle: { color: colors.text, fontSize: 16, fontWeight: "700" },
  note: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  price: { color: colors.accentInk, fontSize: 15, fontWeight: "800" },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingTop: 16, marginTop: 4 },
  storeNotice: { gap: 8 },
});
