import {
  complete,
  dayLabel,
  remove,
  shouldCall,
  stage,
  uncomplete,
  weekReport,
} from "../src/domain/rules";
import { Data, empty, Task } from "../src/domain/types";
import { settleDeadlines } from "../src/domain/deadlines";
const now = +new Date(2026, 11, 2, 13);
const task: Task = {
  repeat: "none",
  id: "a",
  title: "서론",
  character: "professor",
  category: "논문·공부",
  due: now,
  createdAt: now - 3600000,
};
const data: Data = { ...empty, tasks: [task] };
test.each([
  [86400001, "calm"],
  [86400000, "urgent"],
  [3600001, "urgent"],
  [3600000, "frenzy"],
  [-1, "frenzy"],
] as const)("stage at %i", (delta, expected) =>
  expect(stage(now + delta, now)).toBe(expected),
);
test("local calendar midnight changes D-Day", () => {
  const before = +new Date(2026, 11, 2, 23, 59),
    after = before + 120000;
  expect(dayLabel(after, before)).toBe("D-1");
  expect(dayLabel(before, after)).toBe("D+1");
  expect(dayLabel(now, now)).toBe("D-Day");
});
test("automatic call only in window and once per incomplete task", () => {
  expect(shouldCall(task, now - 600000)).toBe(true);
  for (const time of [now - 600001, now + 1])
    expect(shouldCall(task, time)).toBe(false);
  expect(shouldCall({ ...task, called: true }, now)).toBe(false);
  expect(
    shouldCall(complete(data, "a", { kind: "hold" }, now).tasks[0], now),
  ).toBe(false);
});
test("duplicate completion preserves original proof", () => {
  const first = complete(data, "a", { kind: "photo", uri: "local.jpg" }, now);
  expect(complete(first, "a", { kind: "hold" }, now + 1)).toBe(first);
});
test("focus proof requires same task and elapsed uncancelled session", () => {
  const session = {
    id: "s",
    taskId: "a",
    minutes: 15,
    start: now - 900000,
    end: now,
    status: "running",
    warn: false,
    exits: 0,
  } as const;
  const proof = { kind: "focus", sessionId: "s" } as const;
  for (const overrides of [
    { end: now + 1 },
    { taskId: "b" },
    { status: "cancelled" as const },
  ]) {
    const d = { ...data, sessions: [{ ...session, ...overrides }] };
    expect(complete(d, "a", proof, now)).toBe(d);
  }
  expect(
    complete({ ...data, sessions: [session] }, "a", proof, now).sessions[0]
      .status,
  ).toBe("finished");
});
test("weekly cutoff, inclusive on-time completion, late subset and pending", () => {
  const monday = +new Date(2026, 10, 30),
    next = +new Date(2026, 11, 7);
  const done = (at: number) => ({ at, proof: { kind: "hold" as const } });
  expect(
    weekReport(
      [
        { ...task, due: monday - 1 },
        { ...task, due: monday },
        { ...task, completion: done(now) },
        { ...task, due: now - 1, completion: done(now) },
        { ...task, due: next - 1 },
        { ...task, due: next },
      ],
      now,
    ),
  ).toEqual({ achieved: 1, failed: 2, late: 1, pending: 1 });
});
test("완료 취소는 완료 기록만 지우고 할 일은 남긴다", () => {
  const done = complete(data, "a", { kind: "hold" }, now);
  const back = uncomplete(done, "a");
  expect(back.tasks).toHaveLength(1);
  expect(back.tasks[0].completion).toBeUndefined();
  expect(back.tasks[0].title).toBe("서론");
  expect(uncomplete(data, "a")).toBe(data);
  expect(uncomplete(data, "없는id")).toBe(data);
});
test("할 일 삭제는 그 집중 기록까지 함께 지운다", () => {
  const other = {
    id: "s2",
    taskId: "b",
    minutes: 15 as const,
    start: now - 900000,
    end: now,
    exits: 0,
    warn: false,
    status: "finished" as const,
  };
  const withSessions = {
    ...data,
    sessions: [
      {
        id: "s1",
        taskId: "a",
        minutes: 25 as const,
        start: now - 1500000,
        end: now,
        exits: 2,
        warn: false,
        status: "finished" as const,
      },
      other,
    ],
  };
  const removed = remove(withSessions, "a");
  expect(removed.tasks).toEqual([]);
  expect(removed.sessions.map((s) => s.id)).toEqual(["s2"]);
  expect(remove(data, "없는id")).toBe(data);
});
test("지각 완료는 실패에 포함하되 지각으로 따로 표시한다", () => {
  const late = { ...task, due: now - 1000, completion: { at: now, proof: { kind: "hold" as const } } };
  const onTime = { ...task, id: "b", due: now, completion: { at: now, proof: { kind: "hold" as const } } };
  const missed = { ...task, id: "c", due: now - 1 };
  expect(weekReport([late, onTime, missed], now)).toEqual({
    achieved: 1,
    failed: 2,
    late: 1,
    pending: 0,
  });
});

test("기한 안에 완료해 잠적을 풀어 준 캐릭터는 완료를 취소하면 원래대로 돌아온다", () => {
  const missing = {
    ...data,
    tasks: [{ ...task, due: now + 3600000 }],
    characterStates: [
      { characterId: "professor" as const, failures: 2, missingSince: now - 1000 },
    ],
  };
  const done = complete(missing, "a", { kind: "hold" }, now);
  expect(done.characterStates[0]).toMatchObject({ failures: 0, missingSince: undefined });
  expect(done.tasks[0].completion?.restored).toEqual({ failures: 2, missingSince: now - 1000 });
  const back = uncomplete(done, "a", now + 1000);
  expect(back.characterStates[0]).toMatchObject({ failures: 2, missingSince: now - 1000 });
});

test("완료를 취소하면 이미 확정된 '달성' 판정도 실패로 바뀐다", () => {
  const ahead = {
    ...data,
    tasks: [{ ...task, due: now + 60000 }],
    judgedFrom: now - 86400000,
  };
  const done = complete(ahead, "a", { kind: "hold" }, now);
  const settled = settleDeadlines(done, now + 120000);
  expect(settled.outcomes[0]).toMatchObject({ result: "achieved" });
  const back = uncomplete(settled, "a", now + 180000);
  expect(back.outcomes[0]).toMatchObject({ result: "missed" });
  expect(back.tasks[0].completion).toBeUndefined();
});
