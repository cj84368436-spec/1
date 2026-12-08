import { Platform } from "react-native";
import { fontStack } from "../features/theme";

/**
 * 웹은 기본 글꼴이 명조라 숫자가 Times New Roman으로 보인다.
 * 미리보기에서도 앱과 같은 산세리프로 보이도록 문서 기본 글꼴을 지정한다.
 */
export function applyWebFont() {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  document.documentElement.style.fontFamily = fontStack;
  if (document.body) document.body.style.fontFamily = fontStack;
}

applyWebFont();
