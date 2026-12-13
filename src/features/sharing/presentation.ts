import { characterInfo } from "../../content/characters";
import type { WeekBand } from "../../content/weekly";
import { rateLabel, weeklyMetrics } from "../../domain/report";
import { weekRange, weekReport } from "../../domain/rules";
import type { Data, PresetCharacter, Task } from "../../domain/types";

export type Grade = "S" | "A" | "B" | "C" | "D" | "F";

/**
 * 주간 학점. 달성률만 보면 1건 완료(100%)에 바로 S가 나와 첫 판에 포화된다.
 * 그래서 기한 내 완료 건수와 지각을 함께 본다.
 * - S: 5건 이상을 지각 없이 (연속으로 쌓였을 때만)
 * - A: 3건 이상을 지각 없이
 * - B: 달성률 80% 이상 (1~2건을 다 지킨 경우도 여기)
 */
export function weeklyGrade(
  rate: number | null,
  stats?: { achieved: number; late: number },
): Grade | null {
  if (rate === null) return null;
  const achieved = stats?.achieved ?? 0;
  const late = stats?.late ?? 0;
  if (rate >= 0.95 && achieved >= 5 && late === 0) return "S";
  if (rate >= 0.9 && achieved >= 3 && late === 0) return "A";
  if (rate >= 0.8) return "B";
  if (rate >= 0.65) return "C";
  if (rate >= 0.5) return "D";
  return "F";
}

const weekdays = ["월", "화", "수", "목", "금", "토", "일"];

function deadlineDays(tasks: Task[], now: number) {
  const { start, end } = weekRange(now);
  const groups: Task[][] = weekdays.map(() => []);
  for (const task of tasks) {
    if (task.due >= start && task.due < end) {
      groups[(new Date(task.due).getDay() + 6) % 7].push(task);
    }
  }
  return weekdays.map((label, index) => {
    const { achieved, failed, pending } = weekReport(groups[index], now);
    return { label, achieved, failed, pending };
  });
}

const verdicts: Record<PresetCharacter, Record<WeekBand, string>> = {
  mom: {
    great: "잘했네. 엄마 잔소리 없이도 되는지 다음 주에 보자.",
    okay: "하긴 했네. 미룬 것도 같이 자랑할 거니?",
    bad: "네가 마감 미룬 횟수만큼 밥을 미뤄 봐. 배고파서 하겠다.",
    none: "이번 주는 채점할 게 없다. 마감 하나만 잡아 봐, 엄마가 지켜본다.",
  },
  professor: {
    great: "드디어 결과가 있군요. 재현되는지는 다음 주에 보죠.",
    okay: "한 것만 제출하면 나머지는 제가 모를 줄 알았습니까?",
    bad: "변명도 실적이면 이번 학기에 졸업하셨겠군요.",
    none: "아직 채점할 결과가 없습니다. 다음 주에는 제출할 걸 만들어 두세요.",
  },
  boss: {
    great: "결과가 제시간에 오니 회의를 하나 줄일 수 있겠네요.",
    okay: "끝낸 일은 확인했습니다. 남은 일도 제가 확인해야 합니까?",
    bad: "보고서보다 마감 연장 요청이 먼저 오는 팀은 여기가 처음입니다.",
    none: "이번 주 확인할 결과가 없네요. 다음 주에는 하나 만들어 오세요.",
  },
  coach: {
    great: "이번 주는 말보다 몸이 빨랐네. 다음 주도 두고 본다.",
    okay: "절반 뛰고 완주 사진 찍으려고?",
    bad: "미루는 것도 운동이었으면 벌써 선수다.",
    none: "아직 볼 게 없다. 다음 주에 몸 좀 써 보고 오자.",
  },
  roommate: {
    great: "잔소리할 게 없는 주도 있네. 달력에 표시해 둘게.",
    okay: "끝낸 건 보이는데, 남은 건 누가 치워?",
    bad: "마감도 싱크대에 담가 놓으면 저절로 끝나니?",
    none: "빈 성적표도 깨끗하긴 하다. 다음 주에 봐.",
  },
  ex: {
    great: "이렇게 제때 할 수 있었어? 나랑 있을 때도 좀 하지.",
    okay: "반은 지켰네. 약속 잡는 솜씨는 그대로고.",
    bad: "다음엔 꼭 한다는 말, 나도 아직 외워.",
    none: "이번 주는 채점할 게 없네. 다음 주는 좀 보여 줘.",
  },
};

export function weeklyPresentation(data: Data, now: number) {
  const metrics = weeklyMetrics(data, now);
  const voice = characterInfo(data, metrics.character?.id ?? "mom").tone;
  const { start, end } = weekRange(now);
  const shortDate = (ms: number) => {
    const date = new Date(ms);
    return `${date.getMonth() + 1}.${date.getDate()}`;
  };
  // Only aggregate counts and the bundled character illustration enter the PNG.
  const card = {
    period: `${shortDate(start)} ~ ${shortDate(end - 1)}`,
    grade: weeklyGrade(metrics.achievementRate, {
      achieved: metrics.achieved,
      late: metrics.late,
    }),
    rate: rateLabel(metrics.achievementRate),
    achieved: metrics.achieved,
    failed: metrics.failed,
    late: metrics.late,
    pending: metrics.pending,
    postponed: metrics.postponed,
    declined: metrics.declined,
    escapes: metrics.escapes,
    debtMinutes: metrics.loanDebtMinutes,
    days: deadlineDays(data.tasks, now),
    comment: {
      voice,
      name: metrics.character?.name ?? "엄마",
      text: metrics.character
        ? verdicts[voice][metrics.character.band]
        : "마감표가 비었네. 할 일이 없는 건지, 안 적은 건지?",
    },
  };
  return { metrics, card };
}

export type ShareCardData = ReturnType<typeof weeklyPresentation>["card"];
