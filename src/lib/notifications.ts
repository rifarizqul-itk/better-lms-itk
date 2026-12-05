import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import { isTauriEnv } from "./moodle";
import { loadNotifiedKeys, saveNotifiedKeys } from "./storage";
import type { AppSettings, CalendarEvent } from "./types";
import { formatRelativeDeadline } from "./utils";

/**
 * Checks upcoming deadlines and fires local OS notifications based on user-configured
 * reminderHours (e.g. [24, 3]), deduplicated in local store.
 */
export async function checkAndNotifyDeadlines(
  events: CalendarEvent[],
  settings?: Pick<AppSettings, "notificationsEnabled" | "reminderHours">
): Promise<void> {
  if (!isTauriEnv() || events.length === 0) return;
  if (settings && !settings.notificationsEnabled) return;

  const windows = (settings?.reminderHours ?? [24, 3])
    .filter((h) => h > 0)
    .sort((a, b) => a - b); // smallest window first
  if (windows.length === 0) return;

  try {
    let granted = await isPermissionGranted();
    if (!granted) {
      const perm = await requestPermission();
      granted = perm === "granted";
    }
    if (!granted) return;

    const notified = new Set(await loadNotifiedKeys());
    const nowSec = Math.floor(Date.now() / 1000);
    let changed = false;

    for (const ev of events) {
      const diff = ev.timesort - nowSec;
      if (diff <= 0) continue;

      const matchedHour = windows.find((h) => diff <= h * 3600);
      if (!matchedHour) continue;

      const key = `${ev.id}:${ev.timesort}:${matchedHour}h`;
      if (notified.has(key)) continue;

      const courseName = ev.course?.fullname ?? "E-Learning ITK";
      sendNotification({
        title: `Deadline < ${matchedHour} jam: ${ev.name}`,
        body: `${courseName} — ${formatRelativeDeadline(ev.timesort)}`,
      });
      notified.add(key);
      changed = true;
    }

    if (changed) {
      await saveNotifiedKeys(Array.from(notified));
    }
  } catch {
    // Ignore on unsupported environments
  }
}

export async function sendTestNotification(): Promise<boolean> {
  if (!isTauriEnv()) return false;
  let granted = await isPermissionGranted();
  if (!granted) {
    const perm = await requestPermission();
    granted = perm === "granted";
  }
  if (!granted) return false;

  sendNotification({
    title: "Better LMS ITK — Tes Notifikasi",
    body: "Pengingat deadline lokal aktif dan siap menjaga tugasmu tepat waktu!",
  });
  return true;
}
