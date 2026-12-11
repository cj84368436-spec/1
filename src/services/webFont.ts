import { Platform } from "react-native";
import { fontStack } from "../features/theme";

/**
 * 웹은 기본 글꼴이 명조라 숫자가 Times New Roman으로 보인다.
 * 미리보기에서도 앱과 같은 산세리프로 보이도록 문서 기본 글꼴을 지정한다.
 * 한글은 낱말 중간에서 줄이 바뀌면 읽기 나쁘므로(예: "줄까 / 요?") 낱말 단위로 끊는다.
 */
export function applyWebFont() {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  document.documentElement.style.fontFamily = fontStack;
  if (document.body) document.body.style.fontFamily = fontStack;
  const id = "jebal-web-typography";
  if (document.getElementById(id)) return;
  const style = document.createElement("style");
  style.id = id;
  style.textContent = `
    html, body, div, span, p, h1, h2, h3 { word-break: keep-all; }
    p, span, div { overflow-wrap: break-word; }
  `;
  document.head.appendChild(style);
}

applyWebFont();
