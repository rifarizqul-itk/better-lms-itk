// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

export async function getVersion(): Promise<string> {
  return "0.8.0";
}

export async function onBackButtonPress(
  _handler: (payload: { canGoBack: boolean }) => void
): Promise<{ unregister: () => Promise<void> }> {
  return {
    unregister: async () => undefined,
  };
}

export async function exit(_code = 0): Promise<void> {
  return undefined;
}
