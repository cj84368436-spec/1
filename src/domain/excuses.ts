import type { ExcuseType } from "./types";

export interface ExcusePreset {
  type: Exclude<ExcuseType, "other">;
  label: string;
  /** 프리셋을 눌렀을 때 대화창에 채워 넣는 예시 문장. */
  sample: string;
}

/** Phase 2 설계안의 프리셋 4종. */
export const excusePresets: ExcusePreset[] = [
  { type: "tired", label: "피곤함", sample: "너무 피곤해서 내일 할게" },
  { type: "busy", label: "시간 부족", sample: "오늘은 시간이 없어" },
  { type: "unprepared", label: "준비 부족", sample: "준비가 덜 돼서 못 하겠어" },
  { type: "tomorrow", label: "내일 할게", sample: "내일 아침에 바로 할게" },
];

/**
 * 자유 입력은 기기 안에서 키워드로만 분류한다(외부 전송·AI 호출 없음).
 * 설계안의 예시대로 "너무 피곤해서 내일 할게"는 피곤함으로 분류하므로
 * 피곤함 > 시간 부족 > 준비 부족 > 내일 순으로 먼저 걸리는 유형을 고른다.
 */
export const excuseKeywords: Record<
  Exclude<ExcuseType, "other">,
  readonly string[]
> = {
  tired: [
    "피곤",
    "피곤해",
    "졸려",
    "졸리",
    "지쳐",
    "지쳤",
    "힘들",
    "힘드",
    "쉬고",
    "쉬어야",
    "눈이 안",
    "몸이 안",
    "컨디션",
  ],
  busy: [
    "시간이 없",
    "시간 없",
    "바빠",
    "바쁘",
    "늦게",
    "야근",
    "약속",
    "일정",
    "회의",
    "출장",
  ],
  unprepared: [
    "준비",
    "자료",
    "기획",
    "정리 안",
    "못 했",
    "못했",
    "아직 안",
    "생각을 못",
    "머리가 안",
    "어떻게 할지",
  ],
  tomorrow: [
    "내일",
    "나중",
    "다음에",
    "주말에",
    "월요일",
    "아침에",
    "미루",
    "다음 주",
  ],
};

function normalize(text: string) {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

/** 자유 입력 → 변명 유형. 걸리는 키워드가 없으면 other. */
export function classifyExcuse(text: string): ExcuseType {
  const value = normalize(text);
  if (!value) return "other";
  for (const type of ["tired", "busy", "unprepared", "tomorrow"] as const) {
    if (excuseKeywords[type].some((word) => value.includes(word))) return type;
  }
  return "other";
}

export function presetOf(type: ExcuseType): ExcusePreset | undefined {
  return excusePresets.find((preset) => preset.type === type);
}

export function excuseLabel(type: ExcuseType) {
  if (type === "other") return "그냥";
  return excusePresets.find((p) => p.type === type)?.label ?? "그냥";
}
