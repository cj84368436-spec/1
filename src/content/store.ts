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
    tagline: "운동 안 가면 회원권이 아깝다고 알려 주는 단골.",
  },
  {
    character: "roommate",
    productId: productIds.packRoommate,
    entitlement: entitlementIds.roommate,
    title: "결벽증 룸메 팩",
    tagline: "네 컵 하나로 하루 종일 잔소리하는 집주인.",
  },
  {
    character: "ex",
    productId: productIds.packEx,
    entitlement: entitlementIds.ex,
    title: "전 애인 팩",
    tagline: "말 한마디가 제일 아픈 사람. 그 사람이 맞다.",
  },
];

export const proCopy = {
  title: "제발좀해 Pro",
  monthlyProductId: productIds.proMonthly,
  yearlyProductId: productIds.proYearly,
  benefits: [
    "잠금 캐릭터 4종 전부 사용",
    "나만의 캐릭터 만들기·편집",
    "새 캐릭터·대사 업데이트 포함",
  ],
};

/** 커스텀 캐릭터 말투 선택지 — 대사 풀만 기본 캐릭터에서 빌린다. */
export const customTones: { id: PresetCharacter; label: string; sample: string }[] =
  [
    { id: "mom", label: "엄마 말투", sample: "밥은 먹었어? 그것부터 하고." },
    { id: "professor", label: "지도교수 말투", sample: "오늘 한 문장만 제출해 보죠." },
    { id: "boss", label: "팀장님 말투", sample: "마감은 준비를 기다려 주지 않습니다." },
    { id: "coach", label: "관장님 말투", sample: "말로 하는 운동은 근손실 온다." },
    { id: "roommate", label: "룸메 말투", sample: "그 컵 하나만 치우고 쉬어." },
    { id: "ex", label: "전 애인 말투", sample: "역시. 알던 사람이라 놀랍지도 않네." },
  ];

/**
 * 약관·방침 링크. 저장소 `docs/`에 함께 올린 문서를 가리킨다.
 * 스토어 심사에는 자체 도메인 페이지가 권장되므로 출시 전 교체 지점이다.
 */
export const legalLinks = {
  terms:
    "https://github.com/cj84368436-spec/1/blob/main/docs/terms-of-service.md",
  privacy:
    "https://github.com/cj84368436-spec/1/blob/main/docs/privacy-policy.md",
};

export const storeCopy = {
  title: "제발좀해 스토어",
  freeNote: "엄마·지도교수님, 변명·사채·복귀 미션, 기본 성적표 공유와 위젯은 계속 무료예요.",
  restore: "구매 복원",
  manage: "구독 관리",
  unavailable:
    "스토어 연결이 아직 설정되지 않았어요. 출시 빌드에서 구매할 수 있어요.",
  devFallback: "개발 모드라 결제 없이 화면만 확인하고 있어요.",
};
