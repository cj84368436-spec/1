import { Platform } from "react-native";

export const colors = {
  background: "#F6F6FC",
  surface: "#FFFFFF",
  border: "#E3E3F0",
  primary: "#5640D9",
  danger: "#CE4545",
  success: "#2D8A56",
  text: "#201D38",
  muted: "#64617A",
  primaryTint: "#EAE6FF",
  onPrimary: "#FFFFFF",
  accentInk: "#5036BC",
  dangerTint: "#FAE7E3",
  successTint: "#E6F2E7",
} as const;

export const darkScreen = {
  background: "#171331",
  panel: "#302A56",
  text: "#F8FAFC",
  secondaryText: "#E2E8F0",
  border: "#51487A",
} as const;

/** 웹은 글꼴을 지정하지 않으면 숫자만 명조(Times New Roman)로 떨어진다. */
export const fontStack =
  "'Pretendard', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', 'Liberation Sans', 'Helvetica Neue', Helvetica, Arial, Roboto, 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif";

/** 큰 숫자(타이머·달성률)에 붙이는 글꼴. 네이티브는 시스템 글꼴을 그대로 쓴다. */
export const numericFont = Platform.OS === "web" ? { fontFamily: fontStack } : {};
