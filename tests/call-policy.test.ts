import { plannedCalls, quietAt } from "../src/domain/callPolicy";
import { data, loan, task, NOW } from "./fixtures";
import { defaultSettings } from "../src/domain/types";
const time = (hour: number) => +new Date(2026,11,2,hour);
const tasks = Array.from({length: 6}, (_,i) => task({id: String(i), due: NOW + (30+i)*60000}));
test("23시부터 다음날 7시 직전까지 자동 전화를 줄인다", () => {
  expect([22,23,0,6,7].map(hour => quietAt(defaultSettings,time(hour)))).toEqual([false,true,true,true,false]);
});
test("예약된 전화와 이미 받은 전화를 합산하고 음소거한 할 일은 제외한다", () => {
  const d = data({tasks: tasks.map((t,i)=>({...t,callsMuted:i===0})), callHistory:[{key:"earlier",at:NOW-60000}]});
  expect(plannedCalls(d,NOW).map(c=>c.task.id)).toEqual(["1","2"]);
  expect(plannedCalls({...d,settings:{...d.settings,dailyLimit:5}},NOW)).toHaveLength(4);
  expect(plannedCalls({...d,settings:{...d.settings,dailyLimit:null}},NOW)).toHaveLength(5);
  expect(plannedCalls({...d,settings:{...d.settings,enabled:false}},NOW)).toEqual(plannedCalls(d,NOW));
});
test("다시 전화는 원래 마감을 지나도 5분 뒤에 한 번만 전달할 수 있다", () => {
  const at=NOW+300000;
  const d = data({tasks:[task({id:"a",due:NOW+1000,snooze:{at}})]});
  const [c] = plannedCalls(d,at);
  expect(c.at).toBe(at);
  expect(plannedCalls({...d,callHistory:[{key:c.key,at}]},at+100)).toHaveLength(0);
});

test("15분 딴짓을 빌리면 복귀 시각의 이자 전화 한 번만 울리고 마감 전화는 겹치지 않는다", () => {
  const returnAt = NOW + 15 * 60000;
  const d = data({
    tasks: [task({ id: "a", due: NOW + 20 * 60000, deferredUntil: returnAt })],
    loans: [loan({
      id: "l1", takenAt: NOW, returnAt,
      ticks: [
        { id: "first", at: returnAt },
        { id: "second", at: returnAt + 5 * 60000 },
      ],
    })],
  });
  const settings = { ...d.settings, dailyLimit: null };
  const atReturn = plannedCalls({ ...d, settings }, NOW).filter(c => c.at === returnAt);
  expect(atReturn.map(c => c.kind)).toEqual(["loan"]);
  // 이자를 갚은 뒤에도 같은 시각의 마감 전화가 뒤늦게 또 울리지 않는다.
  const repaid = {
    ...d,
    loans: d.loans.map(l => ({ ...l, ticks: l.ticks.map(t => ({ ...t, doneAt: returnAt })) })),
  };
  expect(
    plannedCalls({ ...repaid, settings }, returnAt + 60000).filter(c => c.at === returnAt),
  ).toHaveLength(0);
});
