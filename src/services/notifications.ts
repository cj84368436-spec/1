import * as N from "expo-notifications";
import { Platform } from "react-native";
import { Task } from "../domain/types";
import { characters } from "../content/characters";

const channelId = "deadline";
N.setNotificationHandler({
  handleNotification: async (n) => {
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
