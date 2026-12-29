// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useCallback, useEffect, useRef, useState } from "react";
import { readCache, writeCache, type CacheEnvelope } from "@/lib/storage";

const inFlightCacheFetches = new Map<string, Promise<CacheEnvelope<unknown>>>();

function fetchAndCacheOnce<T>(spec: {
  cacheKey: string;
  fetcher: () => Promise<T>;
}): Promise<CacheEnvelope<T>> {
  const existing = inFlightCacheFetches.get(spec.cacheKey);
  if (existing) return existing as Promise<CacheEnvelope<T>>;

  const pending = spec
    .fetcher()
    .then((fresh) => writeCache(spec.cacheKey, fresh))
    .finally(() => {
      inFlightCacheFetches.delete(spec.cacheKey);
    });
  inFlightCacheFetches.set(spec.cacheKey, pending);
  return pending;
}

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
    const env = await fetchAndCacheOnce({ cacheKey, fetcher });
    if (cb.isStale()) return;
    cb.setData(env.data);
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
