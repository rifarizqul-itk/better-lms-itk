// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useRef, useState } from "react";
import { ArrowDown, RefreshCw } from "lucide-react";
import { cn, formatSyncTime } from "@/lib/utils";

const PULL_THRESHOLD = 54;
const MAX_PULL_PX = 84;
const REFRESH_HOLD_PX = 50;
const MIN_REFRESH_MS = 450;
const DRAG_ACTIVATE_PX = 8;

const INTERACTIVE_SELECTOR =
  "input, textarea, select, option, button, a, label, [contenteditable='true']";

function applyRubberBand(rawDy: number): number {
  if (rawDy <= 0) return 0;
  return Math.round(MAX_PULL_PX * (1 - Math.exp(-rawDy / 150)));
}

function isBlockedTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest(INTERACTIVE_SELECTOR));
}

interface PullGestureState {
  active: boolean;
  locked: boolean;
  startX: number;
  startY: number;
  pullPx: number;
}

function createIdleGesture(): PullGestureState {
  return { active: false, locked: false, startX: 0, startY: 0, pullPx: 0 };
}

function isScrollableAncestor(node: HTMLElement): boolean {
  if (node.scrollHeight <= node.clientHeight + 1) return false;
  const overflowY = window.getComputedStyle(node).overflowY;
  return overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay";
}

function isInsideNestedScrollOrIgnored(
  target: EventTarget | null,
  root: HTMLElement
): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest("[data-ptr-ignore='true']")) return true;

  let current: HTMLElement | null = target instanceof HTMLElement ? target : target.parentElement;
  while (current && current !== root) {
    if (isScrollableAncestor(current) && current.scrollTop > 0) return true;
    current = current.parentElement;
  }
  return false;
}

function canStartPull(opts: {
  refreshing: boolean;
  root: HTMLElement;
  target: EventTarget | null;
}): boolean {
  if (opts.refreshing || opts.root.scrollTop > 0) return false;
  if (isBlockedTarget(opts.target)) return false;
  return !isInsideNestedScrollOrIgnored(opts.target, opts.root);
}

function isDownwardVerticalDrag(opts: {
  dx: number;
  dy: number;
  scrollTop: number;
}): boolean {
  if (opts.dy <= 0 || opts.scrollTop > 0) return false;
  return opts.dy >= opts.dx * 1.3;
}

function usePullGesture(opts: {
  containerRef: React.RefObject<HTMLElement | null>;
  refreshing: boolean;
  onTriggerRefresh: () => void;
}) {
  const { containerRef, refreshing, onTriggerRefresh } = opts;
  const [pullPx, setPullPx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const gestureRef = useRef<PullGestureState>(createIdleGesture());
  const refreshingRef = useRef(refreshing);
  const triggerRef = useRef(onTriggerRefresh);

  refreshingRef.current = refreshing;
  triggerRef.current = onTriggerRefresh;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const begin = (x: number, y: number, target: EventTarget | null) => {
      if (!canStartPull({ refreshing: refreshingRef.current, root: el, target })) {
        return;
      }
      gestureRef.current = { active: true, locked: false, startX: x, startY: y, pullPx: 0 };
    };

    const move = (x: number, y: number, prevent: () => void) => {
      const g = gestureRef.current;
      if (!g.active || refreshingRef.current) return;
      const dy = y - g.startY;
      const dx = Math.abs(x - g.startX);

      if (!g.locked) {
        if (dy < DRAG_ACTIVATE_PX && dx < DRAG_ACTIVATE_PX) return;
        if (!isDownwardVerticalDrag({ dx, dy, scrollTop: el.scrollTop })) {
          g.active = false;
          return;
        }
        g.locked = true;
        setDragging(true);
      }

      prevent();
      const nextPull = applyRubberBand(dy);
      g.pullPx = nextPull;
      setPullPx(nextPull);
    };

    const finish = () => {
      const g = gestureRef.current;
      if (!g.active) return;
      const shouldRefresh = g.locked && g.pullPx >= PULL_THRESHOLD;
      gestureRef.current = createIdleGesture();
      setDragging(false);
      setPullPx(0);
      if (shouldRefresh) triggerRef.current();
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      begin(e.touches[0].clientX, e.touches[0].clientY, e.target);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      move(e.touches[0].clientX, e.touches[0].clientY, () => e.preventDefault());
    };
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || window.innerWidth >= 768) return;
      begin(e.clientX, e.clientY, e.target);
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!gestureRef.current.active) return;
      move(e.clientX, e.clientY, () => e.preventDefault());
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", finish, { passive: true });
    el.addEventListener("touchcancel", finish, { passive: true });
    el.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", finish);

    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", finish);
      el.removeEventListener("touchcancel", finish);
      el.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", finish);
    };
  }, [containerRef]);

  return { pullPx, dragging };
}

function PullBadgeIcon({ refreshing, ready }: { refreshing: boolean; ready: boolean }) {
  if (refreshing) {
    return <RefreshCw className="h-4 w-4 animate-spin text-[#3b5998]" />;
  }
  return (
    <ArrowDown
      className={cn(
        "h-4 w-4 text-[#1a305e] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
        ready && "rotate-180 text-[#3b5998]"
      )}
    />
  );
}

function PullIndicatorWell({
  heightPx,
  dragging,
  ready,
  refreshing,
  lastSyncedAt,
}: {
  heightPx: number;
  dragging: boolean;
  ready: boolean;
  refreshing: boolean;
  lastSyncedAt: number | null;
}) {
  const active = ready || refreshing;
  const opacity = refreshing ? 1 : Math.min(1, heightPx / 38);
  const scale = refreshing ? 1 : Math.min(1, 0.78 + (heightPx / PULL_THRESHOLD) * 0.22);

  return (
    <div
      aria-live="polite"
      aria-label={refreshing ? "Menyegarkan" : "Tarik untuk menyegarkan"}
      style={{ height: `${heightPx}px` }}
      className={cn(
        "fb-ptr-well overflow-hidden md:hidden",
        !dragging && "transition-[height] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]"
      )}
    >
      {heightPx > 2 && (
        <div
          style={{ opacity }}
          className="flex h-full items-center justify-center gap-2 px-4 select-none"
        >
          <span
            style={{ transform: `scale(${scale})` }}
            className={cn(
              "fb-ptr-badge inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-[box-shadow,border-color] duration-150",
              active && "border-[#3b5998]! ring-2 ring-[#3b5998]/25"
            )}
          >
            <PullBadgeIcon refreshing={refreshing} ready={ready} />
          </span>
          <span
            className={cn(
              "text-[0.6875rem] font-bold tabular-nums transition-colors duration-150",
              active ? "text-[#1a305e]" : "text-[#475569]"
            )}
          >
            {formatSyncTime(lastSyncedAt)}
          </span>
        </div>
      )}
    </div>
  );
}

interface PullToRefreshMainProps {
  className?: string;
  isSyncing: boolean;
  lastSyncedAt: number | null;
  onRefresh: () => Promise<void>;
  children: React.ReactNode;
}

export function PullToRefreshMain({
  className,
  isSyncing,
  lastSyncedAt,
  onRefresh,
  children,
}: PullToRefreshMainProps) {
  const mainRef = useRef<HTMLElement | null>(null);
  const [holdRefreshing, setHoldRefreshing] = useState(false);

  const handleTrigger = () => {
    if (holdRefreshing || isSyncing) return;
    setHoldRefreshing(true);
    const minWait = new Promise((r) => window.setTimeout(r, MIN_REFRESH_MS));
    void Promise.all([onRefresh().catch(() => undefined), minWait]).finally(() => {
      setHoldRefreshing(false);
    });
  };

  const { pullPx, dragging } = usePullGesture({
    containerRef: mainRef,
    refreshing: holdRefreshing,
    onTriggerRefresh: handleTrigger,
  });

  const visualHeight = holdRefreshing ? REFRESH_HOLD_PX : pullPx;
  const ready = pullPx >= PULL_THRESHOLD;

  return (
    <main ref={mainRef} className={className}>
      <PullIndicatorWell
        heightPx={visualHeight}
        dragging={dragging}
        ready={ready}
        refreshing={holdRefreshing}
        lastSyncedAt={lastSyncedAt}
      />
      {children}
    </main>
  );
}
