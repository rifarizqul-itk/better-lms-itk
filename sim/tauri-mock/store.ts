// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { createDemoSession } from "../mockData/stateStore";
import { getSimConfig } from "../simConfig";

export interface Store {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<boolean>;
  keys(): Promise<string[]>;
  save(): Promise<void>;
}

const memoryBuckets = new Map<string, Map<string, unknown>>();

function buildInitialBucket(): Map<string, unknown> {
  const { scenario } = getSimConfig();
  const bucket = new Map<string, unknown>();

  if (scenario !== "login") {
    const session = createDemoSession();
    bucket.set("session", session);
    bucket.set("savedAccounts", [session]);
  }

  if (scenario === "rich" || scenario === "stress") {
    bucket.set("quickLinks", [
      {
        id: "ql-1",
        title: "Portal Akademik SIAKAD ITK",
        subtitle: "siakad.itk.ac.id",
        type: "url",
        url: "https://sim.siakad.itk.ac.id",
      },
      {
        id: "ql-2",
        title: "Pemrograman Web Lanjut",
        subtitle: "IF2401-A",
        type: "course",
        courseId: 101,
      },
    ]);
  }

  return bucket;
}

function getBucket(storeKey: string): Map<string, unknown> {
  let bucket = memoryBuckets.get(storeKey);
  if (!bucket) {
    bucket = buildInitialBucket();
    memoryBuckets.set(storeKey, bucket);
  }
  return bucket;
}

export async function load(
  path: string,
  _options?: { autoSave?: boolean | number }
): Promise<Store> {
  const { instanceId, scenario } = getSimConfig();
  const bucketKey = `${instanceId}:${scenario}:${path}`;

  return {
    async get<T>(key: string): Promise<T | undefined> {
      return getBucket(bucketKey).get(key) as T | undefined;
    },
    async set(key: string, value: unknown): Promise<void> {
      getBucket(bucketKey).set(key, value);
    },
    async delete(key: string): Promise<boolean> {
      return getBucket(bucketKey).delete(key);
    },
    async keys(): Promise<string[]> {
      return Array.from(getBucket(bucketKey).keys());
    },
    async save(): Promise<void> {
      // Isolated in-memory store per simulator frame; never pollutes real storage
    },
  };
}
