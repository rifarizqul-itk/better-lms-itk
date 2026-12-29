// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useRef } from "react";
import { exit, onBackButtonPress } from "@tauri-apps/api/app";
import { isTauriEnv } from "@/lib/moodle";
import { getRuntimePlatform } from "@/lib/notifications";

interface BackStackEntry {
  id: number;
  onBack: () => void;
}

const EXIT_CONFIRM_WINDOW_MS = 2000;

let nextBackId = 1;
let popStateAttached = false;
let ignoredPopCount = 0;
let nativeBackActive = false;
let lastRootBackAt = 0;
let rootExitPrompt: (() => void) | null = null;
const backStack: BackStackEntry[] = [];

function invokeTopBackHandler(): boolean {
  const top = backStack[backStack.length - 1];
  if (!top) return false;
  lastRootBackAt = 0;
  top.onBack();
  return true;
}

function handleRootBackPress(): void {
  const now = Date.now();
  if (lastRootBackAt > 0 && now - lastRootBackAt < EXIT_CONFIRM_WINDOW_MS) {
    lastRootBackAt = 0;
    void exit(0).catch(() => undefined);
    return;
  }
  lastRootBackAt = now;
  rootExitPrompt?.();
}

export function dispatchBackNavigation(): boolean {
  if (invokeTopBackHandler()) return true;
  handleRootBackPress();
  return false;
}

function handleWindowPopState(): void {
  if (ignoredPopCount > 0) {
    ignoredPopCount -= 1;
    return;
  }
  if (nativeBackActive) return;
  const top = backStack[backStack.length - 1];
  if (!top) return;
  top.onBack();
}

function ensurePopStateListener(): void {
  if (popStateAttached || typeof window === "undefined") return;
  window.addEventListener("popstate", handleWindowPopState);
  popStateAttached = true;
}

function getCurrentHistoryBackId(): number | null {
  const state = window.history.state as { blmsBackId?: unknown } | null;
  return typeof state?.blmsBackId === "number" ? state.blmsBackId : null;
}

function pushBrowserHistoryState(id: number): void {
  if (nativeBackActive || typeof window === "undefined") return;
  ensurePopStateListener();
  window.history.pushState({ blmsBackId: id }, "");
}

function popBrowserHistoryStateIfTop(id: number): void {
  if (nativeBackActive || typeof window === "undefined") return;
  if (getCurrentHistoryBackId() !== id) return;
  ignoredPopCount += 1;
  window.history.back();
}

export function registerBackHandler(onBack: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;

  const id = nextBackId++;
  backStack.push({ id, onBack });
  pushBrowserHistoryState(id);

  return () => {
    const idx = backStack.findIndex((entry) => entry.id === id);
    if (idx === -1) return;
    backStack.splice(idx, 1);
    popBrowserHistoryStateIfTop(id);
  };
}

export function useBackHandler(opts: {
  enabled: boolean;
  onBack: () => void;
}): void {
  const { enabled, onBack } = opts;
  const handlerRef = useRef(onBack);
  handlerRef.current = onBack;

  useEffect(() => {
    if (!enabled) return;
    return registerBackHandler(() => handlerRef.current());
  }, [enabled]);
}

export function useAndroidBackNavigation(opts: {
  onExitPrompt: () => void;
}): void {
  const promptRef = useRef(opts.onExitPrompt);
  promptRef.current = opts.onExitPrompt;

  useEffect(() => {
    rootExitPrompt = () => promptRef.current();
    if (!isTauriEnv()) {
      return () => {
        rootExitPrompt = null;
      };
    }

    let disposed = false;
    let unlisten: (() => Promise<void>) | null = null;

    void getRuntimePlatform().then(async (platform) => {
      if (disposed || platform !== "android") return;
      try {
        const listener = await onBackButtonPress(() => {
          dispatchBackNavigation();
        });
        if (disposed) {
          await listener.unregister();
          return;
        }
        nativeBackActive = true;
        unlisten = () => listener.unregister();
      } catch {
        // Fallback to browser history popstate if native listener is unavailable.
      }
    });

    return () => {
      disposed = true;
      nativeBackActive = false;
      rootExitPrompt = null;
      lastRootBackAt = 0;
      if (unlisten) {
        void unlisten().catch(() => undefined);
      }
    };
  }, []);
}
