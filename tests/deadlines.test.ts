import {
  outcomeOf,
  settleDeadlines,
  unsettledDeadlines,
} from "../src/domain/deadlines";
import { data, event, NOW, task } from "./fixtures";

test("기한 내 완료는 achieved, 연속 실패를 0으로 되돌린다", () => {
  const d = data({
    tasks: [
      task({ id: "a", due: NOW - 1000, completion: { at: NOW - 2000, proof: { kind: "hold" } } }),
    ],
    characterStates: [{ characterId: "professor", failures: 1 }],
  });
  const next = settleDeadlines(d, NOW);
  expect(next.outcomes).toHaveLength(1);
  expect(next.outcomes[0]).toMatchObject({ taskId: "a", result: "achieved", counted: true });
  expect(next.characterStates[0].failures).toBe(0);
});

test("지각 완료와 미완료는 missed로 확정되고 연속 실패가 1이 된다", () => {
  const d = data({
    tasks: [
      task({ id: "late", due: NOW - 1000, completion: { at: NOW, proof: { kind: "hold" } } }),
      task({ id: "missed", due: NOW - 500 }),
    ],
  });
  const next = settleDeadlines(d, NOW);
  expect(next.outcomes.map((o) => o.result)).toEqual(["missed", "missed"]);
  expect(next.outcomes[0].completedAt).toBe(NOW);
  expect(next.characterStates[0].failures).toBe(2);
});

test("지난 마감을 여러 개 열어 두어도 시간순으로 한 번씩만 확정한다", () => {
  const base = data({
    tasks: [
      task({ id: "b", due: NOW - 1000 }),
      task({ id: "a", due: NOW - 5000 }),
      task({ id: "c", due: NOW - 3000 }),
    ],
  });
  const once = settleDeadlines(base, NOW);
  expect(once.outcomes.map((o) => o.taskId)).toEqual(["a", "c", "b"]);
  expect(unsettledDeadlines(once, NOW)).toBe(0);
  expect(settleDeadlines(once, NOW)).toBe(once);
});

test("두 번째 실패 후 24시간 유예를 거쳐 가출하고, 기록은 한 번만 남는다", () => {
  const d = data({ tasks: [task({ id: "a", due: NOW - 5000 }), task({ id: "b", due: NOW - 1000 })] });
  const next = settleDeadlines(d, NOW);
  const state = next.characterStates[0];
  expect(state.failures).toBe(2);
  expect(state.missingSince).toBe(NOW);
  expect(state.runawayAt).toBeUndefined();
  expect(next.events).toHaveLength(0);
  expect(settleDeadlines(next, NOW + 86400000 - 1)).toBe(next);
  const expired = settleDeadlines(next, NOW + 86400000);
  expect(expired.characterStates[0].runawayAt).toBe(NOW + 86400000);
  expect(settleDeadlines(expired, NOW + 86400001)).toBe(expired);
  expect(expired.events.filter((e) => e.kind === "runaway")).toHaveLength(1);
  // 다시 확정해도 가출 기록이 늘지 않는다.
  expect(settleDeadlines(next, NOW + 1000)).toBe(next);
});

test("캐릭터마다 연속 실패를 따로 센다", () => {
  const d = data({
    tasks: [
      task({ id: "a", character: "professor", due: NOW - 2000 }),
      task({ id: "b", character: "professor", due: NOW - 1000 }),
      task({ id: "c", character: "mom", due: NOW - 1500 }),
    ],
  });
  const next = settleDeadlines(d, NOW);
  const professor = next.characterStates.find((s) => s.characterId === "professor");
  const mom = next.characterStates.find((s) => s.characterId === "mom");
  expect(professor?.missingSince).toBe(NOW);
  expect(mom?.failures).toBe(1);
  expect(mom?.runawayAt).toBeUndefined();
});

test("이관 전에 지나간 마감은 기록만 남기고 연속 실패에 넣지 않는다", () => {
  const d = data({
    judgedFrom: NOW - 1000,
    tasks: [
      task({ id: "old1", due: NOW - 10000 }),
      task({ id: "old2", due: NOW - 9000 }),
    ],
  });
  const next = settleDeadlines(d, NOW);
  expect(next.outcomes.map((o) => o.counted)).toEqual([false, false]);
  expect(next.characterStates).toEqual([]);
  expect(next.events).toEqual([]);
});

test("이관 이후 마감부터 연속 실패를 센다", () => {
  const d = data({
    judgedFrom: NOW - 3000,
    tasks: [
      task({ id: "old", due: NOW - 9000 }),
      task({ id: "new1", due: NOW - 2000 }),
      task({ id: "new2", due: NOW - 1000 }),
    ],
  });
  const next = settleDeadlines(d, NOW);
  expect(next.outcomes.find((o) => o.taskId === "old")?.counted).toBe(false);
  expect(next.characterStates[0].failures).toBe(2);
});

test("outcomeOf는 기한 내 완료만 achieved로 본다", () => {
  expect(outcomeOf(task({ id: "a", due: 100, completion: { at: 100, proof: { kind: "hold" } } }), 200, 0).result).toBe("achieved");
  expect(outcomeOf(task({ id: "a", due: 100, completion: { at: 101, proof: { kind: "hold" } } }), 200, 0).result).toBe("missed");
});
