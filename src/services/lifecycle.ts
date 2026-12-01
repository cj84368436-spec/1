import { useEffect } from "react";
import { AppState } from "react-native";
import { router, usePathname } from "expo-router";
import * as N from "expo-notifications";
import { shouldCall } from "../domain/rules";
import { snapshot, update } from "./store";
import { warn } from "./notifications";
import { line } from "../content/select";
import { failure } from "../features/ui";

export function useLifecycle(banner: (message: string) => void) {
  const path = usePathname();
  useEffect(() => {
    let busy = false,
      live = true;
    async function check() {
      if (busy || AppState.currentState !== "active") return;
      busy = true;
      try {
        const now = Date.now();
        const finished = snapshot().sessions.some(
          (s) => s.status === "running" && s.end <= now,
        );
        if (finished)
          await update((d) => ({
            ...d,
            sessions: d.sessions.map((s) =>
              s.status === "running" && s.end <= now
                ? { ...s, status: "finished" }
                : s,
            ),
          }));
        const pending = snapshot().sessions.find((s) => s.warn);
        if (pending) {
          const task = snapshot().tasks.find((t) => t.id === pending.taskId);
          if (task) banner(line(task.character, "exit"));
          await update((d) => ({
            ...d,
            sessions: d.sessions.map((s) =>
              s.id === pending.id ? { ...s, warn: false } : s,
            ),
          }));
        }
        if (path === "/" || path === "/onboarding" || path.startsWith("/call/"))
          return;
        const task = snapshot()
          .tasks.filter((t) => shouldCall(t, now))
          .sort((a, b) => a.due - b.due)[0];
        if (live && task && AppState.currentState === "active")
          router.push("/call/" + task.id);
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
      const s = snapshot().sessions.find(
        (s) => s.status === "running" && s.end > Date.now(),
      );
      const t = snapshot().tasks.find((t) => t.id === s?.taskId);
      if (!s || !t) return;
      void warn(t, line(t.character, "exit")).catch(() => {});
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
      if (!r || seen.has(r.notification.request.identifier)) return;
      seen.add(r.notification.request.identifier);
      const { taskId, kind } = r.notification.request.content.data;
      const task = snapshot().tasks.find((t) => t.id === taskId);
      if (!task || task.completion) return;
      if (kind === "deadline") {
        void update((d) => ({
          ...d,
          tasks: d.tasks.map((t) =>
            t.id === task.id ? { ...t, called: true } : t,
          ),
        }))
          .then(() => router.push("/call/" + task.id))
          .catch(failure);
      } else if (kind === "focus" || kind === "focusDone")
        router.push("/focus/" + task.id);
      N.clearLastNotificationResponse();
    }
    const sub = N.addNotificationResponseReceivedListener(open);
    open(N.getLastNotificationResponse());
    return () => sub.remove();
  }, []);
}
