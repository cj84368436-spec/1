import {companionPlan, historyLine} from "../src/domain/companion";
import {data,event,NOW,session,task} from "./fixtures";

const job = task({id:"a"});
const plan = (d = data({tasks:[job]}))=>companionPlan(d,"a",NOW,"현실적으로");

test("연기 행동만 한 번씩 세고 다른 일과 미래 기록은 제외한다",()=>{
  const e=event({kind:"postponed",actionId:"1",taskId:"a"});
  const d=data({tasks:[job],events:[e,e,{...e,actionId:"2",taskId:"b"},{...e,actionId:"3",at:NOW+1}]});
  expect(historyLine(d,job,NOW)).toContain("1번");
  expect(plan(d)?.calm[0]).toContain("1번");
  expect(JSON.stringify(plan(d))).not.toContain(job.title);
});
test("완료, 음소거, 삭제 시 중단",()=>{
  expect(plan(data())).toBeNull();
  expect(plan(data({tasks:[{...job,callsMuted:true}]}))).toBeNull();
  expect(plan(data({tasks:[{...job,completion:{at:NOW,proof:{kind:"hold"}}}]}))).toBeNull();
});
test("집중, 다시 알림과 유예 중 가장 늦은 시각까지 쉰다",()=>{
  const d=data({tasks:[{...job,snooze:{at:NOW+200},deferredUntil:NOW+100}],
    sessions:[session({id:"f",status:"running",end:NOW+300})]});
  expect(plan(d)).toMatchObject({pause:NOW+300,quietStart:1380,quietEnd:420});
});
test("구독 만료 시 중단하고 단건 보유자는 유지",()=>{
  const d=data({tasks:[{...job,character:"boss"}]});
  d.entitlements={...d.entitlements,pro:true,proExpiresAt:NOW+1};
  expect(plan(d)?.expires).toEqual(NOW+1);
  expect(companionPlan(d,"a",NOW+1,"매운맛")).toBeNull();
  d.entitlements.packs=["boss"];
  expect(plan(d)?.expires).toEqual(Number.MAX_SAFE_INTEGER);
});
test("강도에 따라 첫 대사가 달라진다",()=>{
  const d=data({tasks:[job]});
  expect(new Set([plan(d)?.calm[0],companionPlan(d,"a",NOW,"매운맛")?.calm[0],companionPlan(d,"a",NOW,"다정하게")?.calm[0]]).size).toBe(3);
});

test("다른 캐릭터, 미완료, 오래된 지각은 일주일 회고에서 제외",()=>{
  const late = {taskId:"b",characterId:"professor" as const,due:NOW-100,at:NOW-50,
    completedAt:NOW-1,counted:true,result:"missed" as const};
  const d=data({tasks:[job],outcomes:[late,{...late,taskId:"c",characterId:"mom"},
    {...late,taskId:"d",completedAt:undefined},{...late,taskId:"e",due:NOW-9*86400000,completedAt:NOW-8*86400000}]});
  expect(historyLine(d,job,NOW)).toContain("1개");
});
test("다정한 단계에서는 마감 직전에도 매운맛 대사가 나오지 않는다",()=>{
  const d=data({tasks:[job]});
  const plan=companionPlan(d,"a",NOW,"다정하게");
  expect(plan?.last[1]).toContain("괜찮아요");
});
