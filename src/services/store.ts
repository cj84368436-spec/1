import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { Data, empty } from "../domain/types";

const key = "deadline-guide:v1";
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
export async function hydrate() {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return;
  const parsed = JSON.parse(raw);
  if (
    parsed.version !== 1 ||
    !Array.isArray(parsed.sessions) ||
    !Array.isArray(parsed.tasks)
  )
    throw Error("저장 형식 오류");
  publish(parsed);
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
