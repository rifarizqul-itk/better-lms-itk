// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { emitSimNativeEvent } from "../simConfig";

export type DownloadEvent =
  | { event: "Started"; data: { contentLength?: number } }
  | { event: "Progress"; data: { chunkLength: number } }
  | { event: "Finished" };

export interface Update {
  version: string;
  currentVersion: string;
  date?: string;
  body?: string;
  downloadAndInstall: (onEvent?: (event: DownloadEvent) => void) => Promise<void>;
}

export async function check(): Promise<Update | null> {
  emitSimNativeEvent({
    kind: "notification",
    title: "Cek Pembaruan Desktop (Simulasi)",
    detail: "Versi terbaru sudah terpasang (v0.8.0).",
  });
  return null;
}
