import { colors } from "./theme";
import React from "react";
import { Platform } from "react-native";

/**
 * 웹 미리보기에는 `@react-native-community/datetimepicker`가 없다.
 * 웹에서는 브라우저 기본 입력(<input type="datetime-local" / "time">)으로 날짜·시간을 고른다.
 * 네이티브에서는 이 컴포넌트를 그리지 않는다(각 화면의 기존 피커 사용).
 */
const web = Platform.OS === "web";

const pad = (n: number) => String(n).padStart(2, "0");

export function toDateTimeLocal(date: Date): string {
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

export function toTimeValue(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

const fieldStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "13px 14px",
  fontSize: "17px",
  fontFamily: "inherit",
  color: colors.text,
  background: colors.surface,
  border: `1px solid ${colors.primary}`,
  borderRadius: "12px",
  outline: "none",
};

export function WebDateTimeInput({
  value,
  min,
  label = "마감 날짜와 시간",
  onChange,
}: {
  value: Date;
  min?: Date;
  label?: string;
  onChange: (date: Date) => void;
}) {
  if (!web) return null;
  return React.createElement("input", {
    type: "datetime-local",
    "aria-label": label,
    value: toDateTimeLocal(value),
    min: min ? toDateTimeLocal(min) : undefined,
    step: 60,
    style: fieldStyle,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      const next = event.target.value ? new Date(event.target.value) : undefined;
      if (next && !Number.isNaN(next.getTime())) onChange(next);
    },
  });
}

export function WebTimeInput({
  minutes,
  label,
  onChange,
}: {
  minutes: number;
  label: string;
  onChange: (minutes: number) => void;
}) {
  if (!web) return null;
  return React.createElement("input", {
    type: "time",
    "aria-label": label,
    value: toTimeValue(minutes),
    step: 60,
    style: fieldStyle,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      const [hour, minute] = event.target.value.split(":").map(Number);
      if (!Number.isFinite(hour) || !Number.isFinite(minute)) return;
      onChange(hour * 60 + minute);
    },
  });
}
