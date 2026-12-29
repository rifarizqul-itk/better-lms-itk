// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect } from "react";
import { AnimatePresence, motion, type Transition } from "motion/react";
import { ChevronRight } from "lucide-react";
import { useBackHandler } from "@/lib/backNavigation";
import { cn } from "@/lib/utils";

/**
 * Unified Motion Tokens - BetterLMS
 * Personality: Fluid & Expressive (200-300ms) over Classic 2010-2011 Light Skeuomorphic UI.
 * Performance: GPU-composited transform & opacity only; zero layout shift.
 */
export const EASE_ORGANIC: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const SPRING_FLUID: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 30,
  mass: 0.85,
};

export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 460,
  damping: 32,
  mass: 0.75,
};

export const SPRING_POP: Transition = {
  type: "spring",
  stiffness: 520,
  damping: 22,
  mass: 0.7,
};

export const TRANSITION_FAST: Transition = {
  duration: 0.18,
  ease: EASE_ORGANIC,
};

export const TRANSITION_SMOOTH: Transition = {
  duration: 0.24,
  ease: EASE_ORGANIC,
};

/**
 * Page / View transition wrapper.
 * Supports subtle vertical glide for peer tabs and horizontal slide for drill-down (e.g. Course detail).
 */
export function ViewTransition({
  viewKey,
  direction = "vertical",
  className,
  children,
}: {
  viewKey: string;
  direction?: "vertical" | "forward" | "back";
  className?: string;
  children: React.ReactNode;
}) {
  const initialOffset =
    direction === "forward"
      ? { x: 14, y: 0 }
      : direction === "back"
        ? { x: -14, y: 0 }
        : { x: 0, y: 8 };

  const exitOffset =
    direction === "forward"
      ? { x: -10, y: 0 }
      : direction === "back"
        ? { x: 10, y: 0 }
        : { x: 0, y: -5 };

  return (
    <motion.div
      key={viewKey}
      initial={{ opacity: 0, ...initialOffset }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      exit={{ opacity: 0, ...exitOffset }}
      transition={{ duration: 0.22, ease: EASE_ORGANIC }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Reusable Modal backdrop + dialog spring shell.
 * Preserves each modal's exact backdrop & panel styling while providing unified
 * organic spring entrance/exit and Escape key dismissal.
 */
export function ModalShell({
  backdropClassName,
  panelClassName,
  onClose,
  children,
}: {
  backdropClassName: string;
  panelClassName: string;
  onClose?: () => void;
  children: React.ReactNode;
}) {
  useBackHandler({
    enabled: Boolean(onClose),
    onBack: () => onClose?.(),
  });

  useEffect(() => {
    if (!onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: EASE_ORGANIC }}
      onMouseDown={(e) => {
        if (onClose && e.target === e.currentTarget) onClose();
      }}
      className={backdropClassName}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 10 }}
        transition={SPRING_FLUID}
        className={panelClassName}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

/**
 * Smooth collapsible container for accordions, expandable panels, and inline forms.
 */
export function SmoothCollapse({
  isOpen,
  className,
  children,
}: {
  isOpen: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.24, ease: EASE_ORGANIC }}
          className={cn("overflow-hidden", className)}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * GPU-composited progress bar using scaleX (zero layout thrash / reflow).
 */
export function AnimatedProgressBar({
  value,
  trackClassName,
  fillClassName,
}: {
  value: number;
  trackClassName?: string;
  fillClassName?: string;
}) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div
      className={cn(
        "fb-progress-track overflow-hidden rounded-full",
        trackClassName
      )}
    >
      <motion.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: clamped / 100 }}
        transition={{ duration: 0.45, ease: EASE_ORGANIC }}
        style={{ transformOrigin: "left center" }}
        className={cn(
          "fb-progress-fill h-full w-full rounded-full",
          fillClassName
        )}
      />
    </div>
  );
}

/**
 * Glossy badge with subtle spring pop on mount and count changes.
 */
export function PopBadge({
  count,
  className,
}: {
  count: number;
  className?: string;
}) {
  return (
    <AnimatePresence>
      {count > 0 && (
        <motion.span
          key={count}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.5, opacity: 0 }}
          transition={SPRING_POP}
          className={cn("fb-red-badge", className)}
        >
          {count}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

/**
 * Rotating chevron indicator for accordions & collapsible sections.
 */
export function InteractiveChevron({
  isOpen,
  className,
}: {
  isOpen: boolean;
  className?: string;
}) {
  return (
    <motion.span
      animate={{ rotate: isOpen ? 90 : 0 }}
      transition={SPRING_SNAPPY}
      className={cn("inline-flex shrink-0 items-center justify-center", className)}
    >
      <ChevronRight className="h-4 w-4" />
    </motion.span>
  );
}

/**
 * Lightweight staggered entrance wrapper for widget grids and short lists.
 */
export function StaggerItem({
  index,
  className,
  children,
}: {
  index: number;
  className?: string;
  children: React.ReactNode;
}) {
  const delay = Math.min(index, 8) * 0.032;
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay, ease: EASE_ORGANIC }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
