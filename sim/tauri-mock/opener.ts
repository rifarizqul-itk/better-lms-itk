// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { emitSimNativeEvent } from "../simConfig";

export async function openUrl(url: string): Promise<void> {
  emitSimNativeEvent({
    kind: "browser",
    title: "External Browser (Simulasi)",
    detail: `Tautan tertahan di mode isolasi: ${url}`,
  });
}
