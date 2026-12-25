import { load, type Store } from "@tauri-apps/plugin-store";
import { isTauriEnv } from "./moodle";
import type { AppSettings, QuickLink, Session, ThemeMode } from "./types";

export const UI_SCALE_MIN = 75;
export const UI_SCALE_MAX = 130;
export const UI_SCALE_STEP = 5;
export const UI_SCALE_DEFAULT = 100;

export function clampUiScale(raw: number): number {
  if (!Number.isFinite(raw)) return UI_SCALE_DEFAULT;
  const snapped = Math.round(raw / UI_SCALE_STEP) * UI_SCALE_STEP;
  return Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN, snapped));
}

function resolveSavedUiScale(saved: Partial<AppSettings>): number {
  if (typeof saved.uiScale === "number") return clampUiScale(saved.uiScale);
  if (saved.fontSize === "compact") return 90;
  if (saved.fontSize === "large") return 110;
  return UI_SCALE_DEFAULT;
}

export const DEFAULT_SETTINGS: AppSettings = {
  webOpenMode: "in-app",
  useAutologin: true,
  notificationsEnabled: true,
  moodleNotificationsEnabled: true,
  minimizeToTray: true,
  autoCheckUpdates: true,
  reminderHours: [24, 3],
  urgentThresholdHours: 48,
  autoSyncMinutes: 15,
  defaultCoursesTab: "inprogress",
  defaultCourseSectionsCollapsed: false,
  uiScale: UI_SCALE_DEFAULT,
  contentWidth: "normal",
  downloadDir: "",
  dashboardWidgets: [
    { id: "urgent", enabled: true },
    { id: "upcoming", enabled: true },
    { id: "progress", enabled: true },
    { id: "pinnedCourses", enabled: false },
    { id: "activeCourses", enabled: false },
    { id: "quickLinks", enabled: false },
  ],
};

const STORE_FILE = "better-lms-itk.json";

let storePromise: Promise<Store | null> | null = null;

async function getStore(): Promise<Store | null> {
  if (!isTauriEnv()) return null;
  if (!storePromise) {
    storePromise = load(STORE_FILE, { autoSave: true }).catch(() => null);
  }
  return storePromise;
}

async function storeGet<T>(key: string): Promise<T | null> {
  const store = await getStore();
  if (store) {
    const val = await store.get<T>(key);
    return val ?? null;
  }
  const raw = localStorage.getItem(`blms:${key}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function storeSet<T>(key: string, value: T): Promise<void> {
  const store = await getStore();
  if (store) {
    await store.set(key, value);
    await store.save();
    return;
  }
  localStorage.setItem(`blms:${key}`, JSON.stringify(value));
}

async function storeDelete(key: string): Promise<void> {
  const store = await getStore();
  if (store) {
    await store.delete(key);
    await store.save();
    return;
  }
  localStorage.removeItem(`blms:${key}`);
}

export async function loadSession(): Promise<Session | null> {
  return storeGet<Session>("session");
}

export async function saveSession(session: Session): Promise<void> {
  await storeSet("session", session);
}

export async function clearSession(): Promise<void> {
  await storeDelete("session");
}

export interface CacheEnvelope<T> {
  updatedAt: number;
  data: T;
}

export async function readCache<T>(key: string): Promise<CacheEnvelope<T> | null> {
  return storeGet<CacheEnvelope<T>>(`cache:${key}`);
}

export async function writeCache<T>(key: string, data: T): Promise<CacheEnvelope<T>> {
  const envelope: CacheEnvelope<T> = {
    updatedAt: Date.now(),
    data,
  };
  await storeSet(`cache:${key}`, envelope);
  return envelope;
}

export async function loadQuickLinks(): Promise<QuickLink[]> {
  return (await storeGet<QuickLink[]>("quickLinks")) ?? [];
}

export async function saveQuickLinks(links: QuickLink[]): Promise<void> {
  await storeSet("quickLinks", links);
}

export async function loadTheme(): Promise<ThemeMode> {
  return (await storeGet<ThemeMode>("theme")) ?? "system";
}

export async function saveTheme(theme: ThemeMode): Promise<void> {
  await storeSet("theme", theme);
}

export async function loadNotifiedKeys(): Promise<string[]> {
  return (await storeGet<string[]>("notifiedDeadlines")) ?? [];
}

export async function saveNotifiedKeys(keys: string[]): Promise<void> {
  // Keep latest 200 keys to prevent unbounded growth
  await storeSet("notifiedDeadlines", keys.slice(-200));
}

export async function loadSeenMoodleNotifIds(
  scope: { userId: number }
): Promise<number[] | null> {
  return storeGet<number[]>(`seenMoodleNotifs:${scope.userId}`);
}

export async function saveSeenMoodleNotifIds(spec: {
  userId: number;
  ids: number[];
}): Promise<void> {
  await storeSet(`seenMoodleNotifs:${spec.userId}`, spec.ids.slice(-200));
}

export async function loadSettings(): Promise<AppSettings> {
  const saved = await storeGet<Partial<AppSettings>>("appSettings");
  if (!saved) return DEFAULT_SETTINGS;

  // Ensure any newly added widget IDs exist in dashboardWidgets
  const savedWidgets = Array.isArray(saved.dashboardWidgets)
    ? saved.dashboardWidgets
    : DEFAULT_SETTINGS.dashboardWidgets;
  const knownIds = new Set(savedWidgets.map((w) => w.id));
  const mergedWidgets = [
    ...savedWidgets,
    ...DEFAULT_SETTINGS.dashboardWidgets.filter((w) => !knownIds.has(w.id)),
  ];

  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    uiScale: resolveSavedUiScale(saved),
    dashboardWidgets: mergedWidgets,
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await storeSet("appSettings", settings);
}

export async function clearApiCache(): Promise<number> {
  const store = await getStore();
  let removed = 0;
  if (store) {
    const keys = await store.keys();
    for (const k of keys) {
      if (k.startsWith("cache:")) {
        await store.delete(k);
        removed++;
      }
    }
    await store.save();
    return removed;
  }

  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k && k.startsWith("blms:cache:")) {
      localStorage.removeItem(k);
      removed++;
    }
  }
  return removed;
}

export async function loadOfflineQueue<T>(scope: { userId: number }): Promise<T[]> {
  return (await storeGet<T[]>(`offlineQueue:${scope.userId}`)) ?? [];
}

export async function saveOfflineQueue<T>(spec: {
  userId: number;
  items: T[];
}): Promise<void> {
  await storeSet(`offlineQueue:${spec.userId}`, spec.items);
}

export async function loadSavedAccounts(): Promise<Session[]> {
  return (await storeGet<Session[]>("savedAccounts")) ?? [];
}

export async function upsertSavedAccount(session: Session): Promise<Session[]> {
  const current = await loadSavedAccounts();
  const filtered = current.filter(
    (s) => !(s.userid === session.userid && s.baseUrl === session.baseUrl)
  );
  const next = [session, ...filtered];
  await storeSet("savedAccounts", next);
  return next;
}

export async function removeSavedAccount(target: {
  userid: number;
  baseUrl: string;
}): Promise<Session[]> {
  const current = await loadSavedAccounts();
  const next = current.filter(
    (s) => !(s.userid === target.userid && s.baseUrl === target.baseUrl)
  );
  await storeSet("savedAccounts", next);
  return next;
}

export interface UpdatePrefs {
  lastCheckedAt?: number;
  skippedVersion?: string;
}

export async function loadUpdatePrefs(): Promise<UpdatePrefs> {
  return (await storeGet<UpdatePrefs>("updatePrefs")) ?? {};
}

export async function saveUpdatePrefs(prefs: UpdatePrefs): Promise<void> {
  await storeSet("updatePrefs", prefs);
}
