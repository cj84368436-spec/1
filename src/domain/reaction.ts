import type { Data, PresetCharacter, Stage, Task } from "./types";

export function delays(data: Data, task: Task, now: number) {
  const actions = new Set<string>();
  let last = -Infinity;
  for (const e of data.events) {
    if (e.taskId !== task.id || e.at < task.createdAt || e.at > now ||
        (e.kind !== "postponed" && e.kind !== "loan_taken") || actions.has(e.actionId)) continue;
    actions.add(e.actionId);
    last = Math.max(last, e.at);
  }
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  const yesterday = new Date(midnight);
  yesterday.setDate(yesterday.getDate() - 1);
  return { count: actions.size, yesterday: last >= +yesterday && last < +midnight };
}

export const emotions = {
  ready: { face: "calm", label: "응원 중", light: "#FFF0AF" },
  impatient: { face: "urgent", label: "슬슬 초조", light: "#FFDA9B" },
  angry: { face: "frenzy", label: "열받는 중", light: "#FFBBA7" },
  sulking: { face: "calm", label: "말을 아끼는 중", light: "#D2DAEF" },
  boiling: { face: "frenzy", label: "인내심 바닥", light: "#FF9BA5" },
  proud: { face: "calm", label: "기특해하는 중", light: "#ADEDD5" },
} as const satisfies Record<string, {face:Stage;label:string;light:string}>;
export type Emotion = keyof typeof emotions;

// The overlay gets an expression and timestamps only. It can change face while JS sleeps.
export function cues(task: Task, count: number) {
  const initial: Emotion = count >= 4 ? "boiling" : count === 3 ? "sulking" :
    count === 2 ? "angry" : count === 1 ? "impatient" : "ready";
  return { initial, hurryAt: Math.max(task.createdAt + 180000, task.due - 3600000), finalAt: task.due - 600000 };
}

export function emotionAt(cue: ReturnType<typeof cues>, now: number): Emotion {
  if (now >= cue.finalAt) return "boiling";
  if (cue.initial === "ready" && now >= cue.hurryAt) return "impatient";
  return cue.initial;
}

export const yesterdayLines: Record<PresetCharacter,string> = {
  mom: "어제 미룬 거 오늘 하려고 그랬지? 자, 오늘이야.",
  professor: "어제의 본인이 오늘의 본인을 아주 높게 평가했더군요.",
  boss: "어제 이 건 넘기신 분이랑 오늘 받으신 분이 성함이 같네요.",
  coach: "어제 넘긴 거 받으셨죠? 오늘은 패스 금지입니다.",
  roommate: "어제 네가 미룬 거 왔어. 착불이래.",
  ex: "어제 일로 오늘 또 연락하게 될 줄은 몰랐네.",
};

export const comeback: Record<PresetCharacter,string> = {
  mom: "해냈네, 우리 애. 엄마가 이 맛에 잔소리하지.",
  professor: "제 예상이 틀렸군요. 아주 기분 좋게요.",
  boss: "끝까지 책임지셨네요. 이번 건 제가 자랑할게요.",
  coach: "돌아와서 끝내는 게 진짜 실력입니다. 멋졌어요!",
  roommate: "야, 해냈다! 이건 진짜 박수 쳐 줘야 돼.",
  ex: "이런 거 보면 또 좀 설레는데. 잘했어.",
};
