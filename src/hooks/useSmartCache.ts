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

/**
 * Stale-While-Revalidate hook backed by Tauri Store / localStorage.
 * Immediately hydrates from cache (<50ms), then refreshes in the background.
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

  const sync = useCallback(
    async (isInitial: boolean) => {
      if (!cacheKey) {
        setLoading(false);
        return;
      }

      let hasCached = false;
      if (isInitial) {
        const cached = await readCache<T>(cacheKey);
        if (cached) {
          setData(cached.data);
          setUpdatedAt(cached.updatedAt);
          setLoading(false);
          hasCached = true;
        }
      }

      setSyncing(true);
      setError(null);
      try {
        const fresh = await fetcherRef.current();
        const env = await writeCache(cacheKey, fresh);
        setData(fresh);
        setUpdatedAt(env.updatedAt);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setError(msg);
      } finally {
        setSyncing(false);
        if (!hasCached) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cacheKey, ...deps]
  );

  useEffect(() => {
    setLoading(true);
    void sync(true);
  }, [sync]);

  const refresh = useCallback(async () => {
    await sync(false);
  }, [sync]);

  const setLocalData = useCallback(
    (updater: (prev: T | null) => T | null) => {
      setData((prev) => {
        const next = updater(prev);
        if (cacheKey && next !== null) {
          void writeCache(cacheKey, next);
        }
        return next;
      });
    },
    [cacheKey]
  );

  return { data, loading, syncing, error, updatedAt, refresh, setLocalData };
}
