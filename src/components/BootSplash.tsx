// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useId } from "react";
import { motion, useReducedMotion } from "motion/react";
import { BrandMascot, MASCOT_PATHS } from "@/components/BrandMascot";
import { EASE_ORGANIC } from "@/components/MotionPrimitives";

const SPLASH_DURATION_MS = 1380;
const REDUCED_SPLASH_MS = 180;

const TILE_OUTLINE_PATH =
  "M 25 3 H 83 A 22 22 0 0 1 105 25 V 83 A 22 22 0 0 1 83 105 H 25 A 22 22 0 0 1 3 83 V 25 A 22 22 0 0 1 25 3 Z";

const MASCOT_TRANSFORM = "translate(54.4 55.0) scale(1.20) translate(-51.8 -48.4)";

interface BootSplashProps {
  onMinDurationDone: () => void;
}

function StrokeTraceOverlay({ uid }: { uid: string }) {
  return (
    <motion.svg
      viewBox="0 0 108 108"
      className="pointer-events-none absolute inset-0 h-full w-full"
      fill="none"
      initial={{ opacity: 1 }}
      animate={{ opacity: 0 }}
      transition={{ delay: 0.86, duration: 0.28, ease: EASE_ORGANIC }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-ink`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#dbe8ff" />
          <stop offset="100%" stopColor="#9ec0f8" />
        </linearGradient>
      </defs>

      {/* Outer glossy tile trace (Threads-style continuous loop draw) */}
      <motion.path
        d={TILE_OUTLINE_PATH}
        stroke={`url(#${uid}-ink)`}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{
          pathLength: { duration: 0.72, ease: EASE_ORGANIC },
          opacity: { duration: 0.12 },
        }}
      />

      {/* Pocket Book Buddy silhouette + cover + golden ribbon trace */}
      <g transform={MASCOT_TRANSFORM}>
        <motion.path
          d={MASCOT_PATHS.spine}
          stroke="#ffffff"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{
            pathLength: { duration: 0.68, delay: 0.08, ease: EASE_ORGANIC },
            opacity: { duration: 0.08, delay: 0.08 },
          }}
        />
        <motion.path
          d={MASCOT_PATHS.cover}
          stroke="#dbe8ff"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{
            pathLength: { duration: 0.52, delay: 0.2, ease: EASE_ORGANIC },
            opacity: { duration: 0.08, delay: 0.2 },
          }}
        />
        <motion.path
          d={MASCOT_PATHS.bookmark}
          stroke="#ffe484"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{
            pathLength: { duration: 0.42, delay: 0.34, ease: EASE_ORGANIC },
            opacity: { duration: 0.08, delay: 0.34 },
          }}
        />
      </g>
    </motion.svg>
  );
}

function GlossySheenSweep() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-[2px] overflow-hidden rounded-[22px]"
    >
      <motion.div
        initial={{ x: "-135%", opacity: 0 }}
        animate={{ x: "145%", opacity: [0, 0.72, 0] }}
        transition={{ delay: 0.78, duration: 0.56, ease: EASE_ORGANIC }}
        className="h-full w-1/2 -skew-x-24 bg-gradient-to-r from-transparent via-white/65 to-transparent"
      />
    </div>
  );
}

function AnimatedSkeuomorphicTile({
  reduced,
}: {
  reduced: boolean;
}) {
  const uid = useId().replace(/:/g, "");

  if (reduced) {
    return (
      <div className="relative h-24 w-24">
        <BrandMascot
          variant="badge"
          className="h-24 w-24 drop-shadow-[0_12px_24px_rgba(12,24,52,0.45)]"
          label="BetterLMS"
        />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ scale: 0.88 }}
      animate={{ scale: [0.88, 1.035, 1] }}
      transition={{
        duration: 0.92,
        times: [0, 0.74, 1],
        ease: EASE_ORGANIC,
      }}
      className="relative h-24 w-24"
    >
      {/* Soft radial backlight halo blooming as the 3D tile materializes */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: [0, 0.65, 0.38], scale: [0.7, 1.15, 1.05] }}
        transition={{ delay: 0.45, duration: 0.75, ease: EASE_ORGANIC }}
        className="pointer-events-none absolute -inset-4 rounded-full bg-radial from-[#a6c2f5]/55 via-[#5c7fb8]/20 to-transparent blur-md"
      />

      {/* Skeuomorphic 3D tile materializing smoothly right after the stroke draw */}
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.52, duration: 0.42, ease: EASE_ORGANIC }}
        className="relative h-full w-full"
      >
        <BrandMascot
          variant="badge"
          className="h-24 w-24 drop-shadow-[0_14px_26px_rgba(10,21,48,0.5)]"
          label="BetterLMS"
        />
        <GlossySheenSweep />
      </motion.div>

      <StrokeTraceOverlay uid={uid} />
    </motion.div>
  );
}

export function BootSplash({ onMinDurationDone }: BootSplashProps) {
  const prefersReduced = Boolean(useReducedMotion());

  useEffect(() => {
    const ms = prefersReduced ? REDUCED_SPLASH_MS : SPLASH_DURATION_MS;
    const timer = window.setTimeout(onMinDurationDone, ms);
    return () => window.clearTimeout(timer);
  }, [onMinDurationDone, prefersReduced]);

  return (
    <motion.div
      key="boot-splash"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: prefersReduced ? 1 : 1.04 }}
      transition={{ duration: prefersReduced ? 0.14 : 0.3, ease: EASE_ORGANIC }}
      className="safe-top safe-bottom fixed inset-0 z-50 overflow-hidden select-none"
      style={{
        background:
          "radial-gradient(circle at 50% 34%, #6a86bc 0%, #415e9b 44%, #263f73 100%)",
      }}
    >
      {/* Top glossy highlight rim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/30"
      />

      <div className="flex h-full w-full flex-col items-center justify-between px-6 py-12">
        <div aria-hidden="true" className="h-6" />

        <div className="flex flex-col items-center gap-4">
          <AnimatedSkeuomorphicTile reduced={prefersReduced} />

          <motion.div
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              delay: prefersReduced ? 0 : 0.68,
              duration: 0.36,
              ease: EASE_ORGANIC,
            }}
            className="flex flex-col items-center gap-1"
          >
            <span className="fb-wordmark text-[1.75rem] leading-none">betterlms</span>
          </motion.div>
        </div>

        {/* Classic embossed bottom brand lockup (Threads-style footer signature) */}
        <motion.div
          initial={prefersReduced ? { opacity: 0.9 } : { opacity: 0, y: 6 }}
          animate={{ opacity: 0.9, y: 0 }}
          transition={{
            delay: prefersReduced ? 0 : 0.84,
            duration: 0.32,
            ease: EASE_ORGANIC,
          }}
          className="flex flex-col items-center gap-0.5 text-center"
        >
          <span className="text-[0.625rem] font-bold tracking-[0.14em] text-[#c7d7f4] uppercase">
            E-Learning Client
          </span>
          <span
            className="text-xs font-extrabold tracking-tight text-white/95"
            style={{ textShadow: "0 -1px 0 rgba(12, 24, 52, 0.55)" }}
          >
            Institut Teknologi Kalimantan
          </span>
        </motion.div>
      </div>
    </motion.div>
  );
}
