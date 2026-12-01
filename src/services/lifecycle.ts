import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { router, usePathname } from "expo-router";
import * as N from "expo-notifications";
import { shouldCall } from "../domain/rules";
import { settleDeadlines } from "../domain/deadlines";
import { markTickDone, dueTicks } from "../domain/loans";
import { recordEvent, isRunaway } from "../domain/state";
import { characterInfo } from "../content/characters";
import { interestScript } from "../content/loans";
import { snapshot, update } from "./store";
import { cancel, warn } from "./notifications";
import { line } from "../content/select";
import { buildWidget, writeWidget } from "./widget";
import { failure } from "../features/ui";

/** 자동 전화가 화면을 가로채면 안 되는 곳. */
const blockedExact = ["/", "/onboarding"];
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
  const pushed = useRef<string | null>(null);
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
        if (before.tasks.some((t) => t.due < now))
          await update((d) => settleDeadlines(d, now));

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
          if (task)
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

        // 4) 도파민 사채 복귀 — 이자 재촉을 2줄씩 전한다.
        for (const { loan, tick } of dueTicks(snapshot(), now)) {
          const task = snapshot().tasks.find((t) => t.id === loan.taskId);
          if (!task || task.completion) {
            await update((d) => markTickDone(d, loan.id, tick.id, now));
            continue;
          }
          const info = characterInfo(snapshot(), loan.characterId);
          const [reply, interest] = interestScript(info.tone, tick.id);
          banner(`${info.name} · ${reply} ${interest}`);
          await update((d) => markTickDone(d, loan.id, tick.id, now));
          void cancel(tick.notification).catch(() => {});
        }

        // 5) 가출한 캐릭터의 예약 알림은 더 울리지 않게 정리한다.
        const data = snapshot();
        for (const state of data.characterStates) {
          if (state.runawayAt === undefined) continue;
          const stale = data.tasks.filter(
            (t) => t.character === state.characterId && !t.completion && t.notification,
          );
          if (stale.length === 0) continue;
          for (const task of stale) void cancel(task.notification).catch(() => {});
          await update((d) => ({
            ...d,
            tasks: d.tasks.map((t) =>
              t.character === state.characterId && stale.some((s) => s.id === t.id)
                ? { ...t, notification: undefined }
                : t,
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
        const task = snapshot()
          .tasks.filter(
            (t) =>
              shouldCall(t, now) &&
              !isRunaway(snapshot(), t.character),
          )
          .sort((a, b) => a.due - b.due)[0];
        if (live && task && AppState.currentState === "active") {
          if (pushed.current !== task.id) {
            pushed.current = task.id;
            router.push("/call/" + task.id);
          }
        } else if (!task) pushed.current = null;
      } catch {
        failure();
      } finally {
        busy = false;
      }
    }
    const timer = setInterval(check, 1000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void check();
        return;
      }
      if (state !== "background") return;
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
    function open(r: N.NotificationResponse | null) {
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
    const sub = N.addNotificationResponseReceivedListener(open);
    open(N.getLastNotificationResponse());
    return () => sub.remove();
  }, []);
}
