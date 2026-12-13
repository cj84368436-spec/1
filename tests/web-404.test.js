const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const script = path.resolve(__dirname, "../tools/web-post-export.cjs");

function run(dir) {
  return execFileSync(process.execPath, [script, dir], { encoding: "utf8" });
}

function fakeDist(html) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jebal-web-"));
  fs.writeFileSync(path.join(dir, "index.html"), html);
  return dir;
}

const page = (entry, base = "") => `<!DOCTYPE html>
<html><head>${base}</head><body><div id="root"></div>
<script src="/1/_expo/static/js/web/${entry}" defer></script></body></html>`;

test("웹 export 뒤 404.html은 지금 index.html과 같은 번들을 부른다", () => {
  const dir = fakeDist(page("entry-aaa.js"));
  // 예전 배포본처럼 옛 번들을 부르는 404가 남아 있어도 덮어써야 한다.
  fs.writeFileSync(path.join(dir, "404.html"), page("entry-old.js"));

  const output = run(dir);

  const index = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  const notFound = fs.readFileSync(path.join(dir, "404.html"), "utf8");
  expect(notFound).toBe(index);
  expect(notFound).toContain("entry-aaa.js");
  expect(notFound).not.toContain("entry-old.js");
  expect(output).toContain("entry-aaa.js");
});

test("index.html이 없으면 배포 전에 멈춘다", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jebal-web-empty-"));
  expect(() => run(dir)).toThrow();
});

test("<base> 태그가 있으면 하위 경로 라우팅이 깨질 수 있어 멈춘다", () => {
  const dir = fakeDist(page("entry-bbb.js", '<base href="/1/">'));
  expect(() => run(dir)).toThrow();
  expect(fs.existsSync(path.join(dir, "404.html"))).toBe(false);
});
