// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import type { SimPlatform, SimScenario } from "../simConfig";

export type StudioViewMode = "both" | "android-trio" | "android" | "windows";
export type ZoomMode = "auto" | "1" | "0.85" | "0.75";
export type AndroidNavMode = "gesture" | "three-button" | "none";
export type CutoutStyle = "punch" | "drop" | "none";

export interface DevicePreset {
  id: string;
  label: string;
  shortLabel: string;
  group: string;
  platform: SimPlatform;
  width: number;
  height: number;
  dpr: number;
  physical: string;
  cutout: CutoutStyle;
  safeTop: number;
  safeBottom: number;
  fluid?: boolean;
}

export const ANDROID_PRESETS: DevicePreset[] = [
  // Populer di Indonesia - Budget & Entry (320-360 dp)
  {
    id: "galaxy-a15",
    label: "Samsung Galaxy A15 / A05s (360×800)",
    shortLabel: "Galaxy A15",
    group: "Populer di Indonesia (320-360dp)",
    platform: "android",
    width: 360,
    height: 800,
    dpr: 3,
    physical: "1080×2340",
    cutout: "drop",
    safeTop: 28,
    safeBottom: 20,
  },
  {
    id: "oppo-vivo-realme-hd",
    label: "OPPO A / Vivo Y / Realme C (360×806)",
    shortLabel: "OPPO A / Vivo Y",
    group: "Populer di Indonesia (320-360dp)",
    platform: "android",
    width: 360,
    height: 806,
    dpr: 2,
    physical: "720×1612",
    cutout: "drop",
    safeTop: 28,
    safeBottom: 20,
  },
  {
    id: "android-compact-640",
    label: "Android Compact / Layar Pendek (360×640)",
    shortLabel: "Compact 360×640",
    group: "Populer di Indonesia (320-360dp)",
    platform: "android",
    width: 360,
    height: 640,
    dpr: 2,
    physical: "720×1280",
    cutout: "none",
    safeTop: 24,
    safeBottom: 16,
  },
  {
    id: "android-display-zoom-320",
    label: "Display Zoom Besar / Ekstra Sempit (320×640)",
    shortLabel: "Display Zoom 320dp",
    group: "Populer di Indonesia (320-360dp)",
    platform: "android",
    width: 320,
    height: 640,
    dpr: 2.25,
    physical: "720×1440",
    cutout: "drop",
    safeTop: 26,
    safeBottom: 18,
  },

  // Mid-Range Populer Mahasiswa (384-412 dp)
  {
    id: "redmi-note-13",
    label: "Xiaomi Redmi Note 13 / 14 (393×873)",
    shortLabel: "Redmi Note 13",
    group: "Mid-Range Mahasiswa (384-412dp)",
    platform: "android",
    width: 393,
    height: 873,
    dpr: 2.75,
    physical: "1080×2400",
    cutout: "punch",
    safeTop: 32,
    safeBottom: 20,
  },
  {
    id: "oppo-reno-realme-pro",
    label: "OPPO Reno / Vivo V / Realme Pro (393×873)",
    shortLabel: "OPPO Reno / Vivo V",
    group: "Mid-Range Mahasiswa (384-412dp)",
    platform: "android",
    width: 393,
    height: 873,
    dpr: 2.75,
    physical: "1080×2400",
    cutout: "punch",
    safeTop: 30,
    safeBottom: 20,
  },
  {
    id: "poco-x6-pro",
    label: "POCO X6 Pro / Xiaomi 14T (407×905)",
    shortLabel: "POCO X6 Pro",
    group: "Mid-Range Mahasiswa (384-412dp)",
    platform: "android",
    width: 407,
    height: 905,
    dpr: 3,
    physical: "1220×2712",
    cutout: "punch",
    safeTop: 32,
    safeBottom: 20,
  },
  {
    id: "galaxy-a55",
    label: "Samsung Galaxy A55 / A35 (412×892)",
    shortLabel: "Galaxy A55",
    group: "Mid-Range Mahasiswa (384-412dp)",
    platform: "android",
    width: 412,
    height: 892,
    dpr: 2.625,
    physical: "1080×2340",
    cutout: "punch",
    safeTop: 30,
    safeBottom: 20,
  },

  // Flagship Android
  {
    id: "galaxy-s24-base",
    label: "Samsung Galaxy S24 / S25 Base (360×780)",
    shortLabel: "Galaxy S24",
    group: "Flagship Android",
    platform: "android",
    width: 360,
    height: 780,
    dpr: 3,
    physical: "1080×2340",
    cutout: "punch",
    safeTop: 30,
    safeBottom: 18,
  },
  {
    id: "galaxy-s24-ultra-std",
    label: "Samsung Galaxy S24+ / S25 Ultra Std (384×832)",
    shortLabel: "S24/S25 Ultra (384)",
    group: "Flagship Android",
    platform: "android",
    width: 384,
    height: 832,
    dpr: 3.75,
    physical: "1440×3120",
    cutout: "punch",
    safeTop: 32,
    safeBottom: 20,
  },
  {
    id: "galaxy-s25-ultra-lg",
    label: "Samsung Galaxy S25 Ultra Wide (412×915)",
    shortLabel: "S25 Ultra (412)",
    group: "Flagship Android",
    platform: "android",
    width: 412,
    height: 915,
    dpr: 3.5,
    physical: "1440×3120",
    cutout: "punch",
    safeTop: 32,
    safeBottom: 20,
  },
  {
    id: "pixel-9",
    label: "Google Pixel 8 / 9 (412×915)",
    shortLabel: "Pixel 9",
    group: "Flagship Android",
    platform: "android",
    width: 412,
    height: 915,
    dpr: 2.625,
    physical: "1080×2400",
    cutout: "punch",
    safeTop: 32,
    safeBottom: 20,
  },
  {
    id: "pixel-9-pro-xl",
    label: "Google Pixel 9 Pro XL (448×997)",
    shortLabel: "Pixel 9 Pro XL",
    group: "Flagship Android",
    platform: "android",
    width: 448,
    height: 997,
    dpr: 3,
    physical: "1344×2992",
    cutout: "punch",
    safeTop: 36,
    safeBottom: 22,
  },

  // Foldables & Tablet Android
  {
    id: "z-fold-cover",
    label: "Galaxy Z Fold6 (Cover Screen 373×840)",
    shortLabel: "Z Fold6 Cover",
    group: "Foldables & Tablet Android",
    platform: "android",
    width: 373,
    height: 840,
    dpr: 2.6,
    physical: "968×2376",
    cutout: "punch",
    safeTop: 30,
    safeBottom: 20,
  },
  {
    id: "z-fold-inner",
    label: "Galaxy Z Fold6 (Unfolded 756×884)",
    shortLabel: "Z Fold6 Unfolded",
    group: "Foldables & Tablet Android",
    platform: "android",
    width: 756,
    height: 884,
    dpr: 2.45,
    physical: "1856×2160",
    cutout: "none",
    safeTop: 24,
    safeBottom: 16,
  },
  {
    id: "galaxy-tab-s9",
    label: "Samsung Galaxy Tab S9 11\" (800×1280)",
    shortLabel: "Galaxy Tab S9",
    group: "Foldables & Tablet Android",
    platform: "android",
    width: 800,
    height: 1280,
    dpr: 2,
    physical: "1600×2560",
    cutout: "none",
    safeTop: 24,
    safeBottom: 16,
  },
  {
    id: "xiaomi-pad-6",
    label: "Xiaomi Pad 6 11\" (900×1440)",
    shortLabel: "Xiaomi Pad 6",
    group: "Foldables & Tablet Android",
    platform: "android",
    width: 900,
    height: 1440,
    dpr: 2,
    physical: "1800×2880",
    cutout: "none",
    safeTop: 24,
    safeBottom: 16,
  },
];

export const ANDROID_TRIO_IDS = ["galaxy-a15", "redmi-note-13", "pixel-9"] as const;

export const WINDOWS_PRESETS: DevicePreset[] = [
  {
    id: "win-laptop",
    label: "Laptop (1280×800)",
    shortLabel: "Laptop 1280×800",
    group: "Windows Desktop",
    platform: "windows",
    width: 1280,
    height: 800,
    dpr: 1,
    physical: "1280×800",
    cutout: "none",
    safeTop: 0,
    safeBottom: 0,
  },
  {
    id: "win-compact",
    label: "Compact Window (1024×700)",
    shortLabel: "Compact 1024×700",
    group: "Windows Desktop",
    platform: "windows",
    width: 1024,
    height: 700,
    dpr: 1,
    physical: "1024×700",
    cutout: "none",
    safeTop: 0,
    safeBottom: 0,
  },
  {
    id: "win-fhd",
    label: "Desktop HD (1440×900)",
    shortLabel: "Desktop 1440×900",
    group: "Windows Desktop",
    platform: "windows",
    width: 1440,
    height: 900,
    dpr: 1,
    physical: "1440×900",
    cutout: "none",
    safeTop: 0,
    safeBottom: 0,
  },
  {
    id: "win-fluid",
    label: "Fluid (Penuh Layar)",
    shortLabel: "Fluid",
    group: "Windows Desktop",
    platform: "windows",
    width: 1280,
    height: 800,
    dpr: 1,
    physical: "Responsive",
    cutout: "none",
    safeTop: 0,
    safeBottom: 0,
    fluid: true,
  },
];

export const SCENARIO_OPTIONS: Array<{ id: SimScenario; label: string; hint: string }> = [
  { id: "rich", label: "Full Data (ITK)", hint: "Matkul, deadline, nilai, forum, chat & modul lengkap" },
  { id: "login", label: "Login Screen", hint: "Uji tampilan masuk akun, SSO, dan token" },
  { id: "empty", label: "Empty State", hint: "Uji tampilan kosong tanpa matkul & tugas" },
  { id: "stress", label: "Stress Test", hint: "Nama matkul panjang, badge banyak & deadline padat" },
];

export const LATENCY_OPTIONS: Array<{ ms: number; label: string }> = [
  { ms: 0, label: "Instant (0ms)" },
  { ms: 350, label: "Normal (350ms)" },
  { ms: 1200, label: "Slow (1.2s, Cek Skeleton)" },
];

export const NAV_MODE_OPTIONS: Array<{ id: AndroidNavMode; label: string }> = [
  { id: "gesture", label: "Nav: Gesture (~20dp)" },
  { id: "three-button", label: "Nav: 3-Button (48dp)" },
  { id: "none", label: "Nav: Off (0dp)" },
];

export const FONT_SCALE_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 1, label: "Font OS: 100%" },
  { value: 1.15, label: "Font OS: 115% (Besar)" },
  { value: 1.3, label: "Font OS: 130% (Aksesibilitas)" },
];

export function resolveSafeInsets(
  preset: DevicePreset,
  navMode: AndroidNavMode
): { safeTop: number; safeBottom: number } {
  if (preset.platform !== "android" || navMode === "none") {
    return { safeTop: 0, safeBottom: 0 };
  }
  return {
    safeTop: preset.safeTop,
    safeBottom: navMode === "three-button" ? 48 : preset.safeBottom,
  };
}
