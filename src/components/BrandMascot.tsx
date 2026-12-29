// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useId } from "react";
import { cn } from "@/lib/utils";

interface BrandMascotProps {
  /**
   * - "badge": Pocket Book Buddy framed inside the Classic 2010-2011 Navy rounded tile (ideal on light surfaces).
   * - "character": Floating Pocket Book Buddy character only (ideal on Classic Navy bars, Login, and BootSplash).
   */
  variant?: "badge" | "character";
  className?: string;
  label?: string;
}

function BadgeBackdropDefs({ uid }: { uid: string }) {
  return (
    <>
      <linearGradient id={`${uid}-bgMain`} x1="0.5" y1="0" x2="0.5" y2="1">
        <stop offset="0%" stopColor="#6b84b8" />
        <stop offset="46%" stopColor="#4766a3" />
        <stop offset="100%" stopColor="#223866" />
      </linearGradient>
      <radialGradient id={`${uid}-bgGlow`} cx="0.5" cy="0.18" r="0.68">
        <stop offset="0%" stopColor="#9cb4e2" stopOpacity="0.34" />
        <stop offset="55%" stopColor="#4c69a4" stopOpacity="0.06" />
        <stop offset="100%" stopColor="#142347" stopOpacity="0.28" />
      </radialGradient>
      <linearGradient id={`${uid}-bgSheen`} x1="0.5" y1="0" x2="0.5" y2="0.45">
        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.2" />
        <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
      </linearGradient>
      <clipPath id={`${uid}-tileClip`}>
        <rect x="2" y="2" width="104" height="104" rx="23" />
      </clipPath>
    </>
  );
}

function MascotBodyDefs({ uid }: { uid: string }) {
  return (
    <>
      <filter id={`${uid}-drop`} x="-22%" y="-22%" width="144%" height="148%">
        <feDropShadow
          dx="0"
          dy="2.8"
          stdDeviation="2.4"
          floodColor="#0f1d3a"
          floodOpacity="0.35"
        />
      </filter>
      <linearGradient id={`${uid}-backCover`} x1="0.2" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="55%" stopColor="#e5edf9" />
        <stop offset="100%" stopColor="#c3d2ea" />
      </linearGradient>
      <linearGradient id={`${uid}-pages`} x1="0.15" y1="0.1" x2="0.85" y2="0.9">
        <stop offset="0%" stopColor="#7c98ca" />
        <stop offset="50%" stopColor="#9cb4de" />
        <stop offset="100%" stopColor="#b8cae9" />
      </linearGradient>
      <linearGradient id={`${uid}-spine`} x1="0" y1="0.15" x2="1" y2="0.85">
        <stop offset="0%" stopColor="#eaf0fa" />
        <stop offset="42%" stopColor="#d2def1" />
        <stop offset="100%" stopColor="#b6c7e4" />
      </linearGradient>
      <linearGradient id={`${uid}-cover`} x1="0.12" y1="0.06" x2="0.82" y2="0.98">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="72%" stopColor="#f7fafe" />
        <stop offset="100%" stopColor="#dce6f6" />
      </linearGradient>
      <linearGradient id={`${uid}-spineGlow`} x1="0.5" y1="0" x2="0.5" y2="1">
        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
        <stop offset="35%" stopColor="#ffffff" stopOpacity="0.35" />
        <stop offset="100%" stopColor="#c2d1e8" stopOpacity="0.15" />
      </linearGradient>
      <linearGradient id={`${uid}-bookmark`} x1="0.2" y1="0" x2="0.85" y2="1">
        <stop offset="0%" stopColor="#ffefae" />
        <stop offset="52%" stopColor="#f8ce5e" />
        <stop offset="100%" stopColor="#e2a732" />
      </linearGradient>
      <linearGradient id={`${uid}-eye`} x1="0.5" y1="0" x2="0.5" y2="1">
        <stop offset="0%" stopColor="#1b305c" />
        <stop offset="100%" stopColor="#0c1833" />
      </linearGradient>
    </>
  );
}

export const MASCOT_PATHS = {
  backCover:
    "M 27.0 36.2 C 27.0 31.8, 30.2 29.2, 35.4 27.8 L 57.6 22.0 C 62.2 20.8, 65.4 23.2, 65.8 27.2 L 66.2 33.0 L 32.0 42.5 Z",
  pages:
    "M 32.2 35.6 C 31.8 33.4, 33.6 31.8, 37.2 30.9 L 58.6 25.3 C 60.8 24.7, 62.6 25.2, 64.2 26.4 L 71.2 31.2 L 41.2 39.8 C 36.6 40.6, 32.6 38.4, 32.2 35.6 Z",
  bookmark:
    "M 39.0 34.5 C 38.6 29.8, 37.1 26.0, 34.7 23.0 C 34.1 22.2, 34.8 21.2, 35.8 21.5 L 41.0 23.2 C 41.4 23.3, 41.9 23.1, 42.1 22.7 L 43.4 19.8 C 43.8 18.8, 45.1 18.7, 45.7 19.6 C 48.0 22.8, 49.2 26.8, 49.0 31.9 Z",
  spine:
    "M 27.0 36.2 C 27.0 33.2, 28.8 30.8, 32.0 29.6 C 30.8 31.6, 31.2 34.8, 34.0 36.4 C 36.6 37.9, 39.8 38.0, 43.2 37.1 L 68.4 30.2 C 73.2 28.9, 76.6 31.6, 76.6 36.6 L 76.6 61.6 C 76.6 66.2, 73.7 69.5, 69.0 70.8 L 45.8 77.2 C 41.4 78.4, 37.8 77.4, 34.6 74.8 L 30.0 71.2 C 27.8 69.4, 27.0 67.0, 27.0 63.4 Z",
  cover:
    "M 37.8 44.6 C 37.8 40.4, 40.2 37.9, 44.4 36.8 L 68.6 30.2 C 73.2 28.9, 76.6 31.6, 76.6 36.6 L 76.6 61.6 C 76.6 66.2, 73.7 69.5, 69.0 70.8 L 45.6 77.2 C 40.8 78.5, 37.8 75.7, 37.8 70.8 Z",
} as const;

function PocketBookShapes({ uid }: { uid: string }) {
  return (
    <>
      {/* Back cover jacket */}
      <path d={MASCOT_PATHS.backCover} fill={`url(#${uid}-backCover)`} />

      {/* Open top page block */}
      <path d={MASCOT_PATHS.pages} fill={`url(#${uid}-pages)`} />
      <path
        d="M 59.8 25.8 C 61.4 25.4, 62.8 25.8, 64.2 26.7 L 69.6 30.5 L 62.0 32.6 Z"
        fill="#7e99ca"
        opacity="0.45"
      />

      {/* Slender curved soft-yellow bookmark ribbon */}
      <path
        d="M 38.4 34.4 L 48.8 31.6 L 49.4 33.0 L 38.8 35.8 Z"
        fill="#5e79ad"
        opacity="0.32"
      />
      <path d={MASCOT_PATHS.bookmark} fill={`url(#${uid}-bookmark)`} />
      <path
        d="M 44.5 20.6 C 46.4 23.5, 47.4 27.1, 47.3 31.3 L 45.0 31.9 C 45.2 28.1, 44.5 25.0, 43.2 22.6 Z"
        fill="#fff8d6"
        opacity="0.48"
      />

      {/* Unified curved spine & front cover */}
      <path d={MASCOT_PATHS.spine} fill={`url(#${uid}-spine)`} />
      <path
        d="M 27.0 36.2 C 27.0 32.2, 29.6 29.8, 34.4 28.4 L 35.4 30.8 C 32.2 31.9, 31.4 34.4, 33.8 36.3 C 36.2 38.1, 39.2 38.4, 42.4 37.5 L 41.2 42.2 C 37.8 42.4, 34.4 41.5, 31.2 39.4 C 28.6 37.8, 27.0 37.4, 27.0 36.2 Z"
        fill={`url(#${uid}-spineGlow)`}
      />
      <path d={MASCOT_PATHS.cover} fill={`url(#${uid}-cover)`} />
      <path
        d="M 35.6 40.8 C 37.4 42.2, 38.4 44.4, 38.4 47.4 L 38.4 71.2 C 38.4 74.2, 39.4 76.2, 41.4 77.2 C 38.2 76.8, 36.2 75.2, 35.6 72.0 L 35.6 40.8 Z"
        fill="#eef3fc"
        opacity="0.55"
      />

      {/* Expressive midnight-navy eyes */}
      <g transform="translate(51.4, 56.6) rotate(-6)">
        <ellipse cx="0" cy="0" rx="4.4" ry="6.7" fill={`url(#${uid}-eye)`} />
      </g>
      <g transform="translate(67.8, 52.1) rotate(-6)">
        <ellipse cx="0" cy="0" rx="3.9" ry="6.2" fill={`url(#${uid}-eye)`} />
      </g>
    </>
  );
}

/**
 * Original BetterLMS brand mascot ("Pocket Book Buddy").
 * Pure vector SVG with unique instance gradient IDs via React useId().
 */
export function BrandMascot({
  variant = "badge",
  className = "h-12 w-12",
  label,
}: BrandMascotProps) {
  const uid = useId().replace(/:/g, "");
  const isBadge = variant === "badge";
  const viewBox = isBadge ? "0 0 108 108" : "22 15 60 68";
  const mascotTransform = isBadge
    ? "translate(54.4 55.0) scale(1.20) translate(-51.8 -48.4)"
    : undefined;

  return (
    <svg
      viewBox={viewBox}
      className={cn("inline-block shrink-0", className)}
      fill="none"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        {isBadge && <BadgeBackdropDefs uid={uid} />}
        <MascotBodyDefs uid={uid} />
      </defs>

      {isBadge && (
        <g clipPath={`url(#${uid}-tileClip)`}>
          <rect x="2" y="2" width="104" height="104" fill={`url(#${uid}-bgMain)`} />
          <rect x="2" y="2" width="104" height="104" fill={`url(#${uid}-bgGlow)`} />
          <ellipse cx="54" cy="12" rx="66" ry="28" fill={`url(#${uid}-bgSheen)`} />
        </g>
      )}

      {isBadge && (
        <rect
          x="2.75"
          y="2.75"
          width="102.5"
          height="102.5"
          rx="22.25"
          stroke="#1d315c"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
      )}

      <g filter={`url(#${uid}-drop)`} transform={mascotTransform}>
        <PocketBookShapes uid={uid} />
      </g>
    </svg>
  );
}
