import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppDataV2, WidgetSnapshot } from "../domain/types";
import { borrowedMinutes } from "../domain/loans";
import { runawayCharacters } from "../domain/state";
import { characterInfo } from "../content/characters";
import { missionOptions, missionTitle } from "../content/missions";
import { withJosa } from "../content/josa";
import { line } from "../content/select";
import { stage, weekRange } from "../domain/rules";

const widgetKey = "jebal:widget";

function startOfDay(now: number) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return +d;
}

/** 위젯에 넣을 값만 골라 작은 스냅샷을 만든다(할 일 제목은 중형 위젯의 가장 가까운 1건만). */
export function buildWidget(data: AppDataV2, now: number): WidgetSnapshot {
  const from = startOfDay(now);
  const tomorrow = from + 86400000;
  const dueToday = data.tasks.filter(
    (t) => !t.completion && t.due >= from && t.due < tomorrow,
  ).length;
  const { start, end } = weekRange(now);
  const nearest = data.tasks
    .filter((t) => !t.completion)
    .sort((a, b) => a.due - b.due)[0];
  const info = nearest ? characterInfo(data, nearest.character) : undefined;
  const runaway = runawayCharacters(data)[0];
  const activeRunaway = runaway
    ? data.missions.find(
        (m) => m.characterId === runaway.characterId && !m.completedAt,
      )
    : undefined;
  const runawayInfo = runaway
    ? characterInfo(data, runaway.characterId)
    : undefined;

  return {
    generatedAt: now,
    dueToday,
    debtMinutes: borrowedMinutes(data, start, end),
    ...(nearest && info
      ? {
          nearest: {
            taskId: nearest.id,
            title: nearest.title,
            minutesLeft: Math.ceil((nearest.due - now) / 60000),
            characterId: nearest.character,
          },
        }
      : {}),
    ...(runawayInfo
      ? {
          runaway: {
            characterId: runawayInfo.id,
            name: runawayInfo.name,
            mission:
              activeRunaway?.title ??
              missionTitle(missionOptions[0].id),
          },
        }
      : {}),
    line: nearest && info
      ? line(info.tone, stage(nearest.due, now), Math.floor(now / 3600000))
      : "오늘은 아직 조용해요. 그래서 더 수상해요.",
    link: runawayInfo
      ? `jebaljomhae://mission/${encodeURIComponent(runawayInfo.id)}`
      : nearest
        ? `jebaljomhae://call/${nearest.id}`
        : "jebaljomhae://home",
  };
}

/** 소형·중형 위젯에 그대로 그릴 문구. 네이티브 위젯과 JS 미리보기가 함께 쓴다. */
export function widgetLines(snapshot: WidgetSnapshot) {
  const debt =
    snapshot.debtMinutes > 0 ? ` · 딴짓 빚 ${snapshot.debtMinutes}분` : "";
  const small = snapshot.runaway
    ? `${snapshot.runaway.name} 가출 중`
    : `오늘 마감 ${snapshot.dueToday}건${debt}`;
  const medium = snapshot.runaway
    ? `${withJosa(snapshot.runaway.name, "이/가")} 나갔어요 · 복귀 미션: ${snapshot.runaway.mission}`
    : snapshot.nearest
      ? `${snapshot.nearest.title} · ${Math.abs(snapshot.nearest.minutesLeft)}분 ${
          snapshot.nearest.minutesLeft >= 0 ? "남음" : "초과"
        }${debt}`
      : `오늘 마감 ${snapshot.dueToday}건${debt}`;
  return { small, medium, line: snapshot.line };
}

type WidgetBridge = { save: (json: string) => void; clear?: () => void };

let bridge: WidgetBridge | null | undefined;

/**
 * 위젯 브리지는 네이티브 개발 빌드에만 있다.
 * Expo Go·Jest·`expo export`에서는 조용히 null로 떨어져 JS 저장만 한다.
 */
function nativeBridge(): WidgetBridge | null {
  if (bridge !== undefined) return bridge;
  try {
    const core = require("expo-modules-core") as {
      requireOptionalNativeModule?: (name: string) => unknown;
    };
    const found = core.requireOptionalNativeModule?.("WidgetBridge");
    bridge = (found as WidgetBridge | null | undefined) ?? null;
  } catch {
    bridge = null;
  }
  return bridge;
}

/** 스냅샷을 저장하고(가능하면) 네이티브 위젯에 넘긴다. 실패해도 앱 동작은 막지 않는다. */
export async function writeWidget(snapshot: WidgetSnapshot) {
  await AsyncStorage.setItem(widgetKey, JSON.stringify(snapshot)).catch(() => {});
  try {
    nativeBridge()?.save(JSON.stringify(snapshot));
  } catch {
    // 위젯 갱신 실패는 조용히 넘긴다.
  }
}

export async function readWidget(): Promise<WidgetSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(widgetKey);
    return raw ? (JSON.parse(raw) as WidgetSnapshot) : null;
  } catch {
    return null;
  }
}

export async function clearWidget() {
  await AsyncStorage.removeItem(widgetKey).catch(() => {});
  try {
    nativeBridge()?.clear?.();
  } catch {
    // 위젯이 없으면 지울 것도 없다.
  }
}
