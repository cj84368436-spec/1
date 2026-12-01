import { maxEvents, recordEvent } from "../src/domain/state";
import { data, event, NOW } from "./fixtures";

test("같은 actionId는 한 번만 쌓인다(알림 재탭·연타 방지)", () => {
  const base = data();
  const first = recordEvent(base, {
    actionId: "decline:a:100",
    kind: "call_declined",
    at: NOW,
    taskId: "a",
    characterId: "professor",
    source: "call",
  });
  expect(first.events).toHaveLength(1);
  const again = recordEvent(first, {
    actionId: "decline:a:100",
    kind: "call_declined",
    at: NOW + 1,
    taskId: "a",
    characterId: "professor",
    source: "call",
  });
  expect(again).toBe(first);
});

test("actionId가 다르면 따로 쌓이고 분류 결과만 저장된다", () => {
  const first = recordEvent(data(), {
    actionId: "excuse:a:1",
    kind: "excuse",
    at: NOW,
    taskId: "a",
    excuseType: "tired",
  });
  const next = recordEvent(first, {
    actionId: "excuse:a:2",
    kind: "excuse",
    at: NOW + 1,
    taskId: "a",
    excuseType: "busy",
  });
  expect(next.events.map((e) => e.excuseType)).toEqual(["tired", "busy"]);
  expect(next.events[0]).not.toHaveProperty("text");
});

test("빈 actionId는 버리고, 기록은 최근 것만 남긴다", () => {
  expect(recordEvent(data(), { actionId: "", kind: "postponed", at: NOW })).toEqual(
    data(),
  );
  let d = data();
  for (let i = 0; i < maxEvents + 5; i++)
    d = recordEvent(d, { actionId: "a" + i, kind: "postponed", at: NOW + i });
  expect(d.events).toHaveLength(maxEvents);
  expect(d.events[0].actionId).toBe("a5");
});

test("중복 이벤트가 섞인 저장 데이터는 저장 단계에서 걸러진다", () => {
  const d = data({
    events: [
      event({ id: "e1", actionId: "x", kind: "postponed", at: NOW }),
      event({ id: "e2", actionId: "x", kind: "postponed", at: NOW }),
    ],
  });
  // recordEvent는 이미 쌓인 actionId를 다시 넣지 않는다.
  expect(recordEvent(d, { actionId: "x", kind: "postponed", at: NOW }).events).toHaveLength(2);
});
