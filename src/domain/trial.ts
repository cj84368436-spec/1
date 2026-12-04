import type { Data, TrialCharacter } from "./types";

export const trialTasks: Record<TrialCharacter, { title: string; step: string }> = {
  mom: { title: "방 정리하기", step: "눈앞에 있는 물건 하나를 제자리에 놓아 보세요." },
  professor: { title: "논문 서론 쓰기", step: "메모를 열고 첫 문장 하나를 적어 보세요." },
  boss: { title: "주간 보고서 보내기", step: "이번 주에 한 일 한 가지를 적어 보세요." },
};

export function beginTrial(data: Data, character: TrialCharacter, now: number): Data {
  if (data.trial || data.onboarded) return data;
  return { ...data, trial: { character, end: now + 120000 } };
}

export function stampTrial(data: Data, now: number): Data {
  const trial = data.trial;
  if (!trial || trial.completedAt !== undefined || trial.end > now) return data;
  return { ...data, trial: { ...trial, completedAt: trial.end } };
}

export function leaveTrial(data: Data): Data {
  return { ...data, onboarded: true, trial: data.trial?.completedAt !== undefined ? data.trial : undefined };
}
