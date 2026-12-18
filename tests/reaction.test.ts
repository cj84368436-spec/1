import { companionPlan, inAppLine, overlayFace } from "../src/domain/companion";
import { cues, delays, emotionAt, yesterdayLines } from "../src/domain/reaction";
import { NOW, data, event, task } from "./fixtures";

const job = task({id:"a", createdAt:NOW, due:NOW + 3600000});
test("새로 등록한 일은 응원부터, 실제 연기로 감정이 바뀌고 마감 10분 전은 최종 단계", () => {
  expect([0,1,2,3,4,5].map(n=>emotionAt(cues(job,n),NOW)))
    .toEqual(["ready","impatient","angry","sulking","boiling","boiling"]);
  expect(emotionAt(cues(job,0),NOW+180000)).toBe("impatient");
  expect(emotionAt(cues(job,3),job.due-600000)).toBe("boiling");
});
test("어제 실제로 미룬 같은 일만 기억하며 오늘 다시 미루면 새 대사로 넘어간다", () => {
  const t = {...job, createdAt:NOW-3*86400000};
  const e = event({actionId:"y", kind:"postponed",taskId:"a",at:NOW-86400000});
  const d = data({tasks:[t],events:[e,e,{...e,actionId:"future",at:NOW+1}]});
  expect(delays(d,t,NOW)).toEqual({count:1,yesterday:true});
  expect(inAppLine(d,t,NOW)).toBe(yesterdayLines.professor);
  expect(inAppLine(d,t,NOW+1)).toContain("2번");
  expect(delays(d,t,NOW+2*86400000).yesterday).toBe(false);
});
test("화면 위 캐릭터는 앱이 잠들어도 마감에 맞춰 바뀌고 다정한 모드는 화내지 않는다", () => {
  const d = data({tasks:[job]});
  const plan = companionPlan(d,"a",NOW,"현실적으로")!;
  expect(overlayFace(plan,NOW)).toBe("calm");
  expect(overlayFace(plan,job.due)).toBe("frenzy");
  expect(overlayFace({...plan,level:"다정하게"},job.due)).toBe("calm");
  expect(JSON.stringify(plan)).not.toContain(job.title);
});
