// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

export type UnlistenFn = () => void;

export async function listen<T>(
  _event: string,
  _handler: (event: { payload: T }) => void
): Promise<UnlistenFn> {
  return () => {};
}
