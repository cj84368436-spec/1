import { weeklyGrade, weeklyPresentation } from "../src/features/sharing/presentation";
import { shareSizes } from "../src/services/sharing";
import { data, event, loan, NOW, session, task } from "./fixtures";

const sample = data({
  tasks: [
    task({
      id: "a",
      title: "아주 민감한 논문 제목",
      due: NOW - 1000,
      completion: { at: NOW - 2000, proof: { kind: "photo", uri: "file:///secret.jpg" } },
    }),
    task({ id: "b", due: NOW - 5000 }),
  ],
  events: [event({ actionId: "p", kind: "postponed", at: NOW - 100 })],
  sessions: [session({ id: "s", exits: 2 })],
  loans: [loan({ id: "l", takenAt: NOW - 100 })],
});

test("공유 카드는 숫자와 한줄평만 담고 할 일 제목·변명 원문·사진은 담지 않는다", () => {
  const { card } = weeklyPresentation(sample, NOW);
  const json = JSON.stringify(card);
  expect(json).not.toContain("민감한 논문 제목");
  expect(json).not.toContain("secret.jpg");
  expect(card).toMatchObject({
    grade: "D",
    period: "11.30 ~ 12.6",
    rate: "50%",
    achieved: 1,
    failed: 1,
    late: 0,
    postponed: 1,
    declined: 0,
    escapes: 2,
    debtMinutes: 15,
    comment: expect.objectContaining({ name: "지도교수님" }),
  });
});

test("마감이 없으면 카드에 '집계 전'이 들어간다", () => {
  const { card } = weeklyPresentation(data(), NOW);
  expect(card.grade).toBeNull();
  expect(card.rate).toBe("집계 전");
  expect(card.comment).toMatchObject({voice: "mom", text: expect.any(String)});
  expect(card.achieved + card.failed).toBe(0);
});

test("카드 비율은 스토리 9:16, 피드 4:5 크기로 만든다", () => {
  expect(shareSizes.story).toMatchObject({ width: 1080, height: 1920 });
  expect(shareSizes.feed).toMatchObject({ width: 1080, height: 1350 });
  expect(shareSizes.story.width / shareSizes.story.height).toBeCloseTo(9 / 16);
  expect(shareSizes.feed.width / shareSizes.feed.height).toBeCloseTo(4 / 5);
});

test.each<[number | null, number, number, string | null]>([
  // 달성률, 기한 내 완료 건수, 지각 건수 → 학점
  [1, 1, 0, "B"], // 첫 1건 완료로 바로 S가 나오지 않는다
  [1, 2, 0, "B"],
  [1, 3, 0, "A"],
  [1, 5, 0, "S"],
  [1, 6, 1, "B"], // 지각이 있으면 건수가 많아도 S가 아니다
  [.9, 4, 0, "A"],
  [.8, 2, 1, "B"],
  [.65, 3, 1, "C"],
  [.5, 1, 1, "D"],
  [.499, 0, 1, "F"],
  [0, 0, 1, "F"],
  [null, 0, 0, null],
])("달성률 %s·완료 %s건·지각 %s건의 등급은 %s이다", (rate, achieved, late, grade) => {
  expect(weeklyGrade(rate, { achieved, late })).toBe(grade);
});

test("월요일부터 일요일까지 마감별로 표시하고 같은 날의 완료·실패·예정을 함께 보존한다", () => {
  const { card } = weeklyPresentation({
    ...sample,
    tasks: [...sample.tasks, task({ id: "pending" }),
      task({ id: "mon", due: +new Date(2026, 10, 30) }),
      task({ id: "sun", due: +new Date(2026, 11, 6, 23, 59) }),
      task({ id: "outside", due: +new Date(2026, 11, 7) })],
  }, NOW);
  expect(card.days.map(day => day.label)).toEqual(["월", "화", "수", "목", "금", "토", "일"]);
  expect(card.days[0].failed).toBe(1);
  expect(card.days[1]).toMatchObject({ achieved: 0, failed: 0, pending: 0 });
  expect(card.days[2]).toMatchObject({ achieved: 1, failed: 1, pending: 1 });
  expect(card.days[6].pending).toBe(1);
});
