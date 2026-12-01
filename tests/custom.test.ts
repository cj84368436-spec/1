import { createCustom, removeCustom, validateCustomName, assignedOpenTasks } from "../src/domain/custom";
import { maxCustomCharacters } from "../src/domain/entitlements";
import { data, NOW, task } from "./fixtures";
import { noEntitlements } from "../src/domain/types";

const pro = { ...noEntitlements, pro: true, packs: [] };

test("이름은 공백을 정리해 1~12자만 받는다", () => {
  expect(validateCustomName("")).toBeTruthy();
  expect(validateCustomName("   ")).toBeTruthy();
  expect(validateCustomName("가".repeat(13))).toBeTruthy();
  expect(validateCustomName("옆집   아저씨")).toBeNull();
  expect(validateCustomName("가".repeat(12))).toBeNull();
});

test("Pro가 없으면 커스텀 캐릭터를 만들 수 없다", () => {
  const d = data();
  expect(
    createCustom(d, { name: "옆집 아저씨", tone: "boss" }, NOW, "custom:a"),
  ).toBe(d);
});

test("Pro면 사진·이름·말투로 커스텀 캐릭터를 만들고, 같은 id는 다시 만들지 않는다", () => {
  const d = data({ entitlements: pro });
  const next = createCustom(
    d,
    { name: " 옆집  아저씨 ", tone: "boss", photoUri: "file:///c.jpg" },
    NOW,
    "custom:a",
  );
  expect(next.customCharacters).toHaveLength(1);
  expect(next.customCharacters[0]).toMatchObject({
    id: "custom:a",
    name: "옆집 아저씨",
    tone: "boss",
    photoUri: "file:///c.jpg",
  });
  expect(
    createCustom(next, { name: "다른 이름", tone: "mom" }, NOW, "custom:a"),
  ).toBe(next);
});

test("커스텀 캐릭터 id가 아니면 만들지 않는다", () => {
  const d = data({ entitlements: pro });
  expect(createCustom(d, { name: "이름", tone: "mom" }, NOW, "boss")).toBe(d);
});

test("최대 6명까지만 만들 수 있다", () => {
  let d = data({ entitlements: pro });
  for (let i = 0; i < maxCustomCharacters; i++)
    d = createCustom(d, { name: "친구" + i, tone: "mom" }, NOW + i, `custom:${i}`);
  expect(d.customCharacters).toHaveLength(maxCustomCharacters);
  expect(
    createCustom(d, { name: "일곱번째", tone: "mom" }, NOW, "custom:x"),
  ).toBe(d);
});

test("미완료 할 일에 배정된 캐릭터는 지울 수 없고, 다른 곳에 없으면 지울 수 있다", () => {
  const d = createCustom(
    data({ entitlements: pro }),
    { name: "옆집 아저씨", tone: "boss" },
    NOW,
    "custom:a",
  );
  const assigned = { ...d, tasks: [task({ id: "t", character: "custom:a" })] };
  expect(assignedOpenTasks(assigned, "custom:a")).toBe(1);
  expect(removeCustom(assigned, "custom:a")).toBe(assigned);
  const done = {
    ...assigned,
    tasks: [
      task({
        id: "t",
        character: "custom:a",
        completion: { at: NOW, proof: { kind: "hold" } },
      }),
    ],
  };
  expect(removeCustom(done, "custom:a").customCharacters).toHaveLength(0);
});
