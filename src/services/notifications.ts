import * as N from "expo-notifications";
import { Platform } from "react-native";
import { Task } from "../domain/types";
import { characters } from "../content/characters";

const channelId = "jebal";
N.setNotificationHandler({
  handleNotification: async (n) => {
    // 마감 전화는 앱이 켜져 있으면 인앱 수신 화면이 대신 울린다.
    const show = n.request.content.data.kind !== "deadline";
    return {
      shouldShowBanner: show,
      shouldShowList: show,
      shouldPlaySound: show,
      shouldSetBadge: false,
    };
  },
});
export async function permission() {
  if (Platform.OS === "android")
    await N.setNotificationChannelAsync(channelId, {
      name: "마감과 집중",
      importance: N.AndroidImportance.HIGH,
    });
  const current = await N.getPermissionsAsync();
  return (
    current.granted ||
    (current.canAskAgain && (await N.requestPermissionsAsync()).granted)
  );
}
export function remind(task: Task) {
  if (task.due - 600000 <= Date.now()) return Promise.resolve(undefined);
  return N.scheduleNotificationAsync({
    content: {
      title: characters[task.character].name + "의 전화",
      body: task.title + " · 마감 10분 전",
      data: { kind: "deadline", taskId: task.id },
      sound: "default",
    },
    trigger: {
      type: N.SchedulableTriggerInputTypes.DATE,
      date: new Date(task.due - 600000),
      channelId,
    },
  });
}
/** 집중 타이머가 끝나는 시각에 울리는 알림 — 앱을 나가 있어도 끝난 걸 알 수 있다. */
export function focusDone(task: Task, end: number) {
  return N.scheduleNotificationAsync({
    content: {
      title: characters[task.character].name + " · 집중 끝",
      body: task.title + " · 시간은 채웠어요. 이제 인증만 남았어요.",
      data: { kind: "focusDone", taskId: task.id },
      sound: "default",
    },
    trigger: {
      type: N.SchedulableTriggerInputTypes.DATE,
      date: new Date(end),
      channelId,
    },
  });
}
export function warn(task: Task, message: string) {
  return N.scheduleNotificationAsync({
    content: {
      title: characters[task.character].name,
      body: message,
      sound: "default",
      data: { kind: "focus", taskId: task.id },
    },
    trigger: Platform.OS === "android" ? { channelId } : null,
  });
}
export async function cancel(id?: string) {
  if (id) await N.cancelScheduledNotificationAsync(id);
}
