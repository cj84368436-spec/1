export const categories = ["논문·공부", "회사", "운동", "집안일", "기타"] as const;
export type Category = (typeof categories)[number];

export const presetCharacters = [
  "mom",
  "professor",
  "boss",
  "coach",
  "roommate",
  "ex",
] as const;
/** 기본 제공 캐릭터(Phase 2에서 잠금 캐릭터 4종은 팩·Pro로 연다). */
export type PresetCharacter = (typeof presetCharacters)[number];
/** 예전 이름. 지금은 기본 캐릭터 6명만 가리킨다. */
export type Character = PresetCharacter;
export const characterIds = presetCharacters;

/**
 * 할 일에 배정되는 캐릭터. 기본 6명 또는 사용자가 만든 `custom:<uuid>`.
 * 저장 데이터에는 이 값만 남기고, 표시 정보는 `src/content/characters.ts`가 푼다.
 */
export type CharacterId = PresetCharacter | `custom:${string}`;

export const stages = ["calm", "urgent", "frenzy"] as const;
export type Stage = (typeof stages)[number];

export const proofKinds = ["photo", "focus", "hold"] as const;
export type Proof =
  | { kind: "photo"; uri?: string }
  | { kind: "focus"; sessionId: string }
  | { kind: "hold" };

export const repeats = ["none", "daily", "weekly"] as const;
export type Repeat = (typeof repeats)[number];

export interface NotificationSettings {
  enabled: boolean;
  prompted: boolean;
  quietStart: number;
  quietEnd: number;
  dailyLimit: 3 | 5 | null;
}

export const defaultSettings: NotificationSettings = {
  enabled: true, prompted: false, quietStart: 23 * 60, quietEnd: 7 * 60, dailyLimit: 3,
};

export interface Task {
  repeat: Repeat;
  seriesId?: string;
  previousOccurrenceId?: string;
  callsMuted?: boolean;
  snooze?: { at: number; notification?: string };
  deadlineChangedAt?: number;
  id: string;
  title: string;
  category: Category;
  character: CharacterId;
  createdAt: number;
  due: number;
  called?: boolean;
  notification?: string;
  completion?: {
    at: number;
    proof: Proof;
    /** 완료가 지워 주던 캐릭터 상태. 완료를 취소하면 이 값으로 되돌린다. */
    restored?: { failures: number; missingSince?: number };
  };
  /** 도파민 사채 유예가 끝나는 시각. 이 시각 전에는 자동 전화·마감 알림을 띄우지 않는다. */
  deferredUntil?: number;
}

export const sessionMinutes = [2, 15, 25, 50] as const;
export type SessionMinutes = (typeof sessionMinutes)[number];
export const sessionStatuses = ["running", "finished", "cancelled"] as const;
export type SessionStatus = (typeof sessionStatuses)[number];
export interface Session {
  id: string;
  taskId: string;
  minutes: SessionMinutes;
  start: number;
  end: number;
  exits: number;
  warn: boolean;
  status: SessionStatus;
  /** 타이머 종료 알림 예약 id(있으면 취소에 쓴다). */
  notification?: string;
}

/** 변명 유형 — 자유 입력도 기기 안에서 이 다섯 가지로만 분류해 저장한다. */
export const excuseTypes = [
  "tired",
  "busy",
  "unprepared",
  "tomorrow",
  "other",
] as const;
export type ExcuseType = (typeof excuseTypes)[number];

export const behaviorKinds = [
  "call_declined",
  "postponed",
  "excuse",
  "loan_taken",
  "loan_repaid",
  "focus_exit",
  "runaway",
  "return_mission",
  "reassigned",
] as const;
export type BehaviorKind = (typeof behaviorKinds)[number];

/**
 * 사용자가 한 행동 하나. `actionId`가 같으면 한 번만 쌓인다
 * (알림 재탭·버튼 연타·앱 재시작에 같은 거절이 여러 번 집계되지 않게).
 */
export interface BehaviorEvent {
  id: string;
  actionId: string;
  kind: BehaviorKind;
  at: number;
  taskId?: string;
  characterId?: CharacterId;
  /** 유입 경로: call / notification / home / excuse / loan. */
  source?: string;
  /** 변명은 원문을 저장하지 않고 분류 결과만 남긴다. */
  excuseType?: ExcuseType;
}

/**
 * 할 일 하나의 마감 결과. 앱을 며칠 만에 열어도 지난 마감을 시간순으로 확정하고
 * 이미 확정한 결과는 다시 집계하지 않는다.
 */
export interface DeadlineOutcome {
  taskId: string;
  characterId: CharacterId;
  due: number;
  result: "achieved" | "missed";
  at: number;
  completedAt?: number;
  /**
   * v2 이관 전에 이미 지나간 마감은 false — 기록만 남기고
   * 연속 실패·달성률에는 넣지 않는다(업데이트 직후 캐릭터가 갑자기 가출하지 않게).
   */
  counted: boolean;
}

export const loanTickIds = ["first", "second"] as const;
export type LoanTickId = (typeof loanTickIds)[number];
export interface LoanTick {
  id: LoanTickId;
  at: number;
  doneAt?: number;
  /** 백그라운드에서 울릴 로컬 알림 예약 id. */
  notification?: string;
}

export interface DopamineLoan {
  id: string;
  taskId: string;
  characterId: CharacterId;
  actionId: string;
  takenAt: number;
  /** 빌린 시간이 끝나고 이자 재촉이 시작되는 시각. */
  returnAt: number;
  principalMinutes: number;
  /** 복귀 후 추가 재촉까지의 간격(분). */
  tickMinutes: number;
  ticks: LoanTick[];
  closedAt?: number;
  closedReason?: "repaid" | "task_done" | "cancelled";
}

export interface CharacterState {
  characterId: CharacterId;
  /** 연속으로 마감을 놓친 횟수(기한 내 완료 시 0). */
  failures: number;
  missingSince?: number;
  runawayAt?: number;
  returnedAt?: number;
  /** 마지막으로 집계한 마감 시각 — 늦게 확정된 과거 마감이 순서를 거스르지 않게. */
  lastOutcomeDue?: number;
}

export interface MissionProof {
  kind: "photo" | "hold";
  /** photo면 기기 안 사진 경로, hold면 인증 시각. */
  uri?: string;
  at: number;
}

export interface ReturnMission {
  id: string;
  characterId: CharacterId;
  title: string;
  createdAt: number;
  verification?: MissionProof;
  completedAt?: number;
}

export interface CustomCharacter {
  id: CharacterId;
  name: string;
  /** 기기 안 사진 경로. 구독이 끝나도 지우지 않는다. */
  photoUri?: string;
  /** 대사 말투를 빌려 올 기본 캐릭터. */
  tone: PresetCharacter;
  createdAt: number;
}

/** 위젯이 읽는 작은 스냅샷(React 화면을 위젯에 그릴 수 없어 따로 둔다). */
export interface WidgetSnapshot {
  generatedAt: number;
  /** 오늘 마감인 미완료 할 일 수. */
  dueToday: number;
  /** 아직 갚지 않은 딴짓 빚(분). */
  debtMinutes: number;
  nearest?: {
    taskId: string;
    title: string;
    /** 스냅샷을 만든 시각 기준 남은 시간. 위젯이 오래 떠 있으면 `due`로 다시 계산한다. */
    minutesLeft: number;
    /** 마감 시각. 네이티브 위젯이 지금 시각으로 남은 시간을 다시 센다(이전 스냅샷에는 없다). */
    due?: number;
    characterId: CharacterId;
  };
  runaway?: { characterId: CharacterId; name: string; mission: string };
  /** 중형 위젯에 들어가는 캐릭터 한줄평. */
  line: string;
  /** 탭했을 때 열 딥링크. */
  link: string;
}

export interface EntitlementCache {
  pro: boolean;
  /** Pro 만료 시각(모르면 없음). */
  proExpiresAt?: number;
  /** 단건으로 산 기본 캐릭터. */
  packs: PresetCharacter[];
  updatedAt: number;
  source: "none" | "store" | "cache";
}

/** Phase 1 저장 형식 — 이관에만 쓴다. */
export interface DataV1 {
  version: 1;
  onboarded: boolean;
  tasks: Task[];
  sessions: Session[];
}

export type TrialCharacter = "mom" | "professor" | "boss";

/** Phase 2 저장 형식(`jebal:v2`). */
export interface AppDataV2 {
  version: 2;
  callHistory: { key: string; at: number }[];
  settings: NotificationSettings;
  firstRewardSeen?: boolean;
  trial?: { character: TrialCharacter; end: number; completedAt?: number };
  onboarded: boolean;
  tasks: Task[];
  sessions: Session[];
  events: BehaviorEvent[];
  outcomes: DeadlineOutcome[];
  loans: DopamineLoan[];
  characterStates: CharacterState[];
  missions: ReturnMission[];
  customCharacters: CustomCharacter[];
  widget?: WidgetSnapshot;
  entitlements: EntitlementCache;
  /**
   * 연속 실패 판정을 시작하는 시각. 이관 시점으로 잡아
   * 예전에 놓친 마감 때문에 캐릭터가 갑자기 가출하지 않게 한다.
   */
  judgedFrom: number;
}

export type Data = AppDataV2;

export const noEntitlements: EntitlementCache = {
  pro: false,
  packs: [],
  updatedAt: 0,
  source: "none",
};

export function emptyData(judgedFrom = 0): AppDataV2 {
  return {
    version: 2,
    callHistory: [],
    settings: { ...defaultSettings },
    onboarded: false,
    tasks: [],
    sessions: [],
    events: [],
    outcomes: [],
    loans: [],
    characterStates: [],
    missions: [],
    customCharacters: [],
    entitlements: { ...noEntitlements, packs: [] },
    judgedFrom,
  };
}

export const empty: AppDataV2 = emptyData();

export function isPresetCharacter(id: string): id is PresetCharacter {
  return (presetCharacters as readonly string[]).includes(id);
}

export function isCustomCharacterId(id: string): id is `custom:${string}` {
  return id.startsWith("custom:") && id.length > "custom:".length;
}

export function isCharacterId(value: unknown): value is CharacterId {
  return (
    typeof value === "string" &&
    (isPresetCharacter(value) || isCustomCharacterId(value))
  );
}
