import { complete, uncomplete } from "../src/domain/rules";
import { deadlineStreak, nextOccurrence } from "../src/domain/routines";
import { settleDeadlines, gracePeriod } from "../src/domain/deadlines";
import { data, task, NOW } from "./fixtures";
const day = 86400000;
test.each([
  ["daily", 1],
  ["weekly", 7],
] as const)("반복 %s 다음 회차는 한 번만 만들어진다", (repeat, step) => {
  const original = task({
    id: "abc",
    repeat,
    callsMuted: true,
    notification: "old",
    due: NOW,
  });
  const d = complete(
    data({ tasks: [original] }),
    original.id,
    { kind: "hold" },
    NOW,
  );
  expect(d.tasks[1]).toMatchObject({
    repeat,
    due: NOW + step * day,
    callsMuted: true,
  });
  expect(d.tasks[1].notification).toBeUndefined();
  expect(complete(d, original.id, { kind: "hold" }, NOW)).toBe(d);
  expect(
    complete(
      uncomplete(d, original.id),
      original.id,
      { kind: "hold" },
      NOW + 100,
    ).tasks,
  ).toHaveLength(2);
});
test("오래 밀린 주간 루틴은 원래 요일과 시각의 다음 회차만 만든다", () => {
  const weekly = task({ id: "a", repeat: "weekly", due: NOW });
  expect(nextOccurrence(weekly, NOW + 16 * day)?.due).toBe(NOW + 21 * day);
});
test("스트릭은 같은 날 두 번 세지 않고, 어제까지 이어진 기록은 오늘 유지한다", () => {
  const success = (id: string, at: number) =>
    task({ id, due: at, completion: { at, proof: { kind: "hold" } } });
  const tasks = [
    success("1", NOW - day),
    success("2", NOW - day),
    success("3", NOW - 2 * day),
  ];
  expect(deadlineStreak(tasks, NOW)).toBe(2);
  expect(deadlineStreak(tasks, NOW + day)).toBe(0);
});
test("유예 중 같은 담당의 기한 내 완료가 잠적을 해제한다", () => {
  const d = data({
    tasks: [task({ id: "a", due: NOW + day })],
    characterStates: [
      { characterId: "professor", failures: 2, missingSince: NOW },
    ],
  });
  const done = complete(d, "a", { kind: "hold" }, NOW + 1);
  expect(done.characterStates[0]).toMatchObject({ failures: 0 });
  expect(
    settleDeadlines(done, NOW + gracePeriod + 1).characterStates[0].runawayAt,
  ).toBeUndefined();
});

test("잠적이 끝난 뒤의 완료는 이미 가출한 캐릭터를 임의로 복귀시키지 않는다", () => {
  const base = data({
    tasks: [task({ id: "late", due: NOW + 2 * gracePeriod })],
    characterStates: [
      { characterId: "professor", failures: 2, missingSince: NOW },
    ],
  });
  const done = complete(base, "late", { kind: "hold" }, NOW + gracePeriod);
  expect(
    settleDeadlines(done, NOW + gracePeriod).characterStates[0].runawayAt,
  ).toBe(NOW + gracePeriod);
});
