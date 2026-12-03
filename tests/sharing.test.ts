import { shareCardData } from "../src/features/sharing/card";
import { weeklyMetrics } from "../src/domain/report";
import { shareSizes } from "../src/services/sharing";
import { data, event, loan, NOW, session, task } from "./fixtures";

const metrics = () =>
  weeklyMetrics(
    data({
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
    }),
    NOW,
  );

test("공유 카드는 숫자와 한줄평만 담고 할 일 제목·변명 원문·사진은 담지 않는다", () => {
  const card = shareCardData(metrics(), NOW, "professor");
  const json = JSON.stringify(card);
  expect(json).not.toContain("민감한 논문 제목");
  expect(json).not.toContain("secret.jpg");
  expect(card).toEqual({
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
  const card = shareCardData(weeklyMetrics(data(), NOW), NOW, "mom");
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
