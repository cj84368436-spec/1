import {
  complete,
  dayLabel,
  shouldCall,
  stage,
  weekReport,
} from "../src/domain/rules";
import { Data, empty, Task } from "../src/domain/types";
import { characters } from "../src/content/characters";
import { lines } from "../src/content/lines";
const now = +new Date(2026, 11, 2, 13);
const task: Task = {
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
test("six voices have samples for every stage and reaction", () => {
  expect(
    Object.values(characters)
      .filter((c) => c.free)
      .map((c) => c.name),
  ).toEqual(["엄마", "지도교수님"]);
  expect(Object.keys(lines)).toHaveLength(6);
  for (const voice of Object.values(lines))
    for (const kind of [
      "calm",
      "urgent",
      "frenzy",
      "exit",
      "praise",
      "decline",
    ] as const)
      expect(new Set(voice[kind]).size).toBeGreaterThanOrEqual(2);
});
