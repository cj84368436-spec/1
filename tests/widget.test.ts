import {
  buildWidget,
  readWidget,
  widgetLines,
  writeWidget,
} from "../src/services/widget";
import { data, loan, NOW, task } from "./fixtures";

jest.mock("@react-native-async-storage/async-storage", () => {
  const store: Record<string, string> = {};
  return {
    __esModule: true,
    default: {
      getItem: async (k: string) => store[k] ?? null,
      setItem: async (k: string, v: string) => {
        store[k] = v;
      },
      removeItem: async (k: string) => {
        delete store[k];
      },
    },
  };
});

const today = NOW + 3600000;
const tomorrow = NOW + 30 * 3600000;

test("오늘 마감 수·가장 가까운 마감·딴짓 빚을 스냅샷에 담는다", () => {
  const d = data({
    tasks: [
      task({ id: "a", title: "서론 쓰기", due: today }),
      task({ id: "b", due: tomorrow }),
      task({
        id: "c",
        due: today - 1000,
        completion: { at: today - 2000, proof: { kind: "hold" } },
      }),
    ],
    loans: [loan({ id: "l1", takenAt: NOW - 1000 })],
  });
  const widget = buildWidget(d, NOW);
  expect(widget.dueToday).toBe(1);
  expect(widget.debtMinutes).toBe(15);
  expect(widget.nearest).toMatchObject({
    taskId: "a",
    title: "서론 쓰기",
    minutesLeft: 60,
  });
  expect(widget.link).toContain("/call/a");
  expect(widget.line.length).toBeGreaterThan(5);
});

test("가출 중이면 빈자리와 복귀 미션을 보여 준다", () => {
  const d = data({
    characterStates: [{ characterId: "professor", failures: 2, runawayAt: NOW - 1000 }],
    tasks: [task({ id: "a", due: tomorrow })],
  });
  const widget = buildWidget(d, NOW);
  expect(widget.runaway).toMatchObject({
    characterId: "professor",
    name: "지도교수님",
  });
  expect(widget.link).toContain("/mission/");
  const lines = widgetLines(widget);
  expect(lines.small).toContain("가출");
  expect(lines.medium).toContain("복귀 미션");
});

test("위젯 문구는 소형·중형·한줄평으로 나뉘고, 빚이 있으면 함께 적는다", () => {
  const d = data({
    tasks: [task({ id: "a", due: today })],
    loans: [loan({ id: "l1", takenAt: NOW - 1000 })],
  });
  const lines = widgetLines(buildWidget(d, NOW));
  expect(lines.small).toContain("오늘 마감 1건");
  expect(lines.small).toContain("딴짓 빚 15분");
  expect(lines.medium).toContain("분 남음");
  expect(lines.line.length).toBeGreaterThan(5);
});

test("마감이 지난 위젯 미리보기는 음수 대신 'n분 초과'로 적는다", () => {
  const d = data({
    tasks: [task({ id: "a", title: "보고서 제출", due: NOW - 120 * 60000 })],
  });
  const lines = widgetLines(buildWidget(d, NOW));
  expect(lines.medium).toContain("120분 초과");
  expect(lines.medium).not.toContain("-120");
});

test("네이티브 모듈이 없어도 스냅샷을 저장·복원한다", async () => {
  const d = data({ tasks: [task({ id: "a", due: today })] });
  const snapshot = buildWidget(d, NOW);
  await writeWidget(snapshot);
  await expect(readWidget()).resolves.toEqual(snapshot);
});

test("위젯은 갚은 빚은 빼고, 마감 시각을 함께 담아 스스로 남은 시간을 다시 센다", () => {
  const d = data({
    tasks: [task({ id: "a", due: today })],
    loans: [
      loan({ id: "repaid", takenAt: NOW - 3600000, closedAt: NOW - 1000, closedReason: "repaid" }),
      loan({ id: "open", takenAt: NOW - 1000 }),
    ],
  });
  const widget = buildWidget(d, NOW);
  expect(widget.debtMinutes).toBe(15);
  expect(widget.nearest?.due).toBe(today);
});
