// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { emitSimNativeEvent } from "../simConfig";

export async function relaunch(): Promise<void> {
  emitSimNativeEvent({
    kind: "notification",
    title: "Relaunch Aplikasi (Simulasi)",
    detail: "Aplikasi diminta memulai ulang setelah pembaruan.",
  });
}
