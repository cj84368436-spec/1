import type { PresetCharacter } from "../domain/types";

/** RevenueCat 상품 식별자 — 스토어 콘솔에 같은 ID로 등록해야 한다. */
export const productIds = {
  proMonthly: "jebal_pro_monthly",
  proYearly: "jebal_pro_yearly",
  packBoss: "jebal_pack_boss",
  packCoach: "jebal_pack_coach",
  packRoommate: "jebal_pack_roommate",
  packEx: "jebal_pack_ex",
} as const;

export const entitlementIds = {
  pro: "pro",
  boss: "pack_boss",
  coach: "pack_coach",
  roommate: "pack_roommate",
  ex: "pack_ex",
} as const;

export interface PackCopy {
  character: PresetCharacter;
  productId: string;
  entitlement: string;
  title: string;
  tagline: string;
}

export const characterPacks: PackCopy[] = [
  {
    character: "boss",
    productId: productIds.packBoss,
    entitlement: entitlementIds.boss,
    title: "팀장님 팩",
    tagline: "퇴근은 칼같이, 보고서는 내일로. 그 목소리를 영구 소장.",
  },
  {
    character: "coach",
    productId: productIds.packCoach,
    entitlement: entitlementIds.coach,
    title: "헬스장 관장님 팩",
    tagline: "무슨 일이든 끝낼 때까지 목청껏 재촉합니다.",
  },
  {
    character: "roommate",
    productId: productIds.packRoommate,
    entitlement: entitlementIds.roommate,
    title: "결벽증 룸메 팩",
    tagline: "네 할 일이랑 너보다 더 친해진 룸메이트.",
  },
  {
    character: "ex",
    productId: productIds.packEx,
    entitlement: entitlementIds.ex,
    title: "전 애인 팩",
    tagline: "말 한마디가 제일 아픈 사람. 그 사람이 맞다.",
  },
];

/**
 * 스토어 콘솔에 등록할 기준 가격(원). RevenueCat이 실제 가격을 주지 못하는
 * 환경(웹 미리보기·상품 미등록·네트워크 실패)에서도 금액을 보여 주려고 둔다.
 * 실제 결제 금액은 스토어가 정한 값이 먼저고, 이 값은 화면 표시용이다.
 */
export const listPrices: Record<string, string> = {
  [productIds.proMonthly]: "₩3,900/월",
  [productIds.proYearly]: "₩29,000/년",
  [productIds.packBoss]: "₩2,200",
  [productIds.packCoach]: "₩2,200",
  [productIds.packRoommate]: "₩2,200",
  [productIds.packEx]: "₩2,200",
};

/** 상품 가격을 못 받았을 때 화면에 쓰는 기준 가격. 모르는 상품이면 undefined. */
export function listPrice(productId: string): string | undefined {
  return listPrices[productId];
}

export const proCopy = {
  title: "제발좀해 Pro",
  monthlyProductId: productIds.proMonthly,
  yearlyProductId: productIds.proYearly,
  benefits: [
    "사진·이름·말투로 내 캐릭터 만들기",
    "잠금 캐릭터 4종 전부 사용",
    "새 캐릭터·대사 업데이트 포함",
  ],
};

/** 커스텀 캐릭터 말투 선택지 — 대사 풀만 기본 캐릭터에서 빌린다. */
export const customTones: { id: PresetCharacter; label: string; sample: string }[] =
  [
    { id: "mom", label: "엄마 말투", sample: "밥은 먹었어? 그것부터 하고." },
    { id: "professor", label: "지도교수 말투", sample: "혹시 이 과목 청강하십니까?" },
    { id: "boss", label: "팀장님 말투", sample: "마감은 준비를 기다려 주지 않습니다." },
    { id: "coach", label: "관장님 말투", sample: "회원님 목표인데 왜 제 목이 쉬죠?" },
    { id: "roommate", label: "룸메 말투", sample: "이거 언제 나가? 월세 세 등분 하게." },
    { id: "ex", label: "전 애인 말투", sample: "역시. 알던 사람이라 놀랍지도 않네." },
  ];

export const legalLinks = {
  terms: "https://cj84368436-spec.github.io/1/terms.html",
  privacy: "https://cj84368436-spec.github.io/1/privacy.html",
};

export const storeCopy = {
  title: "제발좀해 스토어",
  freeNote: "엄마·지도교수님의 기본 전화와 집중, 변명·사채·복귀 미션, 기본 성적표 공유와 위젯은 계속 무료예요.",
  restore: "구매 복원",
  manage: "구독 관리",
  unavailable:
    "지금은 스토어에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.",
  webNote:
    "결제는 앱에서만 가능해요. 최종 가격은 Google Play에서 확인하세요.",
  priceNote:
    "표시한 금액은 앱에 안내된 기준 가격이에요. 실제 결제 금액은 스토어에서 확인할 수 있어요.",
};
