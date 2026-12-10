import { Platform } from "react-native";

export const colors = {
  background: "#FAF6EE",
  surface: "#FFFFFF",
  border: "#E8DDD0",
  primary: "#E56945",
  danger: "#CE4545",
  success: "#2D8A56",
  text: "#352D29",
  muted: "#7A6D65",
  primaryTint: "#EFE5D5",
  onPrimary: "#2B211B",
  accentInk: "#A43E24",
  dangerTint: "#FAE7E3",
  successTint: "#E6F2E7",
} as const;

export const darkScreen = {
  background: "#0F172A",
  panel: "#1E293B",
  text: "#F8FAFC",
  secondaryText: "#E2E8F0",
  border: "#334155",
} as const;

/** 웹은 글꼴을 지정하지 않으면 숫자만 명조(Times New Roman)로 떨어진다. */
export const fontStack =
  "'Pretendard', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', 'Liberation Sans', 'Helvetica Neue', Helvetica, Arial, Roboto, 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif";

/** 큰 숫자(타이머·달성률)에 붙이는 글꼴. 네이티브는 시스템 글꼴을 그대로 쓴다. */
export const numericFont = Platform.OS === "web" ? { fontFamily: fontStack } : {};
