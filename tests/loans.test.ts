import {
  borrowedMinutes,
  canBorrow,
  closeLoan,
  dueTicks,
  interestTicks,
  loanForTask,
  markTickDone,
  remainingDebtMinutes,
  runningLoan,
  takeLoan,
} from "../src/domain/loans";
import { complete } from "../src/domain/rules";
import { data, loan, NOW, task } from "./fixtures";

const t = task({ id: "a", due: NOW + 3600000 });

test("마감까지 정확히 15분 남았으면 빌릴 수 있고 1분 모자라면 안 된다", () => {
  const d = data({ tasks: [t] });
  expect(canBorrow(d, t, NOW)).toEqual({ ok: true });
  expect(canBorrow(d, t, t.due - 900000)).toEqual({ ok: true });
  expect(canBorrow(d, t, t.due - 899999)).toEqual({ ok: false, reason: "too_soon" });
});

test("끝낸 일이나 진행 중인 대출이 있으면 빌릴 수 없다", () => {
  const done = task({ id: "a", completion: { at: NOW, proof: { kind: "hold" } } });
  expect(canBorrow(data({ tasks: [done] }), done, NOW)).toEqual({
    ok: false,
    reason: "completed",
  });
  const running = loan({ id: "l1" });
  const d = data({ tasks: [t], loans: [running] });
  expect(canBorrow(d, t, NOW)).toEqual({ ok: false, reason: "running" });
});

test("대출을 받으면 15분 유예와 복귀 시각·이자 회차가 생기고 행동은 한 번만 기록된다", () => {
  const d = data({ tasks: [t] });
  const next = takeLoan(d, "a", NOW, "loan:a:1");
  const saved = next.loans[0];
  expect(saved.takenAt).toBe(NOW);
  expect(saved.returnAt).toBe(NOW + 900000);
  expect(saved.principalMinutes).toBe(15);
  expect(saved.ticks.map((x) => x.at)).toEqual([
    NOW + 900000,
    NOW + 900000 + 300000,
  ]);
  expect(next.tasks[0].deferredUntil).toBe(NOW + 900000);
  expect(next.tasks[0].called).toBe(false);
  expect(next.events).toHaveLength(1);
  expect(next.events[0]).toMatchObject({ kind: "loan_taken", actionId: "loan:a:1" });
  // 같은 actionId로 다시 눌러도 대출·기록이 늘지 않는다.
  expect(takeLoan(next, "a", NOW, "loan:a:1")).toBe(next);
});

test("진행 중에는 같은 일이든 다른 일이든 두 번째 대출을 받을 수 없다", () => {
  const other = task({ id: "b", due: NOW + 7200000 });
  const d = takeLoan(data({ tasks: [t, other] }), "a", NOW, "loan:a:1");
  expect(takeLoan(d, "b", NOW + 1000, "loan:b:1")).toBe(d);
});

test("복귀 시각 전에는 재촉이 없고, 복귀 직후와 5분 뒤에 한 번씩 온다", () => {
  const d = takeLoan(data({ tasks: [t] }), "a", NOW, "loan:a:1");
  const loan = d.loans[0];
  expect(dueTicks(d, loan.returnAt - 1)).toEqual([]);
  expect(dueTicks(d, loan.returnAt).map((x) => x.tick.id)).toEqual(["first"]);
  expect(dueTicks(d, loan.returnAt + 300000).map((x) => x.tick.id)).toEqual([
    "first",
    "second",
  ]);
  const one = markTickDone(d, loan.id, "first", loan.returnAt);
  expect(dueTicks(one, loan.returnAt + 1)).toEqual([]);
  expect(dueTicks(one, loan.returnAt + 300000).map((x) => x.tick.id)).toEqual([
    "second",
  ]);
  const two = markTickDone(one, loan.id, "second", loan.returnAt + 300000);
  expect(two.loans[0].closedReason).toBe("repaid");
});

test("유예 중에 할 일을 끝내면 대출이 닫히고 남은 재촉이 사라진다", () => {
  const d = takeLoan(data({ tasks: [t] }), "a", NOW, "loan:a:1");
  const done = complete(d, "a", { kind: "hold" }, NOW + 60000);
  expect(done.loans[0].closedReason).toBe("task_done");
  expect(done.tasks[0].completion).toBeTruthy();
  expect(done.tasks[0].deferredUntil).toBeUndefined();
  expect(dueTicks(done, NOW + 1200000)).toEqual([]);
});

test("돌아온 뒤에는 다시 빌릴 수 있고, 빚은 빌린 분만큼 이번 주에 쌓인다", () => {
  const d = takeLoan(data({ tasks: [t] }), "a", NOW, "loan:a:1");
  expect(runningLoan(d, d.loans[0].returnAt)).toBeUndefined();
  const again = takeLoan(d, "a", d.loans[0].returnAt, "loan:a:2");
  expect(again.loans).toHaveLength(2);
  expect(borrowedMinutes(again, NOW - 1000, NOW + 5000000)).toBe(30);
  expect(remainingDebtMinutes(again, again.loans[0].returnAt)).toBe(15);
});

test("대출은 취소할 수도 있고 취소 후에는 다시 빌릴 수 있다", () => {
  const d = takeLoan(data({ tasks: [t] }), "a", NOW, "loan:a:1");
  const cancelled = closeLoan(d, d.loans[0].id, "cancelled", NOW + 1000);
  expect(cancelled.loans[0].closedReason).toBe("cancelled");
  expect(canBorrow(cancelled, cancelled.tasks[0], NOW + 2000).ok).toBe(true);
  expect(loanForTask(cancelled, "a")?.closedReason).toBe("cancelled");
});

test("interestTicks는 복귀 시각과 5분 간격 두 회차를 만든다", () => {
  const { returnAt, ticks } = interestTicks(NOW);
  expect(returnAt).toBe(NOW + 900000);
  expect(ticks[0]).toEqual({ id: "first", at: returnAt });
  expect(ticks[1]).toEqual({ id: "second", at: returnAt + 300000 });
});
