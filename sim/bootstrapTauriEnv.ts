// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { getSimConfig, type SimEnvPatch } from "./simConfig";

const win = window as unknown as Record<string, unknown>;
if (!("__TAURI_INTERNALS__" in win)) {
  win.__TAURI_INTERNALS__ = { __SIMULATOR__: true };
}

function applySimEnvPatch(patch: SimEnvPatch): void {
  const root = document.documentElement;
  root.style.setProperty("--sim-safe-top", `${patch.safeTop}px`);
  root.style.setProperty("--sim-safe-bottom", `${patch.safeBottom}px`);
  root.dataset.simOsFontScale = String(patch.fontScale);
  const appScale = Number(root.dataset.appScale ?? "1") || 1;
  const totalPct = Math.round(appScale * patch.fontScale * 1000) / 10;
  root.style.fontSize = totalPct === 100 ? "" : `${totalPct}%`;
}

const cfg = getSimConfig();
document.documentElement.dataset.simPlatform = cfg.platform;
applySimEnvPatch({
  safeTop: cfg.safeTop,
  safeBottom: cfg.safeBottom,
  fontScale: cfg.fontScale,
});

window.addEventListener("message", (event: MessageEvent) => {
  if (event.origin !== window.location.origin) return;
  const data = event.data as { type?: string; payload?: SimEnvPatch } | null;
  if (data?.type !== "SIM_ENV_UPDATE" || !data.payload) return;
  applySimEnvPatch(data.payload);
});
