import { Platform } from "react-native";
import { companionPlan, type Level } from "../domain/companion";
import type { Data } from "../domain/types";

type Bridge = {
  canFloat(): boolean;
  floatPermission(): void;
  floatTask(json: string): boolean;
  floatingId(): string | null;
  syncFloat(json: string): void;
};
function bridge(): Bridge | null {
  if (Platform.OS !== "android") return null;
  const api = require("expo-modules-core").requireOptionalNativeModule("WidgetBridge");
  return api?.floatTask ? api : null;
}
let webId: string | null = null;
let voice = false;
export const currentVoice = () => !!floatingId() && voice;
let strength: Level = "현실적으로";
export const floatingId = () => Platform.OS === "web" ? webId : bridge()?.floatingId() ?? null;
export const currentLevel = () => strength;
export function startFloat(data: Data, id: string, level: Level, speak = false) {
  const plan = companionPlan(data, id, Date.now(), level);
  if (!plan) return "완료·음소거·자리 비움 또는 담당 변경이 필요한 일이에요.";
  if (Platform.OS === "web") webId = id;
  else {
    const api = bridge();
    if (!api || Number(Platform.Version) < 26) return "Android 8 이상에서 설치한 전용 앱이 필요해요.";
    if (!api.canFloat()) {
      api.floatPermission();
      return "다른 앱 위에 표시를 허용한 뒤 돌아와 다시 눌러 주세요.";
    }
    if (!api.floatTask(JSON.stringify({...plan,voice:speak}))) return "캐릭터를 띄우지 못했어요. 표시 권한을 확인해 주세요.";
  }
  voice = speak;
  strength = level;
  return "";
}
export function stopFloat() {
  voice = false;
  webId = null;
  bridge()?.syncFloat("");
}
export function syncFloat(data: Data) {
  const id = floatingId();
  if (!id) return;
  const plan = companionPlan(data, id, Date.now(), strength);
  if (!plan) stopFloat();
  else bridge()?.syncFloat(JSON.stringify({...plan,voice}));
}
