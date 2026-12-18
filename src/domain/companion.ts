import { cues, delays, emotionAt, emotions, yesterdayLines } from "./reaction";
import { delayLine, topicLine } from "../content/delays";
import { characterInfo } from "../content/characters";
import { linesFor } from "../content/select";
import { automaticCallsEnabled } from "./callPolicy";
import { needsReassign, ownsCharacter } from "./entitlements";
import type { Data, PresetCharacter, Task } from "./types";

export const levels = ["다정하게", "현실적으로", "매운맛"] as const;
export type Level = typeof levels[number];

export const reminders: Record<PresetCharacter, string> = {
  mom: "한다는 말은 들었어. 시작하는 것도 좀 보자.",
  professor: "자, 실습 시간입니다. 지금 시작하시죠.",
  boss: "진행 상황, 이제 말 대신 결과로 볼까요?",
  coach: "회원님, 지금 딱 2분만 갑시다!",
  roommate: "우리 이거 끝내고 마음 편히 놀자.",
  ex: "시작한다는 말, 꽤 익숙한데?",
};

// Only on the in-app stage and simulated call. Never use task topics in overlay or speech.
export function inAppLine(data: Data, task: Task, now: number) {
  const { count, yesterday } = delays(data, task, now);
  const tone = characterInfo(data, task.character).tone;
  if (yesterday) return yesterdayLines[tone];
  if (count >= 2 && count % 3 === 2) {
    const joke = topicLine(task.title, tone);
    if (joke) return joke;
  }
  return fromHistory(data, task, now, count);
}

export function historyLine(data: Data, task: Task, now: number) {
  return fromHistory(data, task, now, delays(data, task, now).count);
}

function fromHistory(data: Data, task: Task, now: number, count: number) {
  if (!count) {
    const late = new Set(data.outcomes.filter(o=>o.characterId===task.character && o.taskId!==task.id &&
      o.counted && o.result==="missed" && o.completedAt !== undefined && o.completedAt>o.due &&
      o.completedAt<=now && o.completedAt>=now-7*86400000).map(o=>o.taskId)).size;
    if (!late) return null;
    return characterInfo(data,task.character).tone==="mom" ?
      "지난 7일에 늦게 끝낸 일이 "+late+"개야. 오늘은 미리 해두자." :
      "지난 7일 동안 "+late+"개를 늦게 끝냈어요. 이번엔 일찍 시작해 볼까요?";
  }
  return delayLine(characterInfo(data, task.character).tone, count);
}

// No task title, custom photo, or free text crosses the overlay boundary.
export function companionPlan(data: Data, id: string, now: number, level: Level) {
  const task = data.tasks.find(t => t.id === id);
  if (!task || !automaticCallsEnabled(data, task) || needsReassign(data, task, now)) return null;
  const { tone } = characterInfo(data, task.character);
  const { count, yesterday } = delays(data, task, now);
  const memory = yesterday && level === "매운맛" ? yesterdayLines[tone] : count && level === "현실적으로"
    ? count + "번 미뤘어요. 이번엔 지금 시작해 볼까요?"
    : fromHistory(data, task, now, count);
  const pause = Math.max(task.deferredUntil ?? 0, task.snooze?.at ?? 0,
    ...data.sessions.filter(s => s.status === "running" && s.end > now).map(s => s.end));
  const { quietStart, quietEnd } = data.settings;
  const expires = ownsCharacter({ ...data.entitlements, pro: false }, task.character, now)
    ? 0 : data.entitlements.proExpiresAt ?? 0;
  const soft = level === "다정하게";
  const spicy = level === "매운맛";
  const first = soft ? ({
    mom:"다 하라는 거 아냐. 딱 2분만 해 보자.",
    professor:"작게 시작해 볼까요? 나머지는 천천히 하죠.",
    coach:"회원님, 부담 없이 시작해 봐요!",
    boss:"할 수 있는 것부터 해 볼까요?",
    roommate:"같이 하자. 나도 지금 시작할게.",
    ex:"잘하는 거 알아. 일단 시작해 봐.",
  })[tone]
    : spicy ? (memory ?? linesFor(task.character,"frenzy",tone,now)[0]) : memory ?? reminders[tone];
  const lines = (phase: "calm" | "urgent" | "frenzy") => soft
    ? [first, "지금 할 수 있는 한 가지만 골라 봐요.", "잠깐 숨 돌리고 다시 시작해요."]
    : [...new Set([first, reminders[tone], ...linesFor(task.character,
        level === "매운맛" ? "frenzy" : phase, tone, now)])];
  return { id, tone, cue: cues(task, count), due: task.due, expires: expires || Number.MAX_SAFE_INTEGER,
    quietStart, quietEnd, pause, level,
    calm: lines("calm"), urgent: lines("urgent"), frenzy: lines("frenzy"),
    last: [soft ? "10분 안에 마감이에요. 할 수 있는 만큼만 해요." : spicy ? first : "마감까지 10분 이내야. 지금 시작해!", soft ? "첫 단계만 해도 괜찮아요." : reminders[tone]],
    late: [spicy ? "마감 지났어! 지금이라도 끝내자." : "마감은 지났지만 지금도 끝낼 수 있어요.", first] };
}

export function overlayFace(plan: NonNullable<ReturnType<typeof companionPlan>>, now: number) {
  if (plan.level === "다정하게") return "calm";
  const mood = emotionAt(plan.cue, now);
  if (plan.level === "매운맛" && mood !== "sulking") return "frenzy";
  return emotions[mood].face;
}
