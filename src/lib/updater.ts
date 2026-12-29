// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { isTauriEnv } from "@/lib/moodle";
import { getRuntimePlatform, isMobilePlatform } from "@/lib/notifications";
import { loadUpdatePrefs, saveUpdatePrefs, type UpdatePrefs } from "@/lib/storage";

export const REPO_RELEASES_URL =
  "https://github.com/rifarizqul-itk/better-lms-itk/releases/latest";

const AUTO_CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000;
const FALLBACK_APP_VERSION = "0.9.0";

export type UpdatePlatform = "desktop" | "android";

export interface UpdateProgress {
  downloaded: number;
  total: number | null;
  percent: number | null;
}

export interface AvailableUpdate {
  platform: UpdatePlatform;
  version: string;
  currentVersion: string;
  notes: string;
  publishedAt?: string;
  sizeBytes?: number;
  releaseUrl: string;
  assetName?: string;
  downloadUrl?: string;
  desktopHandle?: Update;
}

export type InstallOutcome =
  | "relaunching"
  | "android_launched"
  | "permission_required";

interface AndroidUpdateInfo {
  version: string;
  currentVersion: string;
  notes: string;
  publishedAt?: string;
  assetName: string;
  downloadUrl: string;
  sizeBytes: number;
  releaseUrl: string;
}

interface AndroidProgressPayload {
  downloaded: number;
  total: number | null;
  percent: number | null;
}

let cachedVersion: string | null = null;
let inFlightUpdateFetch: Promise<AvailableUpdate | null> | null = null;

export async function getAppVersion(): Promise<string> {
  if (cachedVersion) return cachedVersion;
  if (!isTauriEnv()) return FALLBACK_APP_VERSION;
  try {
    const version = await getVersion();
    cachedVersion = version;
    return version;
  } catch {
    return FALLBACK_APP_VERSION;
  }
}

export function normalizeVersionLabel(version: string): string {
  return version.trim().replace(/^v/i, "");
}

async function checkDesktopUpdate(
  currentVersion: string
): Promise<AvailableUpdate | null> {
  const update = await check();
  if (!update) return null;
  return {
    platform: "desktop",
    version: normalizeVersionLabel(update.version),
    currentVersion,
    notes: (update.body ?? "").trim(),
    publishedAt: update.date,
    releaseUrl: REPO_RELEASES_URL,
    desktopHandle: update,
  };
}

async function checkAndroidUpdate(): Promise<AvailableUpdate | null> {
  const info = await invoke<AndroidUpdateInfo | null>("check_android_update");
  if (!info) return null;
  return {
    platform: "android",
    version: normalizeVersionLabel(info.version),
    currentVersion: normalizeVersionLabel(info.currentVersion),
    notes: info.notes.trim(),
    publishedAt: info.publishedAt,
    sizeBytes: info.sizeBytes > 0 ? info.sizeBytes : undefined,
    releaseUrl: info.releaseUrl || REPO_RELEASES_URL,
    assetName: info.assetName,
    downloadUrl: info.downloadUrl,
  };
}

function isAutoCheckThrottled(prefs: UpdatePrefs, auto: boolean): boolean {
  if (!auto || !prefs.lastCheckedAt) return false;
  return Date.now() - prefs.lastCheckedAt < AUTO_CHECK_INTERVAL_MS;
}

function isVersionSkippedForAuto(
  prefs: UpdatePrefs,
  found: AvailableUpdate,
  auto: boolean
): boolean {
  return auto && prefs.skippedVersion === found.version;
}

function fetchUpdateOnce(spec: {
  isMobile: boolean;
  currentVersion: string;
}): Promise<AvailableUpdate | null> {
  if (inFlightUpdateFetch) return inFlightUpdateFetch;
  const pending = (
    spec.isMobile
      ? checkAndroidUpdate()
      : checkDesktopUpdate(spec.currentVersion)
  ).finally(() => {
    inFlightUpdateFetch = null;
  });
  inFlightUpdateFetch = pending;
  return pending;
}

export async function checkForAppUpdate(options?: {
  auto?: boolean;
}): Promise<AvailableUpdate | null> {
  if (!isTauriEnv()) return null;

  const isAuto = Boolean(options?.auto);
  const prefs = await loadUpdatePrefs();
  if (isAutoCheckThrottled(prefs, isAuto)) return null;

  const [platform, currentVersion] = await Promise.all([
    getRuntimePlatform(),
    getAppVersion(),
  ]);

  const found = await fetchUpdateOnce({
    isMobile: isMobilePlatform(platform),
    currentVersion,
  });

  await saveUpdatePrefs({
    ...prefs,
    lastCheckedAt: Date.now(),
  });

  if (!found || isVersionSkippedForAuto(prefs, found, isAuto)) {
    return null;
  }
  return found;
}

export async function skipUpdateVersion(version: string): Promise<void> {
  const prefs = await loadUpdatePrefs();
  await saveUpdatePrefs({
    ...prefs,
    skippedVersion: normalizeVersionLabel(version),
  });
}

function createDesktopProgressHandler(
  onProgress: (progress: UpdateProgress) => void
) {
  let total: number | null = null;
  let downloaded = 0;

  return (event: Parameters<Update["downloadAndInstall"]>[0] extends ((e: infer E) => void) | undefined ? E : never) => {
    if (event.event === "Started") {
      total = event.data.contentLength ?? null;
      downloaded = 0;
      onProgress({ downloaded, total, percent: total ? 0 : null });
      return;
    }
    if (event.event === "Progress") {
      downloaded += event.data.chunkLength;
      const percent = total && total > 0 ? Math.min(100, Math.round((downloaded / total) * 100)) : null;
      onProgress({ downloaded, total, percent });
      return;
    }
    onProgress({ downloaded: total ?? downloaded, total, percent: 100 });
  };
}

async function installDesktopUpdate(
  update: AvailableUpdate,
  onProgress: (progress: UpdateProgress) => void
): Promise<InstallOutcome> {
  if (!update.desktopHandle) {
    throw new Error("Handle pembaruan desktop tidak tersedia.");
  }

  await update.desktopHandle.downloadAndInstall(
    createDesktopProgressHandler(onProgress)
  );

  try {
    await relaunch();
  } catch {
    // On Windows passive NSIS mode, the installer already exits and relaunches the app.
  }
  return "relaunching";
}

async function installAndroidUpdate(
  update: AvailableUpdate,
  onProgress: (progress: UpdateProgress) => void
): Promise<InstallOutcome> {
  if (!update.downloadUrl || !update.assetName) {
    throw new Error("Tautan APK pembaruan tidak ditemukan.");
  }

  let unlisten: UnlistenFn | null = null;
  try {
    unlisten = await listen<AndroidProgressPayload>("app-update-progress", (evt) => {
      onProgress({
        downloaded: evt.payload.downloaded,
        total: evt.payload.total,
        percent: evt.payload.percent,
      });
    });

    const status = await invoke<string>("download_and_install_android_update", {
      downloadUrl: update.downloadUrl,
      assetName: update.assetName,
      expectedSize: update.sizeBytes ?? null,
    });
    return status === "permission_required"
      ? "permission_required"
      : "android_launched";
  } finally {
    unlisten?.();
  }
}

export async function downloadAndInstallUpdate(
  update: AvailableUpdate,
  onProgress: (progress: UpdateProgress) => void
): Promise<InstallOutcome> {
  if (update.platform === "android") {
    return installAndroidUpdate(update, onProgress);
  }
  return installDesktopUpdate(update, onProgress);
}

export async function retryInstallCachedAndroidApk(
  assetName: string
): Promise<InstallOutcome> {
  const status = await invoke<string>("install_cached_android_apk", {
    assetName,
  });
  return status === "permission_required"
    ? "permission_required"
    : "android_launched";
}

export async function cleanupUpdateInstallers(): Promise<void> {
  if (!isTauriEnv()) return;
  try {
    await invoke<number>("cleanup_update_installers");
  } catch {
    // Ignore best-effort cleanup errors
  }
}
