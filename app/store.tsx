import { useEffect, useState } from "react";
import { Alert, Linking, Platform, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useData, update } from "../src/services/store";
import {
  CatalogProduct,
  loadCatalog,
  purchase,
  restore,
  StoreMode,
} from "../src/services/purchases";
import { cacheEntitlements, hasPro } from "../src/domain/entitlements";
import {
  characterPacks,
  legalLinks,
  proCopy,
  storeCopy,
} from "../src/content/store";
import { characterInfo, characters } from "../src/content/characters";
import { CharacterAvatar } from "../src/features/CharacterAvatar";
import {
  Button,
  Card,
  Label,
  Page,
  Title,
  failure,
  goBack,
  row,
  useClock,
} from "../src/features/ui";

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

  const price = (id: string) =>
    products.find((p) => p.id === id)?.priceLabel ?? "스토어 가격";
  const available = (id: string) =>
    !busy && !loading && mode === "ready" && products.some((p) => p.id === id);
  const pro = hasPro(data.entitlements, now);

  async function buy(id: string) {
    if (busy) return;
    setBusy(true);
    try {
      const result = await purchase(id);
      if (!result.ok) {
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

  return (
    <Page>
      <Label>제발좀해</Label>
      <Title>{selectedPack?.title ?? "스토어"}</Title>
      <Card>
        <Label>{storeCopy.freeNote}</Label>
        <Label>
          지금 사용 가능: 엄마, 지도교수님
          {pro ? " · Pro 활성" : ""}
          {data.entitlements.packs.length
            ? " · " +
              data.entitlements.packs
                .map((id) => characters[id].name)
                .join(", ")
            : ""}
          {data.customCharacters.length
            ? " · 커스텀 " + data.customCharacters.length + "명"
            : ""}
        </Label>
        {loading ? <Label>스토어 확인 중…</Label> : mode !== "ready" && (
          <>
            <Label>{storeCopy.unavailable}</Label>
            <Button secondary title="다시 시도" onPress={() => setAttempt((n) => n + 1)} />
          </>
        )}
      </Card>

      {!selectedPack && <Card tone="#E8E4F5">
        <Label>{proCopy.title} · 구독 중 사용</Label>
        {proCopy.benefits.map((benefit) => (
          <Label key={benefit}>· {benefit}</Label>
        ))}
        <View style={row}>
          <Button
            title={`월간 ${price(proCopy.monthlyProductId)}`}
            disabled={!available(proCopy.monthlyProductId)}
            onPress={() => void buy(proCopy.monthlyProductId)}
          />
          <Button
            secondary
            title={`연간 ${price(proCopy.yearlyProductId)}`}
            disabled={!available(proCopy.yearlyProductId)}
            onPress={() => void buy(proCopy.yearlyProductId)}
          />
        </View>
        <Label>
          구독은 스토어 계정에 청구되고, 현재 기간이 끝나기 24시간 전에 해지하지
          않으면 자동 갱신돼요.
        </Label>
      </Card>}

      <Card>
        <Label>캐릭터 단건 팩 · 영구 소장</Label>
        {(selectedPack ? [selectedPack] : characterPacks).map((pack) => {
          const permanent = data.entitlements.packs.includes(pack.character);
          const status = permanent ? "영구 소장 중" : pro ? "구독 중 사용" : "단건 팩";
          const info = characterInfo(data, pack.character);
          return (
            <View
              key={pack.productId}
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <CharacterAvatar info={info} stage="calm" size={44} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontSize: 17, fontWeight: "700" }}>
                  {pack.title} · {status}
                </Text>
                <Label>{pack.tagline}</Label>
              </View>
              <Button
                secondary
                title={permanent ? "영구 소장 중" : selectedPack ? "영구 소장 · " + price(pack.productId) : "샘플 듣기"}
                disabled={permanent || (Boolean(selectedPack) && !available(pack.productId))}
                onPress={() => selectedPack ? void buy(pack.productId)
                  : router.push({ pathname: "/characters/sample", params: { character: pack.character } })}
              />
            </View>
          );
        })}
      </Card>

      <View style={row}>
        <Button
          secondary
          title={storeCopy.restore}
          disabled={busy}
          onPress={() => void restorePurchases()}
        />
        <Button
          secondary
          title="나만의 캐릭터"
          onPress={() => router.push("/characters/custom")}
        />
      </View>
      <Button
        secondary
        title={storeCopy.manage}
        onPress={() =>
          open(
            Platform.OS === "ios"
              ? "https://apps.apple.com/account/subscriptions"
              : "https://play.google.com/store/account/subscriptions",
          )
        }
      />
      <View style={row}>
        <Button
          secondary
          title="이용약관"
          onPress={() => open(legalLinks.terms)}
        />
        <Button
          secondary
          title="개인정보처리방침"
          onPress={() => open(legalLinks.privacy)}
        />
      </View>
      <Button secondary title="돌아가기" onPress={goBack} />
    </Page>
  );
}
