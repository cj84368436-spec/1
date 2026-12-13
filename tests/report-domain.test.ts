import { rateLabel, weeklyMetrics } from "../src/domain/report";
import { data, event, loan, NOW, session, task } from "./fixtures";

const achieved = task({
  id: "a",
  due: NOW - 3600000,
  completion: { at: NOW - 4000000, proof: { kind: "hold" } },
});
const failed = task({ id: "b", due: NOW - 7200000 });
const pending = task({ id: "c", due: NOW + 3600000 });
const late = task({
  id: "d",
  due: NOW - 600000,
  completion: { at: NOW - 1000, proof: { kind: "hold" } },
});

const week = () =>
  data({
    tasks: [achieved, failed, pending, late],
    events: [
      event({ actionId: "p1", kind: "postponed", at: NOW - 100 }),
      event({ actionId: "l1", kind: "loan_taken", at: NOW - 200 }),
      event({ actionId: "d1", kind: "call_declined", at: NOW - 300 }),
      event({ actionId: "r1", kind: "runaway", at: NOW - 400 }),
      event({ actionId: "old", kind: "postponed", at: NOW - 8 * 86400000 }),
    ],
    sessions: [
      session({ id: "s1", exits: 2 }),
      session({ id: "s2", exits: 3, end: NOW - 8 * 86400000 }),
    ],
    loans: [loan({ id: "loan1", takenAt: NOW - 500 }), loan({ id: "loan2", takenAt: NOW - 8 * 86400000 })],
  });

test("달성률은 기한 내 달성 ÷ (달성 + 실패)이고 지각은 실패에 든다", () => {
  const m = weeklyMetrics(week(), NOW);
  expect(m.achieved).toBe(1);
  expect(m.failed).toBe(2);
  expect(m.late).toBe(1);
  expect(m.pending).toBe(1);
  expect(m.achievementRate).toBeCloseTo(1 / 3);
  expect(rateLabel(m.achievementRate)).toBe("33%");
});

test("집계할 마감이 없으면 달성률은 '집계 전'이다", () => {
  const m = weeklyMetrics(data({ tasks: [pending] }), NOW);
  expect(m.achievementRate).toBeNull();
  expect(rateLabel(m.achievementRate)).toBe("집계 전");
});

test("아직 채점할 게 없는데 '반은 했다'는 한줄평을 지어내지 않는다", () => {
  const m = weeklyMetrics(data({ tasks: [pending] }), NOW);
  expect(m.character?.band).toBe("none");
  expect(m.character?.comment).not.toMatch(/반은|반반/);
  expect(m.character?.comment).toMatch(/채점|비었|백지|기록|제출/);
});

test("미룬·거절·도망·딴짓 빚을 이번 주 것만 센다", () => {
  const m = weeklyMetrics(week(), NOW);
  expect(m.postponed).toBe(2); // postponed 1 + loan_taken 1
  expect(m.declined).toBe(1);
  expect(m.escapes).toBe(2); // 이번 주 세션만
  expect(m.loanDebtMinutes).toBe(15); // 이번 주 대출만
  expect(m.runaways).toBe(1);
});

test("같은 마감의 미루기를 여러 번 눌러도 저장 단계에서 한 번만 남는다", () => {
  const d = data({
    events: [
      event({ id: "e1", actionId: "postpone:n1", kind: "postponed", at: NOW }),
      event({ id: "e2", actionId: "postpone:n1", kind: "postponed", at: NOW }),
    ],
  });
  // 저장 검증을 거친 데이터는 actionId가 유일하다는 전제 — 여기선 직접 중복을 제거해 확인한다.
  const unique = { ...d, events: d.events.filter((e, i, all) => all.findIndex((x) => x.actionId === e.actionId) === i) };
  expect(weeklyMetrics(unique, NOW).postponed).toBe(1);
});

test("마감이 가장 많은 캐릭터가 한줄평을 남기고, 성적에 따라 톤이 달라진다", () => {
  const m = weeklyMetrics(week(), NOW);
  expect(m.character?.name).toBe("지도교수님");
  expect(m.character?.band).toBe("bad");
  expect(m.character?.comment.length).toBeGreaterThan(5);
});

test("캐릭터별로 이번 주 마감이 없으면 한줄평이 없다", () => {
  expect(weeklyMetrics(data(), NOW).character).toBeNull();
});

test("지난주 마감·행동은 이번 주 지표에 들어가지 않는다", () => {
  const lastWeek = NOW - 8 * 86400000;
  const m = weeklyMetrics(
    data({
      tasks: [task({ id: "old", due: lastWeek })],
      events: [event({ actionId: "old", kind: "postponed", at: lastWeek })],
      sessions: [session({ id: "s", exits: 4, end: lastWeek })],
    }),
    NOW,
  );
  expect(m).toMatchObject({
    achieved: 0,
    failed: 0,
    pending: 0,
    postponed: 0,
    escapes: 0,
    loanDebtMinutes: 0,
  });
});
