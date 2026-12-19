import { toggleManualCompletion } from "./moodle";
import { loadOfflineQueue, saveOfflineQueue } from "./storage";
import type { OfflineCompletionAction, Session } from "./types";

export async function enqueueCompletionAction(req: {
  cmid: number;
  completed: boolean;
}): Promise<number> {
  const current = await loadOfflineQueue<OfflineCompletionAction>();
  const filtered = current.filter((a) => a.cmid !== req.cmid);
  const next: OfflineCompletionAction[] = [
    ...filtered,
    {
      id: `${req.cmid}-${Date.now()}`,
      cmid: req.cmid,
      completed: req.completed,
      queuedAt: Date.now(),
    },
  ];
  await saveOfflineQueue(next);
  return next.length;
}

export async function getOfflineQueueCount(): Promise<number> {
  const current = await loadOfflineQueue<OfflineCompletionAction>();
  return current.length;
}

export async function flushOfflineQueue(
  session: Session
): Promise<{ synced: number; remaining: number }> {
  const current = await loadOfflineQueue<OfflineCompletionAction>();
  if (current.length === 0) return { synced: 0, remaining: 0 };

  const failed: OfflineCompletionAction[] = [];
  let synced = 0;

  for (const action of current) {
    try {
      await toggleManualCompletion(session, action.cmid, action.completed);
      synced += 1;
    } catch {
      failed.push(action);
    }
  }

  await saveOfflineQueue(failed);
  return { synced, remaining: failed.length };
}
