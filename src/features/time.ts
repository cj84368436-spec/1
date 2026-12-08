/** 화면에 보여 주는 시각은 분 단위까지만 쓴다(초 단위는 사용자에게 의미가 없다). */
const minuteFormat = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function minuteText(at: number | Date): string {
  return minuteFormat.format(at);
}
