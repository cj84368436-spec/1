// QA 전용. 기기 내 최초 실행일부터 각 단계의 첫 도달일만 보관한다.
// 사용자 ID, 금액, 음식, 걸음, 할 일, 사진, 문자열 속성은 받지 않는다.
type Event = "open" | "onboard" | "success" | "offer" | "preview" |
  "checkout" | "trialOfferCheckout" | "entitled" | "cancel" | "failed";
const key = "qa.funnel.v1";
type Flags = Partial<Record<Event | "d1" | "d7",number>>;
export function record(flags: Flags, event: Event, day: number): Flags {
  const out = {...flags};
  out.open ??= day;
  out[event] ??= day;
  const age = day - out.open;
  if (event === "open" && (age === 1 || age === 7)) out[age === 1 ? "d1" : "d7"] = day;
  return out;
}
let queue = Promise.resolve();
export function measure(event: Event | "reset") {
  if (process.env.EXPO_PUBLIC_QA_METRICS !== "1") return;
  const now = new Date();
  const day = Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()) / 86400000;
  queue = queue.then(async () => {
    const store = require("@react-native-async-storage/async-storage").default;
    if (event === "reset") { await store.removeItem(key); return; }
    const flags = record(JSON.parse((await store.getItem(key)) || "{}"),event,day);
    await store.setItem(key,JSON.stringify(flags));
    console.info("QA funnel", Object.keys(flags).join(","));
  }).catch(()=>{});
}
