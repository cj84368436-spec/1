import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import {
  categories,
  characterIds,
  Data,
  empty,
  sessionMinutes,
  sessionStatuses,
  Task,
  Session,
} from "../domain/types";

const key = "jebal:v1";
/** 손상된 원본을 지우지 않고 남겨 두는 자리(다음 기동 때 한 번만 덮어쓴다). */
const backupKey = "jebal:v1:corrupt";

let current = empty;
let queue = Promise.resolve();
const listeners = new Set<() => void>();
function publish(next: Data) {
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

function sanitizeProof(value: unknown) {
  if (!isObject(value)) return undefined;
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
  if (!isOneOf(characterIds, value.character)) return undefined;
  if (!isNumber(value.createdAt) || !isNumber(value.due)) return undefined;
  const task: Task = {
    id: value.id,
    title: value.title,
    category: value.category,
    character: value.character,
    createdAt: value.createdAt,
    due: value.due,
  };
  if (typeof value.called === "boolean") task.called = value.called;
  if (typeof value.notification === "string")
    task.notification = value.notification;
  if (value.completion !== undefined) {
    if (!isObject(value.completion) || !isNumber(value.completion.at))
      return undefined;
    const proof = sanitizeProof(value.completion.proof);
    if (!proof) return undefined;
    task.completion = { at: value.completion.at, proof };
  }
  return task;
}

function sanitizeSession(value: unknown): Session | undefined {
  if (!isObject(value)) return undefined;
  if (typeof value.id !== "string" || !value.id) return undefined;
  if (typeof value.taskId !== "string" || !value.taskId) return undefined;
  if (!sessionMinutes.includes(value.minutes as 15 | 25 | 50)) return undefined;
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

type Parsed = { data: Data; dropped: number };

/**
 * 저장 문자열 → 데이터.
 * 형식 자체가 깨졌으면 null(초기화 필요), 일부 항목만 깨졌으면 그 항목만 버리고
 * dropped에 개수를 남긴다(원본은 호출부가 백업).
 */
function parse(raw: string): Parsed | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(value)) return null;
  if (value.version !== 1) return null;
  if (!Array.isArray(value.tasks) || !Array.isArray(value.sessions))
    return null;
  const tasks: Task[] = [];
  const sessions: Session[] = [];
  let dropped = 0;
  for (const item of value.tasks) {
    const task = sanitizeTask(item);
    task ? tasks.push(task) : dropped++;
  }
  for (const item of value.sessions) {
    const session = sanitizeSession(item);
    session ? sessions.push(session) : dropped++;
  }
  return {
    data: {
      version: 1,
      onboarded: value.onboarded === true,
      tasks,
      sessions,
    },
    dropped,
  };
}

async function backup(raw: string) {
  try {
    await AsyncStorage.setItem(backupKey, raw);
  } catch {
    // 백업 실패가 앱 진입을 막지 않게 한다.
  }
}

export type Recovery = "ok" | "repaired" | "reset";

/**
 * 앱 시작 시 1회. 어떤 경우에도 "영구 진입 불가"로 끝나지 않게 한다.
 * - 저장소 읽기 자체가 실패하면 예외를 그대로 올려 화면이 초기화 버튼을 보여 준다.
 * - 내용이 깨졌으면 원본을 백업하고 빈 데이터로 기동한다(reset).
 * - 일부 항목만 깨졌으면 그 항목만 버리고 정리된 상태를 다시 저장한다(repaired).
 */
export async function hydrate(): Promise<Recovery> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return "ok";
  const parsed = parse(raw);
  if (!parsed) {
    await backup(raw);
    publish(empty);
    return "reset";
  }
  if (parsed.dropped > 0) {
    await backup(raw);
    await AsyncStorage.setItem(key, JSON.stringify(parsed.data)).catch(() => {});
    publish(parsed.data);
    return "repaired";
  }
  publish(parsed.data);
  return "ok";
}

/** 오류 화면의 "데이터 초기화" — 원본은 백업하고 빈 데이터로 되돌린다. */
export async function reset() {
  const raw = await AsyncStorage.getItem(key).catch(() => null);
  if (raw) await backup(raw);
  await AsyncStorage.setItem(key, JSON.stringify(empty)).catch(() => {});
  publish(empty);
}

export function update(change: (data: Data) => Data) {
  const transaction = queue.then(async () => {
    const next = change(current);
    if (next === current) return;
    await AsyncStorage.setItem(key, JSON.stringify(next));
    publish(next);
  });
  queue = transaction.catch(() => {});
  return transaction;
}
