// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

export type SimPlatform = "android" | "windows";
export type SimScenario = "rich" | "login" | "empty" | "stress";

export interface SimRuntimeConfig {
  platform: SimPlatform;
  scenario: SimScenario;
  latencyMs: number;
  instanceId: string;
  safeTop: number;
  safeBottom: number;
  fontScale: number;
}

export interface SimEnvPatch {
  safeTop: number;
  safeBottom: number;
  fontScale: number;
}

export interface SimNativeEvent {
  id: number;
  kind: "browser" | "file" | "notification" | "dialog";
  title: string;
  detail: string;
}

type EventListener = (ev: SimNativeEvent) => void;

const listeners = new Set<EventListener>();
let nextEventId = 1;

function parseNumberParam(raw: string | null, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function parseFontScale(raw: string | null): number {
  const n = parseNumberParam(raw, 1);
  return n >= 0.8 && n <= 1.6 ? n : 1;
}

function parsePlatform(raw: string | null): SimPlatform {
  return raw === "android" ? "android" : "windows";
}

const VALID_SCENARIOS = new Set<string>(["rich", "login", "empty", "stress"]);

function parseScenario(raw: string | null): SimScenario {
  return raw && VALID_SCENARIOS.has(raw) ? (raw as SimScenario) : "rich";
}

export function getSimConfig(): SimRuntimeConfig {
  if (typeof window === "undefined") {
    return {
      platform: "windows",
      scenario: "rich",
      latencyMs: 0,
      instanceId: "default",
      safeTop: 0,
      safeBottom: 0,
      fontScale: 1,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const platform = parsePlatform(params.get("platform"));
  const defaultSafeTop = platform === "android" ? 30 : 0;
  const defaultSafeBottom = platform === "android" ? 20 : 0;

  return {
    platform,
    scenario: parseScenario(params.get("scenario")),
    latencyMs: parseNumberParam(params.get("latency"), 0),
    instanceId: params.get("instance") || `${platform}-${parseScenario(params.get("scenario"))}`,
    safeTop: parseNumberParam(params.get("safeTop"), defaultSafeTop),
    safeBottom: parseNumberParam(params.get("safeBottom"), defaultSafeBottom),
    fontScale: parseFontScale(params.get("fontScale")),
  };
}

export async function waitSimLatency(): Promise<void> {
  const { latencyMs } = getSimConfig();
  if (latencyMs <= 0) return;
  await new Promise((resolve) => setTimeout(resolve, latencyMs));
}

export function emitSimNativeEvent(
  event: Omit<SimNativeEvent, "id">
): void {
  const full: SimNativeEvent = { id: nextEventId++, ...event };
  listeners.forEach((fn) => fn(full));
}

export function subscribeSimNativeEvents(listener: EventListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
