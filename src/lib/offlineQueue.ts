// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { toggleManualCompletion } from "./moodle";
import { loadOfflineQueue, saveOfflineQueue } from "./storage";
import type { OfflineCompletionAction, Session } from "./types";

const MAX_RETRY_ATTEMPTS = 3;
const PERMANENT_ERROR_PATTERNS = [
  "dml_missing_record_exception",
  "invalidrecord",
  "nopermissions",
  "accessexception",
  "cannotupdatecompletion",
  "completionnotenabled",
];

function isPermanentCompletionError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return PERMANENT_ERROR_PATTERNS.some((pat) => msg.includes(pat));
}

export async function enqueueCompletionAction(req: {
  userId: number;
  cmid: number;
  completed: boolean;
}): Promise<number> {
  const current = await loadOfflineQueue<OfflineCompletionAction>({ userId: req.userId });
  const filtered = current.filter((a) => a.cmid !== req.cmid);
  const next: OfflineCompletionAction[] = [
    ...filtered,
    {
      id: `${req.cmid}-${Date.now()}`,
      cmid: req.cmid,
      completed: req.completed,
      queuedAt: Date.now(),
      attempts: 0,
    },
  ];
  await saveOfflineQueue({ userId: req.userId, items: next });
  return next.length;
}

export async function getOfflineQueueCount(userId: number): Promise<number> {
  const current = await loadOfflineQueue<OfflineCompletionAction>({ userId });
  return current.length;
}

type FlushResult = { synced: number; remaining: number };
const inFlightFlushes = new Map<number, Promise<FlushResult>>();

async function executeFlushOfflineQueue(session: Session): Promise<FlushResult> {
  const current = await loadOfflineQueue<OfflineCompletionAction>({
    userId: session.userid,
  });
  if (current.length === 0) return { synced: 0, remaining: 0 };

  const retryable: OfflineCompletionAction[] = [];
  let synced = 0;

  for (const action of current) {
    try {
      await toggleManualCompletion(session, action.cmid, action.completed);
      synced += 1;
    } catch (err) {
      const nextAttempts = (action.attempts ?? 0) + 1;
      if (!isPermanentCompletionError(err) && nextAttempts < MAX_RETRY_ATTEMPTS) {
        retryable.push({ ...action, attempts: nextAttempts });
      }
    }
  }

  await saveOfflineQueue({ userId: session.userid, items: retryable });
  return { synced, remaining: retryable.length };
}

export function flushOfflineQueue(session: Session): Promise<FlushResult> {
  const existing = inFlightFlushes.get(session.userid);
  if (existing) return existing;

  const pending = executeFlushOfflineQueue(session).finally(() => {
    inFlightFlushes.delete(session.userid);
  });
  inFlightFlushes.set(session.userid, pending);
  return pending;
}
