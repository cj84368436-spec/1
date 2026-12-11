import * as N from "expo-notifications";
import { Platform } from "react-native";
import { AppDataV2, DopamineLoan, LoanTick, Task } from "../domain/types";
import { deadlineCallAt, quietAt } from "../domain/callPolicy";
import { characterInfo } from "../content/characters";
import { excuseReplies, interestLines } from "../content/excuses";

/**
 * 웹 미리보기에는 네이티브 알림이 없다. expo-notifications의 웹 스텁은 예약·취소에서
 * 예외를 던져 화면마다 "처리하지 못했어요" 경고가 뜨므로, 웹에서는 조용히 건너뛴다.
 */
const web = () => Platform?.OS === "web";

const channelId = "jebal";
export const deadlineCategoryId = "jebal-deadline";

N.setNotificationHandler({
  handleNotification: async (n) => {
    // 마감 전화는 앱이 켜져 있으면 인앱 수신 화면이 대신 울린다.
    const kind = n.request.content.data?.kind;
    const show = kind !== "deadline" && kind !== "loan";
    return {
      shouldShowBanner: show,
      shouldShowList: show,
      shouldPlaySound: show,
      shouldSetBadge: false,
    };
  },
});

/** 마감 알림에 [열기 / 미루기] 버튼을 달아 두면 미루기가 변명 모달로 이어진다. */
export async function setupCategories() {
  try {
    await N.setNotificationCategoryAsync(deadlineCategoryId, [
      {
        identifier: "postpone",
        buttonTitle: "미루기",
        options: { opensAppToForeground: true },
      },
      {
        identifier: "open",
        buttonTitle: "열기",
        options: { opensAppToForeground: true },
      },
    ]);
  } catch {
    // 알림 카테고리를 못 만들어도 기본 알림은 동작한다.
  }
}

export async function permission() {
  if (web()) return true;
  if (Platform.OS === "android")
    await N.setNotificationChannelAsync(channelId, {
      name: "마감과 집중",
      importance: N.AndroidImportance.HIGH,
    });
  void setupCategories();
  const current = await N.getPermissionsAsync();
  return (
    current.granted ||
    (current.canAskAgain && (await N.requestPermissionsAsync()).granted)
  );
}

export async function nativePermissionGranted() {
  if (web()) return true;
  return (await N.getPermissionsAsync()).granted;
}

export const pendingNotifications = () =>
  web() ? Promise.resolve([]) : N.getAllScheduledNotificationsAsync();

/** 마감 전화 예약. 도파민 사채로 빌린 동안은 유예가 끝난 뒤로 미룬다. */
export function remind(data: AppDataV2, task: Task, occurrence?: string, snoozed = false) {
  if (web()) return Promise.resolve(undefined);
  const now = Date.now();
  if (snoozed && !task.snooze) return Promise.resolve(undefined);
  const at = snoozed ? Math.max(task.snooze!.at, task.deferredUntil ?? 0) : deadlineCallAt(task);
  if (!data.settings.enabled || task.callsMuted || task.completion ||
      (snoozed ? at <= now : task.due <= now)) return Promise.resolve(undefined);
  const target = at > now ? at : Math.min(now + 5000, task.due);
  return N.scheduleNotificationAsync({
    content: {
      title: characterInfo(data, task.character).name + " · 마감 알림",
      body: task.title + (snoozed ? " · 다시 전화" : target > task.due - 600000 ? " · 마감 임박" : " · 마감 10분 전"),
      data: { kind: "deadline", taskId: task.id, occurrence },
      sound: "default",
      categoryIdentifier: deadlineCategoryId,
    },
    trigger: {
      type: N.SchedulableTriggerInputTypes.DATE,
      date: new Date(target),
      channelId,
    },
  });
}

/** 집중 타이머가 끝나는 시각에 울리는 알림 — 앱을 나가 있어도 끝난 걸 알 수 있다. */
export function focusDone(
  data: AppDataV2,
  task: Task,
  end: number,
  sessionId?: string,
) {
  if (web() || !data.settings.enabled) return Promise.resolve(undefined);
  return N.scheduleNotificationAsync({
    content: {
      title: characterInfo(data, task.character).name + " · 집중 끝",
      body: task.title + " · 시간은 채웠어요. 이제 인증만 남았어요.",
      data: { kind: "focusDone", taskId: task.id, sessionId },
      sound: "default",
    },
    trigger: {
      type: N.SchedulableTriggerInputTypes.DATE,
      date: new Date(end),
      channelId,
    },
  });
}

export function warn(
  data: AppDataV2,
  task: Task,
  message: string,
) {
  if (web() || !data.settings.enabled || task.callsMuted || quietAt(data.settings, Date.now())) return Promise.resolve(undefined);
  return N.scheduleNotificationAsync({
    content: {
      title: characterInfo(data, task.character).name,
      body: message,
      sound: "default",
      data: { kind: "focus", taskId: task.id },
    },
    trigger: Platform.OS === "android" ? { channelId } : null,
  });
}

/** 도파민 사채 이자 재촉 — 복귀 직후 1회, 5분 뒤 1회. 회당 2줄. */
export function loanInterest(
  data: AppDataV2,
  task: Task,
  loan: DopamineLoan,
  tick: LoanTick,
  occurrence?: string,
) {
  if (web() || !data.settings.enabled || task.callsMuted) return Promise.resolve(undefined);
  const info = characterInfo(data, loan.characterId);
  const reply = excuseReplies[info.tone].tired;
  const interest = interestLines[info.tone];
  const index = tick.id === "first" ? 0 : 1;
  return N.scheduleNotificationAsync({
    content: {
      title: info.name + " · 빌린 시간 끝",
      body: [reply[index % reply.length], interest[index % interest.length]].join(
        "\n",
      ),
      sound: "default",
      data: {
        kind: "loan",
        occurrence,
        taskId: task.id,
        loanId: loan.id,
        tickId: tick.id,
      },
    },
    trigger: {
      type: N.SchedulableTriggerInputTypes.DATE,
      date: new Date(tick.at),
      channelId,
    },
  });
}

export async function cancel(id?: string) {
  if (web()) return;
  if (id) await N.cancelScheduledNotificationAsync(id);
}
