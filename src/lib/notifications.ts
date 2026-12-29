// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import {
  cancelAll,
  createChannel,
  Importance,
  onAction,
  requestPermission,
  sendNotification,
  Visibility,
} from "@tauri-apps/plugin-notification";
import { isTauriEnv } from "./moodle";
import {
  loadNotifiedKeys,
  loadSeenMoodleNotifIds,
  saveNotifiedKeys,
  saveSeenMoodleNotifIds,
} from "./storage";
import type { AppSettings, CalendarEvent, MoodleNotification } from "./types";

export type RuntimePlatform = "android" | "ios" | "windows" | "macos" | "linux" | "web";
export type NotificationPermissionStatus = "granted" | "denied" | "prompt" | "unsupported";

export interface NotificationActionPayload {
  kind: "deadline" | "moodle_notif";
  courseId?: number;
  eventId?: number;
  url?: string;
}

const KNOWN_PLATFORMS = new Set<string>(["android", "ios", "windows", "macos", "linux"]);
const CHANNEL_DEADLINE = "deadline_reminders";
const CHANNEL_URGENT = "deadline_urgent";
const CHANNEL_MOODLE = "moodle_updates";
const MAX_ANDROID_BATCH = 45;
const MAX_DESKTOP_TIMER_MS = 24 * 60 * 60 * 1000;
const MIN_FUTURE_LEAD_MS = 15 * 1000;

let cachedPlatform: RuntimePlatform | null = null;
let androidChannelsReady = false;
let permissionPromptedThisSession = false;

const desktopTimers = new Map<string, ReturnType<typeof setTimeout>>();
let deadlineSyncChain: Promise<void> = Promise.resolve();
let deadlineSyncSeq = 0;
const moodleNotifChains = new Map<number, Promise<void>>();

function fallbackPlatformFromAgent(): RuntimePlatform {
  return /android/i.test(navigator.userAgent) ? "android" : "windows";
}

export async function getRuntimePlatform(): Promise<RuntimePlatform> {
  if (cachedPlatform) return cachedPlatform;
  if (!isTauriEnv()) {
    cachedPlatform = "web";
    return cachedPlatform;
  }
  try {
    const raw = await invoke<string>("get_runtime_platform");
    cachedPlatform = KNOWN_PLATFORMS.has(raw)
      ? (raw as RuntimePlatform)
      : fallbackPlatformFromAgent();
  } catch {
    cachedPlatform = fallbackPlatformFromAgent();
  }
  return cachedPlatform;
}

export function isMobilePlatform(platform: RuntimePlatform): boolean {
  return platform === "android" || platform === "ios";
}

export async function setMinimizeToTray(enabled: boolean): Promise<void> {
  if (!isTauriEnv()) return;
  const platform = await getRuntimePlatform();
  if (isMobilePlatform(platform)) return;
  try {
    await invoke("set_minimize_to_tray", { enabled });
  } catch {
    // Ignore on unsupported environments
  }
}

export async function getNotificationPermissionState(): Promise<NotificationPermissionStatus> {
  if (!isTauriEnv()) return "unsupported";
  try {
    const granted = await invoke<boolean | null>("plugin:notification|is_permission_granted");
    return granted === true ? "granted" : granted === false ? "denied" : "prompt";
  } catch {
    return "unsupported";
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermissionStatus> {
  if (!isTauriEnv()) return "unsupported";
  try {
    await requestPermission();
    return await getNotificationPermissionState();
  } catch {
    return "denied";
  }
}

async function ensurePermissionForSync(): Promise<boolean> {
  const status = await getNotificationPermissionState();
  if (status === "granted") return true;
  if (status === "prompt" && !permissionPromptedThisSession) {
    permissionPromptedThisSession = true;
    return (await requestNotificationPermission()) === "granted";
  }
  return false;
}

const ANDROID_CHANNELS = [
  {
    id: CHANNEL_DEADLINE,
    name: "Pengingat Deadline",
    description: "Pengingat jadwal pengumpulan tugas dan kuis",
    importance: Importance.Default,
    visibility: Visibility.Public,
    vibration: true,
  },
  {
    id: CHANNEL_URGENT,
    name: "Deadline Mendesak",
    description: "Pengingat akhir 3 jam atau 1 jam sebelum tenggat",
    importance: Importance.High,
    visibility: Visibility.Public,
    vibration: true,
  },
  {
    id: CHANNEL_MOODLE,
    name: "Notifikasi Moodle",
    description: "Nilai baru, balasan forum, dan pesan dari E-Learning ITK",
    importance: Importance.Default,
    visibility: Visibility.Private,
    vibration: true,
  },
];

async function ensureAndroidChannels(): Promise<void> {
  if (androidChannelsReady) return;
  if ((await getRuntimePlatform()) !== "android") return;
  try {
    for (const ch of ANDROID_CHANNELS) {
      await createChannel(ch);
    }
    androidChannelsReady = true;
  } catch {
    // Channels may fail in non-Android mocks
  }
}

function computeNotificationId(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash & 0x7fffffff) || 1;
}

function formatDueClock(ev: CalendarEvent): string {
  const d = new Date(ev.timesort * 1000);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function formatHourWindowLabel(hour: number): string {
  return hour >= 48 && hour % 24 === 0 ? `${hour / 24} hari` : `${hour} jam`;
}

interface ScheduledReminderItem {
  key: string;
  id: number;
  triggerMs: number;
  title: string;
  body: string;
  channelId: string;
  extra: NotificationActionPayload;
}

interface ReminderBuildContext {
  validHours: number[];
  userId: number;
  nowMs: number;
}

function buildEventReminders(
  ev: CalendarEvent,
  ctx: ReminderBuildContext
): ScheduledReminderItem[] {
  const dueMs = ev.timesort * 1000;
  if (dueMs <= ctx.nowMs) return [];

  const courseName = ev.course?.fullname ?? "E-Learning ITK";
  const dueClock = formatDueClock(ev);
  const cutoffMs = ctx.nowMs + MIN_FUTURE_LEAD_MS;
  const items: ScheduledReminderItem[] = [];

  for (const hr of ctx.validHours) {
    const triggerMs = dueMs - hr * 3600 * 1000;
    if (triggerMs <= cutoffMs) continue;
    const key = `${ctx.userId}:${ev.id}:${ev.timesort}:${hr}h`;
    items.push({
      key,
      id: computeNotificationId(key),
      triggerMs,
      title: ev.name,
      body: `${courseName} (${formatHourWindowLabel(hr)} lagi, tenggat ${dueClock})`,
      channelId: hr <= 3 ? CHANNEL_URGENT : CHANNEL_DEADLINE,
      extra: {
        kind: "deadline",
        courseId: ev.course?.id,
        eventId: ev.id,
        url: ev.action?.url ?? ev.url,
      },
    });
  }
  return items;
}

function buildFutureReminders(
  events: CalendarEvent[],
  ctx: ReminderBuildContext
): ScheduledReminderItem[] {
  if (ctx.validHours.length === 0) return [];
  const items = events.flatMap((ev) => buildEventReminders(ev, ctx));
  return items.sort((a, b) => a.triggerMs - b.triggerMs);
}

function clearDesktopTimers(): void {
  for (const timer of desktopTimers.values()) {
    clearTimeout(timer);
  }
  desktopTimers.clear();
}

export async function clearAllScheduledReminders(): Promise<void> {
  clearDesktopTimers();
  if (!isTauriEnv()) return;
  if (!isMobilePlatform(await getRuntimePlatform())) return;
  try {
    await cancelAll();
  } catch {
    // Ignore cancel errors
  }
}

function toAndroidBatchPayload(item: ScheduledReminderItem) {
  const base = {
    id: item.id,
    title: item.title,
    body: item.body,
    channelId: item.channelId,
    group: "blms_deadlines",
    iconColor: "#3b5998",
    isAutoCancel: true,
    extra: item.extra,
    schedule: {
      at: {
        date: new Date(item.triggerMs).toISOString(),
        repeating: false,
        allowWhileIdle: true,
      },
    },
  };
  return { ...base, sourceJson: JSON.stringify(base) };
}

async function scheduleAndroidBatch(items: ScheduledReminderItem[]): Promise<void> {
  await ensureAndroidChannels();
  try {
    await cancelAll();
  } catch {
    // Ignore if none pending
  }
  if (items.length === 0) return;

  const batchItems = items.slice(0, MAX_ANDROID_BATCH).map(toAndroidBatchPayload);
  try {
    await invoke("plugin:notification|batch", { notifications: batchItems });
  } catch {
    // Fallback gracefully if batch command is unavailable
  }
}

async function fireDesktopReminder(item: ScheduledReminderItem): Promise<void> {
  const notified = new Set(await loadNotifiedKeys());
  if (notified.has(item.key)) return;

  sendNotification({
    id: item.id,
    title: item.title,
    body: item.body,
    extra: item.extra as unknown as Record<string, unknown>,
  });
  notified.add(item.key);
  await saveNotifiedKeys(Array.from(notified));
}

async function armDesktopTimers(items: ScheduledReminderItem[]): Promise<void> {
  clearDesktopTimers();
  if (items.length === 0) return;

  const notified = new Set(await loadNotifiedKeys());
  const nowMs = Date.now();

  for (const item of items) {
    if (notified.has(item.key)) continue;
    const delayMs = item.triggerMs - nowMs;
    if (delayMs <= 0 || delayMs > MAX_DESKTOP_TIMER_MS) continue;

    const timer = setTimeout(() => {
      desktopTimers.delete(item.key);
      void fireDesktopReminder(item);
    }, delayMs);
    desktopTimers.set(item.key, timer);
  }
}

async function executeDeadlineReminderSync(spec: {
  events: CalendarEvent[];
  settings: Pick<AppSettings, "notificationsEnabled" | "reminderHours">;
  userId: number;
}): Promise<void> {
  if (!spec.settings.notificationsEnabled || spec.settings.reminderHours.length === 0) {
    await clearAllScheduledReminders();
    return;
  }

  if (!(await ensurePermissionForSync())) {
    await clearAllScheduledReminders();
    return;
  }

  const validHours = spec.settings.reminderHours.filter((h) => h > 0);
  const items = buildFutureReminders(spec.events, {
    validHours,
    userId: spec.userId,
    nowMs: Date.now(),
  });
  if (isMobilePlatform(await getRuntimePlatform())) {
    await scheduleAndroidBatch(items);
  } else {
    await armDesktopTimers(items);
  }
}

export function syncDeadlineReminders(
  events: CalendarEvent[],
  settings: Pick<AppSettings, "notificationsEnabled" | "reminderHours">,
  userId: number
): Promise<void> {
  if (!isTauriEnv()) return Promise.resolve();
  const seq = ++deadlineSyncSeq;
  const run = deadlineSyncChain
    .catch(() => {})
    .then(async () => {
      if (seq !== deadlineSyncSeq) return;
      await executeDeadlineReminderSync({ events, settings, userId });
    });
  deadlineSyncChain = run;
  return run;
}

function formatMoodleNotifBody(item: MoodleNotification): string {
  const raw = item.smallmessage || item.text || "";
  const clean = raw.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return clean.slice(0, 140) || "Buka BetterLMS untuk melihat detail.";
}

function sendSingleMoodlePopup(
  item: MoodleNotification,
  ctx: { userId: number; extra: Record<string, unknown> }
): void {
  sendNotification({
    id: computeNotificationId(`moodle:${ctx.userId}:${item.id}`),
    title: item.shortenedsubject || item.subject || "Notifikasi Moodle",
    body: formatMoodleNotifBody(item),
    channelId: CHANNEL_MOODLE,
    extra: ctx.extra,
  });
}

function dispatchMoodlePopups(
  freshUnread: MoodleNotification[],
  userId: number
): void {
  const extra = { kind: "moodle_notif" } as Record<string, unknown>;
  if (freshUnread.length > 3) {
    sendNotification({
      title: `${freshUnread.length} Notifikasi Moodle Baru`,
      body: freshUnread[0].shortenedsubject || freshUnread[0].subject,
      channelId: CHANNEL_MOODLE,
      extra,
    });
    return;
  }

  const ctx = { userId, extra };
  for (const item of freshUnread) {
    sendSingleMoodlePopup(item, ctx);
  }
}

async function executeNotifyNewMoodleUpdates(spec: {
  userId: number;
  notifications: MoodleNotification[];
}): Promise<void> {
  const { userId, notifications } = spec;
  const seenIds = await loadSeenMoodleNotifIds({ userId });
  const currentIds = notifications.map((n) => n.id);
  if (seenIds === null) {
    await saveSeenMoodleNotifIds({ userId, ids: currentIds });
    return;
  }

  const seenSet = new Set(seenIds);
  const freshUnread = notifications.filter((n) => !n.read && !seenSet.has(n.id));
  if (freshUnread.length === 0) return;

  const permitted = await ensurePermissionForSync();
  await saveSeenMoodleNotifIds({
    userId,
    ids: Array.from(new Set([...seenIds, ...currentIds])),
  });
  if (!permitted) return;

  await ensureAndroidChannels();
  dispatchMoodlePopups(freshUnread, userId);
}

export function notifyNewMoodleUpdates(
  userId: number,
  notifications: MoodleNotification[],
  settings: Pick<AppSettings, "moodleNotificationsEnabled">
): Promise<void> {
  if (!isTauriEnv() || !settings.moodleNotificationsEnabled) return Promise.resolve();
  if (notifications.length === 0) return Promise.resolve();

  const prev = moodleNotifChains.get(userId) ?? Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(() => executeNotifyNewMoodleUpdates({ userId, notifications }));
  const tracked = next.finally(() => {
    if (moodleNotifChains.get(userId) === tracked) {
      moodleNotifChains.delete(userId);
    }
  });
  moodleNotifChains.set(userId, tracked);
  return tracked;
}

export async function sendTestNotification(): Promise<boolean> {
  if (!isTauriEnv()) return false;
  let status = await getNotificationPermissionState();
  if (status !== "granted") {
    status = await requestNotificationPermission();
  }
  if (status !== "granted") return false;

  await ensureAndroidChannels();
  sendNotification({
    title: "BetterLMS - Tes Notifikasi",
    body: "Pengingat deadline dan notifikasi Moodle siap digunakan.",
    channelId: CHANNEL_DEADLINE,
  });
  return true;
}

function parseActionPayload(raw: unknown): NotificationActionPayload | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (obj.kind !== "deadline" && obj.kind !== "moodle_notif") return null;
  return {
    kind: obj.kind,
    courseId: typeof obj.courseId === "number" ? obj.courseId : undefined,
    eventId: typeof obj.eventId === "number" ? obj.eventId : undefined,
    url: typeof obj.url === "string" ? obj.url : undefined,
  };
}

async function consumePendingAction(
  onPayload: (payload: NotificationActionPayload) => void
): Promise<void> {
  try {
    const parsed = parseActionPayload(await invoke<unknown>("take_pending_notification_action"));
    if (parsed) onPayload(parsed);
  } catch {
    // Ignore when command unavailable
  }
}

export async function initNotificationActionListener(
  onPayload: (payload: NotificationActionPayload) => void
): Promise<() => void> {
  if (!isTauriEnv()) return () => {};
  const cleanups: Array<() => void> = [];

  await consumePendingAction(onPayload);

  try {
    const unlistenEvent: UnlistenFn = await listen<unknown>(
      "blms://notification-action",
      (ev) => {
        const parsed = parseActionPayload(ev.payload);
        if (parsed) onPayload(parsed);
      }
    );
    cleanups.push(unlistenEvent);
  } catch {
    // Ignore in simulator
  }

  try {
    const listener = await onAction((performed) => {
      const parsed = parseActionPayload(performed.notification?.extra);
      if (parsed) onPayload(parsed);
    });
    cleanups.push(() => {
      void listener.unregister();
    });
  } catch {
    // Ignore on unsupported environments
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}
