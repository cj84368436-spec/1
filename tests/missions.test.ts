import {
  activeMission,
  completeMission,
  startMission,
} from "../src/domain/missions";
import { settleDeadlines } from "../src/domain/deadlines";
import { weekReport } from "../src/domain/rules";
import { data, NOW, task } from "./fixtures";

const runaway = (characterId: "professor" | "mom" = "professor") =>
  data({
    characterStates: [{ characterId, failures: 2, runawayAt: NOW - 1000 }],
    tasks: [task({ id: "t", character: characterId, due: NOW + 3600000 })],
  });

test("가출한 캐릭터만 복귀 미션을 시작할 수 있다", () => {
  const d = data({ characterStates: [{ characterId: "professor", failures: 1 }] });
  expect(startMission(d, "professor", "책상 위 물건 하나 치우기", NOW)).toBe(d);
  const started = startMission(runaway(), "professor", "책상 위 물건 하나 치우기", NOW, "m1");
  expect(started.missions).toHaveLength(1);
  expect(started.missions[0]).toMatchObject({
    id: "m1",
    characterId: "professor",
    title: "책상 위 물건 하나 치우기",
  });
});

test("진행 중인 미션이 있으면 또 만들지 않는다", () => {
  const started = startMission(runaway(), "professor", "책상 위 물건 하나 치우기", NOW, "m1");
  expect(startMission(started, "professor", "다른 미션", NOW + 1, "m2")).toBe(started);
});

test("사진 또는 3초 양심 체크로 인증하면 복귀하고 연속 실패가 0이 된다", () => {
  const started = startMission(runaway(), "professor", "책상 위 물건 하나 치우기", NOW, "m1");
  const done = completeMission(started, "m1", { kind: "hold", at: NOW + 1000 }, NOW + 1000);
  expect(done.missions[0].completedAt).toBe(NOW + 1000);
  expect(done.missions[0].verification).toEqual({ kind: "hold", at: NOW + 1000 });
  const state = done.characterStates[0];
  expect(state.failures).toBe(0);
  expect(state.runawayAt).toBeUndefined();
  expect(state.returnedAt).toBe(NOW + 1000);
  expect(done.events.filter((e) => e.kind === "return_mission")).toHaveLength(1);
  // 다시 인증해도 기록이 늘지 않는다.
  expect(completeMission(done, "m1", { kind: "hold", at: NOW + 2000 }, NOW + 2000)).toBe(done);
});

test("사진 인증도 같은 방식으로 복귀시킨다", () => {
  const started = startMission(runaway("mom"), "mom", "설거지 하나 하기", NOW, "m2");
  const done = completeMission(
    started,
    "m2",
    { kind: "photo", uri: "file:///mission.jpg", at: NOW + 3000 },
    NOW + 3000,
  );
  expect(done.missions[0].verification?.uri).toBe("file:///mission.jpg");
  expect(done.characterStates[0].runawayAt).toBeUndefined();
});

test("복귀 미션은 일반 할 일이 아니어서 주간 달성률에 들어가지 않는다", () => {
  const started = startMission(runaway(), "professor", "책상 위 물건 하나 치우기", NOW, "m1");
  const done = completeMission(started, "m1", { kind: "hold", at: NOW }, NOW);
  const before = weekReport(started.tasks, NOW);
  const after = weekReport(done.tasks, NOW);
  expect(after).toEqual(before);
  expect(done.tasks).toHaveLength(1);
});

test("복귀하면 다시 마감을 놓쳐도 첫 실패부터 다시 센다", () => {
  const started = startMission(runaway(), "professor", "책상 위 물건 하나 치우기", NOW, "m1");
  const done = completeMission(started, "m1", { kind: "hold", at: NOW }, NOW);
  const missed = settleDeadlines(
    { ...done, tasks: [task({ id: "next", due: NOW + 1000 })] },
    NOW + 2000,
  );
  expect(missed.characterStates[0].failures).toBe(1);
  expect(missed.characterStates[0].runawayAt).toBeUndefined();
});

test("진행 중인 미션을 찾을 수 있다", () => {
  const started = startMission(runaway(), "professor", "책상 위 물건 하나 치우기", NOW, "m1");
  expect(activeMission(started, "professor")?.id).toBe("m1");
  expect(activeMission(started, "mom")).toBeUndefined();
});
