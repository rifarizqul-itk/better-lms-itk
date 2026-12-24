import { useCallback, useEffect, useRef, useState } from "react";
import { readCache, writeCache } from "@/lib/storage";

export interface SmartCacheResult<T> {
  data: T | null;
  loading: boolean;
  syncing: boolean;
  error: string | null;
  updatedAt: number | null;
  refresh: () => Promise<void>;
  setLocalData: (updater: (prev: T | null) => T | null) => void;
}

interface SyncCallbacks<T> {
  isStale: () => boolean;
  setData: (v: T | null) => void;
  setUpdatedAt: (v: number | null) => void;
  setLoading: (v: boolean) => void;
  setSyncing: (v: boolean) => void;
  setError: (v: string | null) => void;
}

async function hydrateInitialCache<T>(
  cacheKey: string,
  cb: SyncCallbacks<T>
): Promise<boolean> {
  const cached = await readCache<T>(cacheKey);
  if (cb.isStale() || !cached) return false;
  cb.setData(cached.data);
  cb.setUpdatedAt(cached.updatedAt);
  cb.setLoading(false);
  return true;
}

async function runFreshSync<T>(spec: {
  cacheKey: string;
  fetcher: () => Promise<T>;
  hasCached: boolean;
  cb: SyncCallbacks<T>;
}): Promise<void> {
  const { cacheKey, fetcher, hasCached, cb } = spec;
  cb.setSyncing(true);
  cb.setError(null);
  try {
    const fresh = await fetcher();
    if (cb.isStale()) return;
    const env = await writeCache(cacheKey, fresh);
    if (cb.isStale()) return;
    cb.setData(fresh);
    cb.setUpdatedAt(env.updatedAt);
  } catch (err) {
    if (!cb.isStale()) cb.setError(err instanceof Error ? err.message : String(err));
  } finally {
    if (!cb.isStale()) {
      cb.setSyncing(false);
      if (!hasCached) cb.setLoading(false);
    }
  }
}

/**
 * Stale-While-Revalidate hook backed by Tauri Store / localStorage.
 * Resets state immediately on cacheKey change and discards stale in-flight responses.
 */
export function useSmartCache<T>(
  cacheKey: string | null,
  fetcher: () => Promise<T>,
  deps: unknown[] = []
): SmartCacheResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const activeKeyRef = useRef<string | null>(cacheKey);
  const requestIdRef = useRef(0);

  const sync = useCallback(
    async (isInitial: boolean) => {
      const reqId = ++requestIdRef.current;
      const cb: SyncCallbacks<T> = {
        isStale: () => requestIdRef.current !== reqId,
        setData,
        setUpdatedAt,
        setLoading,
        setSyncing,
        setError,
      };
      if (!cacheKey) {
        setData(null);
        setUpdatedAt(null);
        setError(null);
        setSyncing(false);
        setLoading(false);
        return;
      }
      const hasCached = isInitial ? await hydrateInitialCache(cacheKey, cb) : false;
      if (cb.isStale()) return;
      await runFreshSync({ cacheKey, fetcher: fetcherRef.current, hasCached, cb });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cacheKey, ...deps]
  );

  useEffect(() => {
    if (activeKeyRef.current !== cacheKey) {
      activeKeyRef.current = cacheKey;
      setData(null);
      setUpdatedAt(null);
      setError(null);
    }
    setLoading(Boolean(cacheKey));
    void sync(true);
    return () => {
      requestIdRef.current += 1;
    };
  }, [cacheKey, sync]);

  const refresh = useCallback(async () => {
    await sync(false);
  }, [sync]);

  const setLocalData = useCallback(
    (updater: (prev: T | null) => T | null) => {
      setData((prev) => {
        const next = updater(prev);
        if (cacheKey && next !== null) void writeCache(cacheKey, next);
        return next;
      });
    },
    [cacheKey]
  );

  return { data, loading, syncing, error, updatedAt, refresh, setLocalData };
}
