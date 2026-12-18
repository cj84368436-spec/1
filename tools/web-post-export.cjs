#!/usr/bin/env node
/**
 * `npx expo export --platform web` 뒤에 실행한다 (`npm run export:web`).
 *
 * GitHub Pages는 없는 경로(`/1/report`, `/1/store` …)를 `404.html`로 돌려준다.
 * 그래서 `404.html`이 "지금 빌드의" `index.html`과 똑같아야 그 경로로 바로 들어와도
 * 앱이 부팅된다. 예전에는 404.html이 지워진 옛 JS 번들을 불러
 * "불러오는 중…"에서 영원히 멈췄다.
 *
 * 하는 일:
 *  1. dist/index.html을 dist/404.html로 그대로 복사한다(하위 경로에서도 열리도록
 *     번들 주소는 `/1/...` 절대 경로여야 한다. `<base>`가 있으면 실패로 본다).
 *  2. 두 파일이 같은 entry 번들을 가리키는지 확인한다. 다르면 0이 아닌 코드로 끝난다.
 *  3. 앱이 가진 고정 경로(/report, /store …)에는 같은 셸을 `경로/index.html`로도 둔다.
 *     GitHub Pages는 404.html을 HTTP 404로 돌려주기 때문에, 그대로 두면 하위 주소가
 *     화면은 떠도 문서 응답이 404로 남아 콘솔·네트워크에 에러가 쌓인다.
 */
const fs = require("fs");
const path = require("path");

/** 동적 파라미터가 없는 화면들. 목록에 없는 주소는 404.html 셸이 받는다. */
const staticRoutes = ["home", "report", "store", "settings", "onboarding", "call", "companion", "trial", "today", "tasks/new"];

const dist = path.resolve(process.argv[2] || path.join(__dirname, "..", "dist"));
const indexPath = path.join(dist, "index.html");
const notFoundPath = path.join(dist, "404.html");

if (!fs.existsSync(indexPath)) {
  console.error(`[404] dist/index.html이 없습니다: ${indexPath}\n` +
    "     먼저 `npx expo export --platform web`을 실행하세요.");
  process.exit(1);
}

const html = fs.readFileSync(indexPath, "utf8");

if (/<base\s/i.test(html)) {
  console.error("[404] index.html에 <base> 태그가 있습니다. 하위 경로 라우팅이 깨질 수 있어 배포를 멈춥니다.");
  process.exit(1);
}

const entries = (source) => [...source.matchAll(/(?:src|href)="([^"]*?entry-[^"]+\.js)"/g)].map((m) => m[1]);
const indexEntries = entries(html);
if (indexEntries.length === 0) {
  console.error("[404] index.html에서 entry JS를 찾지 못했습니다. 빌드 산출물을 확인하세요.");
  process.exit(1);
}
const relative = indexEntries.filter((src) => !src.startsWith("/"));
if (relative.length) {
  console.warn(`[404] 경고: 상대 경로 번들이 있습니다(${relative.join(", ")}). 하위 경로에서 404가 날 수 있습니다.`);
}

fs.writeFileSync(notFoundPath, html);

const notFoundEntries = entries(fs.readFileSync(notFoundPath, "utf8"));
const same = indexEntries.length === notFoundEntries.length &&
  indexEntries.every((src, i) => src === notFoundEntries[i]);
if (!same) {
  console.error(`[404] 404.html 번들이 index.html과 다릅니다.\n  index: ${indexEntries.join(", ")}\n  404: ${notFoundEntries.join(", ")}`);
  process.exit(1);
}

console.log(`[404] dist/404.html을 dist/index.html과 같게 만들었습니다 → ${indexEntries.join(", ")}`);

// 고정 경로 셸: /1/report 같은 주소가 HTTP 200으로 열리게 한다.
for (const route of staticRoutes) {
  const dir = path.join(dist, ...route.split("/"));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), html);
}
console.log(`[404] 고정 경로 셸 ${staticRoutes.length}개를 만들었습니다: ${staticRoutes.map((r) => "/" + r).join(", ")}`);
