import { hasFinalConsonant, josa, withJosa } from "../src/content/josa";

test.each<[string, boolean]>([
  ["팀장님", true],
  ["엄마", false],
  ["지도교수님", true],
  ["헬스장 관장님", true],
  ["결벽증 룸메", false],
  ["전 애인", true],
  ["김창준", true],
  ["해리", false],
  ["프로젝트", false],
  ["논문 서론 한 문단 쓰기", false],
  ["보고서", false],
  ["운동 30분", true],
  ["할 일 1", true],
  ["할 일 2", false],
  ["할 일 3", true],
  ["할 일 4", false],
  ["App", true],
  ["Pro", false],
])("%s의 받침 판단은 %s", (word, expected) => {
  expect(hasFinalConsonant(word)).toBe(expected);
});

test.each<[string, string, string]>([
  ["팀장님", "와/과", "과"],
  ["엄마", "와/과", "와"],
  ["팀장님", "이/가", "이"],
  ["엄마", "이/가", "가"],
  ["보고서", "을/를", "를"],
  ["운동 30분", "을/를", "을"],
  ["엄마", "은/는", "는"],
  ["팀장님", "은/는", "은"],
])("josa(%s, %s)는 %s", (word, pair, expected) => {
  expect(josa(word, pair as never)).toBe(expected);
});

test("으로/로는 ㄹ 받침을 따로 처리한다", () => {
  expect(withJosa("서울", "으로/로")).toBe("서울로");
  expect(withJosa("집", "으로/로")).toBe("집으로");
  expect(withJosa("학교", "으로/로")).toBe("학교로");
});

test("따옴표·괄호가 붙은 제목도 마지막 글자로 판단한다", () => {
  expect(withJosa("\"논문 쓰기\"", "을/를")).toBe("\"논문 쓰기\"를");
  expect(withJosa("\"보고서\"", "을/를")).toBe("\"보고서\"를");
});
