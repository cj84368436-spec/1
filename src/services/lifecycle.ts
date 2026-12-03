import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { router, usePathname } from "expo-router";
import * as N from "expo-notifications";
import { claimForegroundCall, claimNotification, syncCallSchedule, accountBackgroundCalls } from "./callSchedule";
import { settleDeadlines } from "../domain/deadlines";
import { recordEvent } from "../domain/state";
import { characterInfo } from "../content/characters";
import { interestScript } from "../content/loans";
import { snapshot, update } from "./store";
import { warn } from "./notifications";
import { line } from "../content/select";
import { buildWidget, writeWidget } from "./widget";
import { failure } from "../features/ui";

/** 자동 전화가 화면을 가로채면 안 되는 곳. */
const blockedExact = ["/", "/onboarding", "/call", "/settings"];
const blockedPrefix = [
  "/call/",
  "/focus/",
  "/proof/",
  "/excuse/",
  "/loan/",
  "/mission/",
  "/tasks/new",
  "/assign/",
  "/store",
  "/characters/",
  "/report/share",
];
const isBlocked = (path: string) =>
  blockedExact.includes(path) ||
  blockedPrefix.some((prefix) => path.startsWith(prefix));

export function useLifecycle(banner: (message: string) => void) {
  const path = usePathname();
  /** 같은 마감으로 전화 화면을 연속으로 밀어 넣지 않기 위한 표시. */
  const backgroundSince = useRef<number | null>(0);
  const resume = async () => {
    const since = backgroundSince.current;
    if (since === null) return;
    backgroundSince.current = null;
    await accountBackgroundCalls(since, Date.now());
    await syncCallSchedule();
  };
  useEffect(() => {
    let busy = false,
      live = true;
    async function check() {
      if (busy || AppState.currentState !== "active") return;
      busy = true;
      try {
        const now = Date.now();
        const before = snapshot();

        // 1) 지난 마감을 시간순으로 확정한다(가출 판정 포함).
        if (before.tasks.some(t => t.due < now) || before.characterStates.some(s => s.missingSince !== undefined)) {
          await update(d => settleDeadlines(d, now));
          if (before.characterStates !== snapshot().characterStates) void syncCallSchedule().catch(() => {});
        }

        // 2) 끝난 집중 세션 정리.
        if (snapshot().sessions.some((s) => s.status === "running" && s.end <= now))
          await update((d) => ({
            ...d,
            sessions: d.sessions.map((s) =>
              s.status === "running" && s.end <= now
                ? { ...s, status: "finished" as const }
                : s,
            ),
          }));

        // 3) 집중 중 이탈 경고 배너.
        const pending = snapshot().sessions.find((s) => s.warn);
        if (pending) {
          const task = snapshot().tasks.find((t) => t.id === pending.taskId);
          if (task && snapshot().settings.enabled)
            banner(
              line(
                task.character,
                "exit",
                pending.id.length,
                characterInfo(snapshot(), task.character).tone,
              ),
            );
          await update((d) => ({
            ...d,
            sessions: d.sessions.map((s) =>
              s.id === pending.id ? { ...s, warn: false } : s,
            ),
          }));
        }

        // 6) 위젯 스냅샷 — 값이 바뀔 때만 다시 쓴다.
        const widget = buildWidget(snapshot(), now);
        const previous = snapshot().widget;
        const core = (w: typeof widget | undefined) =>
          w ? JSON.stringify({ ...w, generatedAt: 0 }) : "";
        if (core(widget) !== core(previous)) {
          await writeWidget(widget);
          await update((d) => ({ ...d, widget }));
        }

        // 7) 마감 10분 전 자동 전화(가출 캐릭터는 제외).
        if (isBlocked(path)) return;
        const canShow = () => live && AppState.currentState === "active";
        const call = await claimForegroundCall(now, canShow);
        if (call && canShow()) {
          if (call.tick && call.loan) {
            const info = characterInfo(snapshot(), call.loan.characterId);
            banner(info.name + " · " + interestScript(info.tone, call.tick.id).join(" "));
          } else router.push("/call/" + call.task.id);
          void syncCallSchedule().catch(() => {});
        }
      } catch {
        failure();
      } finally {
        busy = false;
      }
    }
    void resume().catch(() => {});
    const timer = setInterval(check, 1000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void resume().catch(() => {}).then(check);
        return;
      }
      if (state !== "background") return;
      backgroundSince.current = Date.now();
      const data = snapshot();
      const s = data.sessions.find(
        (x) => x.status === "running" && x.end > Date.now(),
      );
      const t = data.tasks.find((x) => x.id === s?.taskId);
      if (!s || !t) return;
      void warn(
        data,
        t,
        line(t.character, "exit", s.id.length, characterInfo(data, t.character).tone),
      ).catch(() => {});
      void update((d) => ({
        ...d,
        sessions: d.sessions.map((x) =>
          x.id === s.id ? { ...x, warn: true, exits: x.exits + 1 } : x,
        ),
      })).catch(failure);
    });
    return () => {
      live = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [path, banner]);
  useEffect(() => {
    const seen = new Set<string>();
    async function open(r: N.NotificationResponse | null) {
      if (!r) return;
      const request = r.notification.request;
      const actionId = request.identifier + ":" + r.actionIdentifier;
      if (seen.has(actionId)) return;
      seen.add(actionId);
      const { taskId, kind } = request.content.data;
      const task = snapshot().tasks.find((t) => t.id === taskId);
      if (!task || task.completion) {
        N.clearLastNotificationResponse();
        return;
      }
      if ((kind === "deadline" || kind === "loan") &&
          !await claimNotification(task.id, request.identifier, request.content.data, Date.now())) {
        N.clearLastNotificationResponse();
        return;
      }
      if (kind === "deadline" && r.actionIdentifier === "postpone") {
        // 알림을 두 번 눌러도 미룬 횟수는 한 번만 쌓인다.
        const action = `postpone:${request.identifier}`;
        void update((d) =>
          recordEvent(d, {
            actionId: action,
            kind: "postponed",
            at: Date.now(),
            taskId: task.id,
            characterId: task.character,
            source: "notification",
          }),
        )
          .then(() =>
            router.push({
              pathname: "/excuse/[taskId]",
              params: { taskId: task.id, source: "notification" },
            }),
          )
          .catch(failure);
      } else if (kind === "deadline") {
        void update((d) => ({
          ...d,
          tasks: d.tasks.map((t) =>
            t.id === task.id ? { ...t, called: true } : t,
          ),
        }))
          .then(() => router.push("/call/" + task.id))
          .catch(failure);
      } else if (kind === "loan") {
        router.push("/call/" + task.id);
      } else if (kind === "focus" || kind === "focusDone")
        router.push("/focus/" + task.id);
      N.clearLastNotificationResponse();
    }
    const sub = N.addNotificationResponseReceivedListener(r => { void open(r).catch(failure); });
    void open(N.getLastNotificationResponse()).catch(failure);
    return () => sub.remove();
  }, []);
}
