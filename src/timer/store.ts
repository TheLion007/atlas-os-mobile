import * as Crypto from "expo-crypto";
import { File, Paths } from "expo-file-system";
import * as Notifications from "expo-notifications";
import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { t } from "../i18n";
import type { Pairing } from "../protocol/pairing";
import { uploadSessions } from "../sync/upload";
import { refreshWidgetTime, takeChronoSessions } from "../widget";
import { advance, importSessions, initialWork, markSent, nextAlert, type Work } from "./state";

/** The Timer tab's state, kept in the app's private storage, with its notifications. */
const CHANNEL = "timer";
/** Start of the id of the timer's notifications; the morning reminder leaves them alone. */
export const ALERT_ID = "timer-alert";

let state: { work: Work; loaded: boolean } = { work: initialWork(), loaded: false };
const listeners = new Set<() => void>();
const set = (work: Work) => {
  const changed = work.sessions !== state.work.sessions;
  state = { work, loaded: true };
  listeners.forEach((l) => l());
  if (changed) void refreshWidgetTime(work.sessions);
};

export function useWork(): { work: Work; loaded: boolean } {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => state,
  );
}

const file = () => new File(Paths.document, "timer-v1.json");
const random = () => Crypto.getRandomBytes(4).reduce((n, b) => n * 256 + b, 0) / 2 ** 32;

let loading: Promise<void> | null = null;
export function loadWork(): Promise<void> {
  loading ??= (async () => {
    let work = initialWork();
    try {
      const f = file();
      if (f.exists) work = { ...work, ...(JSON.parse(await f.text()) as Partial<Work>) };
    } catch {
      // Damaged: start again rather than not start.
    }
    set(work);
  })();
  return loading;
}

let queue: Promise<void> = Promise.resolve();
const after = (task: () => Promise<void>): Promise<void> => (queue = queue.then(task).catch(() => {}));

const save = () =>
  after(async () => {
    const f = file();
    if (!f.exists) f.create();
    await f.write(JSON.stringify(state.work));
  });

/** Applies a change from state.ts, brought up to now first; keeps it and sets the next alert. */
export async function act(change: (w: Work, now: number, random: number) => Work): Promise<void> {
  await loadWork();
  const now = Date.now();
  const before = state.work;
  const next = change(advance(before, now, random()), now, random());
  if (next === before) return;
  set(next);
  await save();
  const alert = nextAlert(next);
  const previous = nextAlert(before);
  if (JSON.stringify(alert) !== JSON.stringify(previous)) await after(() => schedule(previous, alert));
}

export const tick = (): Promise<void> => act((w) => w);

type Alert = ReturnType<typeof nextAlert>;
const idOf = (alert: NonNullable<Alert>) => `${ALERT_ID}-${alert.at}`;

async function schedule(previous: Alert, alert: Alert): Promise<void> {
  // One that is due is left to ring; only one still to come is taken back.
  if (previous && previous.at > Date.now() + 1000)
    await Notifications.cancelScheduledNotificationAsync(idOf(previous)).catch(() => {});
  if (!alert || alert.at <= Date.now() + 1000) return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: t("tabTimer"),
    importance: Notifications.AndroidImportance.HIGH,
  });
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain && AppState.currentState === "active")
    permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return;
  await Notifications.scheduleNotificationAsync({
    identifier: idOf(alert),
    content: { title: t(`alert.${alert.kind}.title`), body: t(`alert.${alert.kind}.body`) },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: alert.at, channelId: CHANNEL },
  });
}

/** Work the Stopwatch widget timed while the app was closed joins the history. */
export async function importWidgetSessions(): Promise<void> {
  const list = await takeChronoSessions();
  if (list.length) await act((w) => importSessions(w, list));
}

/** Hands the PC what it does not have, after a sync that reached it. */
export async function sendSessions(pairing: Pairing): Promise<void> {
  await loadWork();
  await uploadSessions({
    pairing,
    pending: () => state.work.sessions.filter((s) => !s.sent),
    sent: async (ids) => {
      set(markSent(state.work, ids));
      await save();
    },
    fetch: (url, init) => fetch(url, init),
    now: Date.now,
    randomBytes: (n) => Crypto.getRandomBytes(n),
  });
}

/** Unpairing erases the history with the plan. */
export async function forgetWork(): Promise<void> {
  await loadWork();
  const alert = nextAlert(state.work);
  set(initialWork());
  await after(async () => {
    const f = file();
    if (f.exists) f.delete();
    if (alert) await Notifications.cancelScheduledNotificationAsync(idOf(alert)).catch(() => {});
  });
}
