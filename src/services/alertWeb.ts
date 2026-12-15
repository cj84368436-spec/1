// 웹 미리보기용 Alert 대체.
// react-native-web에는 Alert 구현이 없어(no-op) 할 일 등록·설정 확인 창의
// 버튼 onPress가 실행되지 않는다. 웹에서만 간단한 DOM 모달로 바꾼다.
import { Alert, Platform } from "react-native";

import { colors } from "../features/theme";

type PreviewButton = {
  text?: string;
  onPress?: (value?: string) => void;
  style?: "default" | "cancel" | "destructive";
};

type PreviewOptions = { cancelable?: boolean; onDismiss?: () => void };

function buttonStyle(b: PreviewButton) {
  if (b.style === "cancel")
    return `background:${colors.background};color:${colors.muted};`;
  if (b.style === "destructive")
    return `background:${colors.dangerTint};color:${colors.danger};`;
  return `background:${colors.primary};color:${colors.onPrimary};`;
}

function showPreviewAlert(
  title?: string,
  message?: string,
  buttons?: PreviewButton[],
  options?: PreviewOptions,
) {
  if (typeof document === "undefined") return;
  // 창이 겹치면 가장 최근 것만 남긴다.
  document.querySelectorAll("[data-preview-alert]").forEach((node) => node.remove());

  const overlay = document.createElement("div");
  overlay.setAttribute("data-preview-alert", "");
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:2147483000;background:rgba(53,45,41,.42);display:flex;" +
    "align-items:center;justify-content:center;padding:24px;" +
    "font-family:inherit;";

  const card = document.createElement("div");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-label", title || "알림");
  const previous = document.activeElement;
  card.style.cssText =
    `width:100%;max-width:320px;box-sizing:border-box;max-height:90vh;overflow:auto;background:${colors.surface};border:1px solid ${colors.border};` +
    "border-radius:18px;padding:20px 18px 14px;box-shadow:0 18px 48px rgba(53,45,41,.24);";

  if (title) {
    const h = document.createElement("div");
    h.textContent = title;
    h.style.cssText =
      `font-size:16px;font-weight:800;color:${colors.text};margin-bottom:8px;` +
      "white-space:pre-wrap;line-height:1.4;";
    card.appendChild(h);
  }
  if (message) {
    const p = document.createElement("div");
    p.textContent = message;
    p.style.cssText =
      `font-size:13.5px;line-height:1.6;color:${colors.muted};white-space:pre-wrap;margin-bottom:14px;`;
    card.appendChild(p);
  }

  const row = document.createElement("div");
  row.style.cssText = "display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:6px;";

  const list: PreviewButton[] = buttons && buttons.length ? buttons : [{ text: "확인" }];
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    overlay.remove();
    if (previous instanceof HTMLElement) previous.focus();
  };

  list.forEach((b) => {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = b.text ?? "확인";
    el.style.cssText =
      "appearance:none;border:0;cursor:pointer;font-family:inherit;font-size:14px;font-weight:700;" +
      "min-height:44px;padding:10px 14px;border-radius:10px;" + buttonStyle(b);
    el.addEventListener("click", (event) => {
      event.stopPropagation();
      close();
      try {
        b.onPress?.();
      } catch (error) {
        console.error("alert button failed", error);
      }
    });
    row.appendChild(el);
  });

  card.appendChild(row);
  overlay.appendChild(card);
  document.body.appendChild(overlay);

  const controls = Array.from(row.querySelectorAll("button"));
  controls[0]?.focus();
  const dismiss = () => {
    if (closed || options?.cancelable === false) return;
    const cancel = list.findIndex(button => button.style === "cancel");
    if (cancel >= 0) controls[cancel].click();
    else if (options?.onDismiss) {
      close();
      options.onDismiss();
    } else if (list.length === 1 && !list[0].onPress) close();
  };
  overlay.addEventListener("click", event => {
    if (event.target === overlay) dismiss();
  });
  overlay.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.stopPropagation();
      dismiss();
    }
    if (event.key !== "Tab") return;
    event.preventDefault();
    const index = controls.findIndex(button => button === document.activeElement);
    controls[(index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length]?.focus();
  });
}

if (Platform.OS === "web") {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (Alert as any).alert = (
    title?: string,
    message?: string,
    buttons?: PreviewButton[],
    options?: PreviewOptions,
  ) => showPreviewAlert(title, message, buttons, options);
}
