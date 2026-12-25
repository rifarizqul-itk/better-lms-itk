import { useEffect, useRef } from "react";

interface BackStackEntry {
  id: number;
  onBack: () => void;
}

let nextBackId = 1;
let listenerAttached = false;
let ignoredPopCount = 0;
const backStack: BackStackEntry[] = [];

function handleWindowPopState(): void {
  if (ignoredPopCount > 0) {
    ignoredPopCount -= 1;
    return;
  }
  const top = backStack.pop();
  top?.onBack();
}

function ensurePopStateListener(): void {
  if (listenerAttached || typeof window === "undefined") return;
  window.addEventListener("popstate", handleWindowPopState);
  listenerAttached = true;
}

function getCurrentHistoryBackId(): number | null {
  const state = window.history.state as { blmsBackId?: unknown } | null;
  return typeof state?.blmsBackId === "number" ? state.blmsBackId : null;
}

export function registerBackHandler(onBack: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  ensurePopStateListener();

  const id = nextBackId++;
  backStack.push({ id, onBack });
  window.history.pushState({ blmsBackId: id }, "");

  return () => {
    const idx = backStack.findIndex((entry) => entry.id === id);
    if (idx === -1) return;
    backStack.splice(idx, 1);
    if (getCurrentHistoryBackId() === id) {
      ignoredPopCount += 1;
      window.history.back();
    }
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
