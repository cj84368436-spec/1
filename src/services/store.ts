import { measure } from "../qaMetrics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import {
  AppDataV2,
  BehaviorEvent,
  behaviorKinds,
  categories,
  CharacterState,
  CustomCharacter,
  DataV1,
  DeadlineOutcome,
  DopamineLoan,
  emptyData,
  defaultSettings,
  NotificationSettings,
  repeats,
  EntitlementCache,
  excuseTypes,
  isCharacterId,
  isPresetCharacter,
  loanTickIds,
  LoanTick,
  presetCharacters,
  ReturnMission,
  sessionMinutes,
  sessionStatuses,
  Task,
  Session,
  WidgetSnapshot,
} from "../domain/types";
import { maxEvents } from "../domain/state";
import { migrateV1 } from "../domain/migrate";

export const key = "jebal:v2";
/** 손상된 v2 원본을 지우지 않고 남겨 두는 자리(다음 기동 때 한 번만 덮어쓴다). */
const backupKey = "jebal:v2:corrupt";
/** Phase 1 저장소 — 이관 원본으로만 읽고 지우지 않는다. */
export const legacyKey = "jebal:v1";
/** 더 이전 빌드(앱 이름이 '마감지도'였을 때)가 쓰던 키. 순서대로 찾는다. */
export const legacyKeys = [legacyKey, "deadline-guide:v1"] as const;

let current: AppDataV2 = emptyData();
let queue = Promise.resolve();
const listeners = new Set<() => void>();
function publish(next: AppDataV2) {
  current = next;
  listeners.forEach((listener) => listener());
}
export function useData() {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, snapshot);
}
export function snapshot() {
  return current;
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);
const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === "string" && (list as readonly string[]).includes(v);
const optionalNumber = (v: unknown) =>
  v === undefined ? undefined : isNumber(v) ? v : null;
const optionalString = (v: unknown) =>
  v === undefined ? undefined : typeof v === "string" ? v : null;

function sanitizeProof(value: unknown) {
  if (!isObject(value)) return undefined;
  if (value.kind === "photo" && value.uri === undefined) return { kind: "photo" as const };
  if (value.kind === "photo" && typeof value.uri === "string" && value.uri)
    return { kind: "photo" as const, uri: value.uri };
  if (
    value.kind === "focus" &&
    typeof value.sessionId === "string" &&
    value.sessionId
  )
    return { kind: "focus" as const, sessionId: value.sessionId };
  if (value.kind === "hold") return { kind: "hold" as const };
  return undefined;
}

/** 손상된 항목 하나만 버리기 위한 검증. 통과하면 앱이 안전하게 그릴 수 있는 Task. */
function sanitizeTask(value: unknown): Task | undefined {
  if (!isObject(value)) return undefined;
  if (typeof value.id !== "string" || !value.id) return undefined;
  if (typeof value.title !== "string" || !value.title.trim()) return undefined;
  if (!isOneOf(categories, value.category)) return undefined;
  if (!isCharacterId(value.character)) return undefined;
  if (!isNumber(value.createdAt) || !isNumber(value.due)) return undefined;
  const task: Task = {
    id: value.id,
    title: value.title,
    repeat: isOneOf(repeats, value.repeat) ? value.repeat : "none",
    category: value.category,
    character: value.character,
    createdAt: value.createdAt,
    due: value.due,
  };
  if (typeof value.seriesId === "string") task.seriesId = value.seriesId;
  if (typeof value.previousOccurrenceId === "string") task.previousOccurrenceId = value.previousOccurrenceId;
  if (typeof value.callsMuted === "boolean") task.callsMuted = value.callsMuted;
  if (isNumber(value.deadlineChangedAt)) task.deadlineChangedAt = value.deadlineChangedAt;
  if (typeof value.called === "boolean") task.called = value.called;
  if (typeof value.notification === "string")
    task.notification = value.notification;
  const deferred = optionalNumber(value.deferredUntil);
  if (deferred === null) return undefined;
  if (deferred !== undefined) task.deferredUntil = deferred;
  if (isObject(value.snooze) && isNumber(value.snooze.at)) {
    task.snooze = { at: value.snooze.at };
    if (typeof value.snooze.notification === "string") task.snooze.notification = value.snooze.notification;
  } else if (isNumber(value.snoozeAt)) {
    // 이전 버전은 마지막 스누즈의 예약 ID와 수신 여부를 마감 전화 필드에 썼다.
    task.snooze = { at: value.snoozeAt, notification: task.notification };
    delete task.notification;
    if (value.snoozeAt < task.due - 600000) delete task.called;
  }
  if (value.completion !== undefined) {
    if (!isObject(value.completion) || !isNumber(value.completion.at))
      return undefined;
    const proof = sanitizeProof(value.completion.proof);
    if (!proof) return undefined;
    task.completion = { at: value.completion.at, proof };
    const restored = value.completion.restored;
    if (isObject(restored) && isNumber(restored.failures)) {
      task.completion.restored = { failures: restored.failures };
      if (isNumber(restored.missingSince))
        task.completion.restored.missingSince = restored.missingSince;
    }
  }
  return task;
}

function sanitizeSession(value: unknown): Session | undefined {
  if (!isObject(value)) return undefined;
  if (typeof value.id !== "string" || !value.id) return undefined;
  if (typeof value.taskId !== "string" || !value.taskId) return undefined;
  if (!sessionMinutes.includes(value.minutes as Session["minutes"])) return undefined;
  if (
    !isNumber(value.start) ||
    !isNumber(value.end) ||
    !isNumber(value.exits) ||
    !isOneOf(sessionStatuses, value.status)
  )
    return undefined;
  const session: Session = {
    id: value.id,
    taskId: value.taskId,
    minutes: value.minutes as Session["minutes"],
    start: value.start,
    end: value.end,
    exits: Math.max(0, Math.floor(value.exits)),
    warn: value.warn === true,
    status: value.status,
  };
  if (typeof value.notification === "string")
    session.notification = value.notification;
  return session;
}

function sanitizeEvent(value: unknown): BehaviorEvent | undefined {
  if (!isObject(value)) return undefined;
  if (typeof value.id !== "string" || !value.id) return undefined;
  if (typeof value.actionId !== "string" || !value.actionId) return undefined;
  if (!isOneOf(behaviorKinds, value.kind) || !isNumber(value.at))
    return undefined;
  const event: BehaviorEvent = {
    id: value.id,
    actionId: value.actionId,
    kind: value.kind,
    at: value.at,
  };
  if (typeof value.taskId === "string") event.taskId = value.taskId;
  if (isCharacterId(value.characterId)) event.characterId = value.characterId;
  if (typeof value.source === "string") event.source = value.source;
  if (isOneOf(excuseTypes, value.excuseType)) event.excuseType = value.excuseType;
  return event;
}

function sanitizeOutcome(value: unknown): DeadlineOutcome | undefined {
  if (!isObject(value)) return undefined;
  if (typeof value.taskId !== "string" || !value.taskId) return undefined;
  if (!isCharacterId(value.characterId)) return undefined;
  if (!isNumber(value.due) || !isNumber(value.at)) return undefined;
  if (value.result !== "achieved" && value.result !== "missed")
    return undefined;
  const outcome: DeadlineOutcome = {
    taskId: value.taskId,
    characterId: value.characterId,
    due: value.due,
    result: value.result,
    at: value.at,
    counted: value.counted === true,
  };
  if (isNumber(value.completedAt)) outcome.completedAt = value.completedAt;
  return outcome;
}

function sanitizeTick(value: unknown): LoanTick | undefined {
  if (!isObject(value)) return undefined;
  if (!isOneOf(loanTickIds, value.id) || !isNumber(value.at)) return undefined;
  const tick: LoanTick = { id: value.id, at: value.at };
  if (isNumber(value.doneAt)) tick.doneAt = value.doneAt;
  if (typeof value.notification === "string")
    tick.notification = value.notification;
  return tick;
}

function sanitizeLoan(value: unknown): DopamineLoan | undefined {
  if (!isObject(value)) return undefined;
  if (typeof value.id !== "string" || !value.id) return undefined;
  if (typeof value.taskId !== "string" || !value.taskId) return undefined;
  if (!isCharacterId(value.characterId)) return undefined;
  if (typeof value.actionId !== "string" || !value.actionId) return undefined;
  if (
    !isNumber(value.takenAt) ||
    !isNumber(value.returnAt) ||
    !isNumber(value.principalMinutes) ||
    !isNumber(value.tickMinutes) ||
    !Array.isArray(value.ticks)
  )
    return undefined;
  const ticks = value.ticks
    .map(sanitizeTick)
    .filter((t): t is LoanTick => t !== undefined);
  if (ticks.length === 0) return undefined;
  const loan: DopamineLoan = {
    id: value.id,
    taskId: value.taskId,
    characterId: value.characterId,
    actionId: value.actionId,
    takenAt: value.takenAt,
    returnAt: value.returnAt,
    principalMinutes: value.principalMinutes,
    tickMinutes: value.tickMinutes,
    ticks,
  };
  if (isNumber(value.closedAt)) loan.closedAt = value.closedAt;
  if (
    value.closedReason === "repaid" ||
    value.closedReason === "task_done" ||
    value.closedReason === "cancelled"
  )
    loan.closedReason = value.closedReason;
  return loan;
}

function sanitizeCharacterState(value: unknown): CharacterState | undefined {
  if (!isObject(value)) return undefined;
  if (!isCharacterId(value.characterId) || !isNumber(value.failures))
    return undefined;
  const state: CharacterState = {
    characterId: value.characterId,
    failures: Math.max(0, Math.floor(value.failures)),
  };
  for (const field of ["missingSince", "runawayAt", "returnedAt", "lastOutcomeDue"] as const) {
    const n = optionalNumber(value[field]);
    if (n === null) return undefined;
    if (n !== undefined) state[field] = n;
  }
  return state;
}

function sanitizeMission(value: unknown): ReturnMission | undefined {
  if (!isObject(value)) return undefined;
  if (typeof value.id !== "string" || !value.id) return undefined;
  if (!isCharacterId(value.characterId)) return undefined;
  if (typeof value.title !== "string" || !value.title) return undefined;
  if (!isNumber(value.createdAt)) return undefined;
  const mission: ReturnMission = {
    id: value.id,
    characterId: value.characterId,
    title: value.title,
    createdAt: value.createdAt,
  };
  if (value.verification !== undefined) {
    if (!isObject(value.verification) || !isNumber(value.verification.at))
      return undefined;
    if (value.verification.kind === "photo" && value.verification.uri === undefined)
      mission.verification = { kind: "photo", at: value.verification.at };
    else if (
      value.verification.kind === "photo" &&
      typeof value.verification.uri === "string" &&
      value.verification.uri
    )
      mission.verification = { kind: "photo", uri: value.verification.uri, at: value.verification.at };
    else if (value.verification.kind === "hold")
      mission.verification = { kind: "hold", at: value.verification.at };
    else return undefined;
  }
  if (isNumber(value.completedAt)) mission.completedAt = value.completedAt;
  return mission;
}

function sanitizeCustomCharacter(value: unknown): CustomCharacter | undefined {
  if (!isObject(value)) return undefined;
  if (!isCharacterId(value.id) || isPresetCharacter(value.id)) return undefined;
  if (typeof value.name !== "string" || !value.name.trim()) return undefined;
  if (!isOneOf(presetCharacters, value.tone)) return undefined;
  if (!isNumber(value.createdAt)) return undefined;
  const custom: CustomCharacter = {
    id: value.id,
    name: value.name.slice(0, 20),
    tone: value.tone,
    createdAt: value.createdAt,
  };
  if (typeof value.photoUri === "string") custom.photoUri = value.photoUri;
  return custom;
}

function sanitizeWidget(value: unknown): WidgetSnapshot | undefined {
  if (!isObject(value)) return undefined;
  if (!isNumber(value.generatedAt) || !isNumber(value.dueToday)) return undefined;
  if (!isNumber(value.debtMinutes) || typeof value.link !== "string")
    return undefined;
  if (typeof value.line !== "string") return undefined;
  const widget: WidgetSnapshot = {
    generatedAt: value.generatedAt,
    dueToday: value.dueToday,
    debtMinutes: value.debtMinutes,
    line: value.line,
    link: value.link,
  };
  if (isObject(value.nearest)) {
    const n = value.nearest;
    if (
      typeof n.taskId === "string" &&
      typeof n.title === "string" &&
      isNumber(n.minutesLeft) &&
      isCharacterId(n.characterId)
    )
      {
        widget.nearest = {
          taskId: n.taskId,
          title: n.title,
          minutesLeft: n.minutesLeft,
          characterId: n.characterId,
        };
        if (isNumber(n.due)) widget.nearest.due = n.due;
      }
  }
  if (isObject(value.runaway)) {
    const r = value.runaway;
    if (
      isCharacterId(r.characterId) &&
      typeof r.name === "string" &&
      typeof r.mission === "string"
    )
      widget.runaway = {
        characterId: r.characterId,
        name: r.name,
        mission: r.mission,
      };
  }
  return widget;
}

function sanitizeEntitlements(value: unknown): EntitlementCache {
  const fallback: EntitlementCache = {
    pro: false,
    packs: [],
    updatedAt: 0,
    source: "none",
  };
  if (!isObject(value)) return fallback;
  const packs = Array.isArray(value.packs)
    ? value.packs.filter(isPresetCharacter)
    : [];
  const ent: EntitlementCache = {
    pro: value.pro === true,
    packs: [...new Set(packs)],
    updatedAt: isNumber(value.updatedAt) ? value.updatedAt : 0,
    source:
      value.source === "store" || value.source === "cache" ? value.source : "none",
  };
  if (isNumber(value.proExpiresAt)) ent.proExpiresAt = value.proExpiresAt;
  return ent;
}

function readSettings(value: unknown, existingTasks: boolean): NotificationSettings {
  const settings = { ...defaultSettings, prompted: existingTasks };
  if (!isObject(value)) return settings;
  if (typeof value.enabled === "boolean") settings.enabled = value.enabled;
  if (typeof value.prompted === "boolean") settings.prompted = value.prompted;
  for (const key of ["quietStart", "quietEnd"] as const) {
    const minute = value[key];
    if (isNumber(minute) && Number.isInteger(minute) && minute >= 0 && minute < 1440)
      settings[key] = minute;
  }
  if (value.dailyLimit === null || value.dailyLimit === 3 || value.dailyLimit === 5)
    settings.dailyLimit = value.dailyLimit;
  return settings;
}

type Parsed<T> = { data: T; dropped: number };

function collect<T>(
  list: unknown,
  sanitize: (value: unknown) => T | undefined,
  dedupe?: (value: T) => string,
): { items: T[]; dropped: number } {
  if (!Array.isArray(list)) return { items: [], dropped: 0 };
  const items: T[] = [];
  const seen = new Set<string>();
  let dropped = 0;
  for (const item of list) {
    const value = sanitize(item);
    if (!value) {
      dropped++;
      continue;
    }
    if (dedupe) {
      const id = dedupe(value);
      if (seen.has(id)) {
        dropped++;
        continue;
      }
      seen.add(id);
    }
    items.push(value);
  }
  return { items, dropped };
}

/** 저장 문자열 → v2 데이터. 형식이 깨졌으면 null(초기화 필요). */
function parse(raw: string): Parsed<AppDataV2> | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(value)) return null;
  if (value.version !== 2) return null;
  if (!Array.isArray(value.tasks) || !Array.isArray(value.sessions))
    return null;
  let dropped = 0;
  const tasks = collect(value.tasks, sanitizeTask, (t) => t.id);
  const sessions = collect(value.sessions, sanitizeSession, (s) => s.id);
  const events = collect(value.events, sanitizeEvent, (e) => e.actionId);
  const outcomes = collect(value.outcomes, sanitizeOutcome, (o) => o.taskId);
  const loans = collect(value.loans, sanitizeLoan, (l) => l.id);
  const characterStates = collect(
    value.characterStates,
    sanitizeCharacterState,
    (s) => s.characterId,
  );
  const missions = collect(value.missions, sanitizeMission, (m) => m.id);
  const customCharacters = collect(
    value.customCharacters,
    sanitizeCustomCharacter,
    (c) => c.id,
  );
  for (const part of [
    tasks,
    sessions,
    events,
    outcomes,
    loans,
    characterStates,
    missions,
    customCharacters,
  ])
    dropped += part.dropped;

  const data: AppDataV2 = {
    version: 2,
    callHistory: Array.isArray(value.callHistory) ? value.callHistory.flatMap(entry =>
      isObject(entry) && typeof entry.key === "string" && isNumber(entry.at)
        ? [{key: entry.key, at:entry.at}] : []
    ) : [],
    settings: readSettings(value.settings, tasks.items.length > 0),
    ...(value.firstRewardSeen === true || tasks.items.some(t => t.completion) ? {firstRewardSeen:true} : {}),
    onboarded: value.onboarded === true,
    tasks: tasks.items,
    sessions: sessions.items,
    events: events.items.slice(-maxEvents),
    outcomes: outcomes.items,
    loans: loans.items,
    characterStates: characterStates.items,
    missions: missions.items,
    customCharacters: customCharacters.items,
    entitlements: sanitizeEntitlements(value.entitlements),
    judgedFrom: isNumber(value.judgedFrom) ? value.judgedFrom : 0,
  };
  const trial = value.trial;
  if (isObject(trial) && isNumber(trial.end) &&
      (trial.character === "mom" || trial.character === "professor" || trial.character === "boss")) {
    data.trial = { character: trial.character, end: trial.end };
    if (isNumber(trial.completedAt)) data.trial.completedAt = trial.completedAt;
  }
  if (value.widget !== undefined) {
    const widget = sanitizeWidget(value.widget);
    if (widget) data.widget = widget;
    else dropped++;
  }
  return { data, dropped };
}

/** 사용자가 고른 백업은 손상된 항목을 조용히 버리는 대신 전체를 거부한다. */
export function parseBackup(raw: string): AppDataV2 {
  const value: unknown = JSON.parse(raw);
  const collections = ["tasks", "sessions", "events", "outcomes", "loans", "characterStates", "missions", "customCharacters"];
  if (!isObject(value) || collections.some(key => !Array.isArray(value[key])))
    throw Error("올바른 제발좀해 백업 파일을 선택해 주세요.");
  const parsed = parse(raw);
  if (!parsed || parsed.dropped > 0) throw Error("손상된 백업은 복원할 수 없어요.");
  return parsed.data;
}

/** v1 저장 문자열 → 검증된 DataV1. 항목 단위로 깨진 것은 버린다. */
function parseV1(raw: string): Parsed<DataV1> | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(value) || value.version !== 1) return null;
  if (!Array.isArray(value.tasks) || !Array.isArray(value.sessions))
    return null;
  const tasks = collect(value.tasks, sanitizeTask, (t) => t.id);
  const sessions = collect(value.sessions, sanitizeSession, (s) => s.id);
  return {
    data: {
      version: 1,
      onboarded: value.onboarded === true,
      tasks: tasks.items,
      sessions: sessions.items,
    },
    dropped: tasks.dropped + sessions.dropped,
  };
}

async function backup(raw: string) {
  try {
    await AsyncStorage.setItem(backupKey, raw);
    return true;
  } catch {
    return false;
  }
}

async function requireBackup(raw: string) {
  if (!(await backup(raw))) throw new Error("백업할 공간이 부족해요. 원본은 그대로 두었어요.");
}

async function save(data: AppDataV2) {
  await AsyncStorage.setItem(key, JSON.stringify(data));
}

export type Recovery = "ok" | "repaired" | "reset" | "migrated";

/**
 * 앱 시작 시 1회. 어떤 경우에도 "영구 진입 불가"로 끝나지 않게 한다.
 * - v2가 없고 v1이 있으면 v1을 검증해 v2로 이관하고 저장한다(migrated).
 * - v2가 깨졌으면 원본을 백업하고 빈 데이터로 기동한다(reset).
 * - 일부 항목만 깨졌으면 그 항목만 버리고 정리된 상태를 다시 저장한다(repaired).
 */
export async function hydrate(): Promise<Recovery> {
  const raw = await AsyncStorage.getItem(key);
  if (raw !== null) {
    const parsed = parse(raw);
    if (!parsed) {
      await requireBackup(raw);
      const blank = emptyData();
      await save(blank);
      publish(blank);
      measure("reset");
      return "reset";
    }
    if (parsed.dropped > 0) {
      await requireBackup(raw);
      await save(parsed.data);
      publish(parsed.data);
      return "repaired";
    }
    publish(parsed.data);
    return "ok";
  }

  let legacy: string | null = null;
  for (const candidate of legacyKeys) {
    legacy = await AsyncStorage.getItem(candidate);
    if (legacy) break;
  }
  if (!legacy) return "ok";
  const v1 = parseV1(legacy);
  if (!v1) {
    await requireBackup(legacy);
    const blank = emptyData();
    await save(blank);
    publish(blank);
    measure("reset");
    return "reset";
  }
  const migrated = migrateV1(v1.data, Date.now());
  if (v1.dropped > 0) await requireBackup(legacy);
  await save(migrated);
  publish(migrated);
  return "migrated";
}

/** 오류 화면의 "데이터 초기화" — 원본은 백업하고 빈 데이터로 되돌린다. */
export async function reset() {
  const transaction = queue.then(async () => {
    const raw = await AsyncStorage.getItem(key);
    if (raw !== null) await requireBackup(raw);
    const blank = emptyData(Date.now());
    await save(blank);
    publish(blank);
    measure("reset");
  });
  queue = transaction.catch(() => {});
  return transaction;
}

export function update(change: (data: AppDataV2) => AppDataV2) {
  const transaction = queue.then(async () => {
    const next = change(current);
    if (next === current) return;
    await AsyncStorage.setItem(key, JSON.stringify(next));
    if (!current.onboarded && next.onboarded) measure("onboard");
    publish(next);
  });
  queue = transaction.catch(() => {});
  return transaction;
}
