import { Platform } from "react-native";

export const colors = {
  background: "#F6F8FC",
  surface: "#FFFFFF",
  border: "#E5E9F2",
  primary: "#2B6CF6",
  danger: "#FF4D4F",
  success: "#16A34A",
  text: "#111827",
  muted: "#6B7280",
  primaryTint: "#EDF3FF",
} as const;

/** 웹은 글꼴을 지정하지 않으면 숫자만 명조(Times New Roman)로 떨어진다. */
export const fontStack =
  "'Pretendard', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', 'Liberation Sans', 'Helvetica Neue', Helvetica, Arial, Roboto, 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif";

/** 큰 숫자(타이머·달성률)에 붙이는 글꼴. 네이티브는 시스템 글꼴을 그대로 쓴다. */
export const numericFont = Platform.OS === "web" ? { fontFamily: fontStack } : {};
