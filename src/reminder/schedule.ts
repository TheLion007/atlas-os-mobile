import { File, Paths } from "expo-file-system";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { phoneLanguage, t } from "../i18n";
import { currentPairing, loadPairing } from "../pairing/store";
import { readCopy } from "../sync/cache";
import { belongsTo } from "../sync/core";
import { ALERT_ID } from "../timer/store";
import { DEFAULT_TIME, reminders } from "./plan";

/**
 * The morning reminder: local notifications set on the phone from the last copy, so they ring with
 * the PC off and no network. Nothing is sent to any server.
 */
const CHANNEL = "morning";
const CATEGORY = "morning-plan";
const ACTIONS = "atlas-notification-action";

export interface ReminderState {
  minutes: number;
  /** Android refuses to show the app's notifications. */
  denied: boolean;
}

let state: ReminderState = { minutes: DEFAULT_TIME, denied: false };
const listeners = new Set<() => void>();
const set = (next: Partial<ReminderState>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};

export function useReminder(): ReminderState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => state,
  );
}

const file = () => new File(Paths.document, "reminder-v1.json");

async function readTime(): Promise<number> {
  try {
    const f = file();
    if (!f.exists) return DEFAULT_TIME;
    const { minutes } = JSON.parse(await f.text()) as { minutes: unknown };
    return typeof minutes === "number" && minutes >= 0 && minutes < 1440 ? minutes : DEFAULT_TIME;
  } catch {
    return DEFAULT_TIME;
  }
}

export async function setReminderTime(minutes: number): Promise<void> {
  set({ minutes });
  const f = file();
  if (!f.exists) f.create();
  await f.write(JSON.stringify({ minutes }));
  await reschedule();
}

async function allowed(): Promise<boolean> {
  let permission = await Notifications.getPermissionsAsync();
  // Android only shows its question once a channel exists, and only to an app on screen.
  if (!permission.granted && permission.canAskAgain && AppState.currentState === "active")
    permission = await Notifications.requestPermissionsAsync();
  return permission.granted;
}

async function apply(): Promise<void> {
  set({ minutes: await readTime() });
  // The morning ones only: the timer's alert stays.
  for (const n of await Notifications.getAllScheduledNotificationsAsync())
    if (!n.identifier.startsWith(ALERT_ID)) await Notifications.cancelScheduledNotificationAsync(n.identifier);
  await loadPairing();
  const pairing = currentPairing();
  const copy = await readCopy();
  if (!pairing || !copy || !belongsTo(copy, pairing)) return;

  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: t("reminderTitle"),
    importance: Notifications.AndroidImportance.HIGH,
  });
  await Notifications.setNotificationCategoryAsync(CATEGORY, [
    { identifier: "open", buttonTitle: t("openPlan"), options: { opensAppToForeground: true } },
    { identifier: "later", buttonTitle: t("later"), options: { opensAppToForeground: false } },
  ]);
  const granted = await allowed();
  set({ denied: !granted });
  if (!granted) return;

  for (const r of reminders(copy.bundle, Date.now(), state.minutes, phoneLanguage()))
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body, categoryIdentifier: CATEGORY },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
    });
}

let queue: Promise<void> = Promise.resolve();

/** Replaces every scheduled reminder. Calls run one after the other, the last one wins. */
export function reschedule(): Promise<void> {
  queue = queue.then(apply).catch(() => {
    // A phone that refuses notifications still shows the plan.
  });
  return queue;
}

// "Plus tard" puts the notification away; Android leaves it there otherwise.
TaskManager.defineTask(ACTIONS, async ({ data }) => {
  const response = data as unknown as Notifications.NotificationResponse;
  if (response?.actionIdentifier === "later")
    await Notifications.dismissNotificationAsync(response.notification.request.identifier);
});
void Notifications.registerTaskAsync(ACTIONS).catch(() => {});

// The same while the app is running.
Notifications.addNotificationResponseReceivedListener((r) => {
  if (r.actionIdentifier === "later") void Notifications.dismissNotificationAsync(r.notification.request.identifier);
});

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});
