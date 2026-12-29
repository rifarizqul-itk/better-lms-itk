// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import type { AndroidNavMode, CutoutStyle } from "./presets";

export const ANDROID_KEYBOARD_HEIGHT = 270;

function CutoutIndicator({ cutout }: { cutout: CutoutStyle }) {
  if (cutout === "punch") {
    return <span className="h-3.5 w-3.5 rounded-full bg-black/80 ring-1 ring-white/20" />;
  }
  if (cutout === "drop") {
    return (
      <span className="h-4 w-7 -translate-y-1 rounded-b-full bg-black/85 ring-1 ring-white/15" />
    );
  }
  return <span className="w-4" />;
}

export function AndroidStatusOverlay({
  safeTop,
  cutout,
}: {
  safeTop: number;
  cutout: CutoutStyle;
}) {
  if (safeTop <= 0) return null;
  return (
    <div
      style={{ height: `${safeTop}px` }}
      className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 text-[11px] font-semibold text-white/95"
    >
      <span>09:41</span>
      <CutoutIndicator cutout={cutout} />
      <span className="flex items-center gap-1.5 text-[10px]">
        <span>5G</span>
        <span>96%</span>
      </span>
    </div>
  );
}

export function AndroidNavOverlay({
  navMode,
  safeBottom,
}: {
  navMode: AndroidNavMode;
  safeBottom: number;
}) {
  if (navMode === "none" || safeBottom <= 0) return null;

  if (navMode === "three-button") {
    return (
      <div
        style={{ height: `${safeBottom}px` }}
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-around bg-black/85 text-sm font-medium text-white/90"
      >
        <span>◁</span>
        <span>○</span>
        <span>▢</span>
      </div>
    );
  }

  return (
    <div
      style={{ height: `${safeBottom}px` }}
      className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-center"
    >
      <div className="h-1 w-28 rounded-full bg-white/80 shadow-sm" />
    </div>
  );
}

const KEY_ROWS = [
  ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
  ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
  ["⇧", "z", "x", "c", "v", "b", "n", "m", "⌫"],
];

export function AndroidSoftKeyboard({ onClose }: { onClose: () => void }) {
  return (
    <div
      style={{ height: `${ANDROID_KEYBOARD_HEIGHT}px` }}
      className="flex shrink-0 flex-col justify-between border-t border-slate-700 bg-[#1f242c] px-2 pt-2 pb-4 text-xs text-slate-100 select-none"
    >
      <div className="flex items-center justify-between px-1 text-[10px] text-slate-400">
        <span>Simulasi Keyboard Android (interactive-widget=resizes-content)</span>
        <button
          type="button"
          onClick={onClose}
          className="rounded bg-slate-700 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-slate-600"
        >
          Tutup ⌄
        </button>
      </div>

      <div className="flex flex-col gap-1.5">
        {KEY_ROWS.map((row, idx) => (
          <div key={idx} className="flex justify-center gap-1">
            {row.map((key) => (
              <div
                key={key}
                className="flex h-9 min-w-[26px] flex-1 items-center justify-center rounded bg-[#333b47] font-medium shadow-xs"
              >
                {key}
              </div>
            ))}
          </div>
        ))}
        <div className="flex items-center justify-center gap-1.5 pt-0.5">
          <div className="flex h-9 w-12 items-center justify-center rounded bg-[#2a313c] text-[11px]">
            ?123
          </div>
          <div className="flex h-9 flex-1 items-center justify-center rounded bg-[#333b47] text-[11px] text-slate-300">
            Indonesia · Spasi
          </div>
          <div className="flex h-9 w-14 items-center justify-center rounded bg-[#3b5998] font-bold text-white">
            ↵
          </div>
        </div>
      </div>
    </div>
  );
}

export function WindowsTitleBar({ title }: { title: string }) {
  return (
    <div className="flex h-8 shrink-0 items-center justify-between border-b border-[#cbd5e1] bg-[#f1f5f9] px-3 text-[11px] font-semibold text-[#334155] select-none">
      <div className="flex items-center gap-2">
        <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#3b5998]" />
        <span>{title}</span>
      </div>
      <div className="flex items-center gap-3 text-[#64748b]">
        <span>_</span>
        <span>▢</span>
        <span>✕</span>
      </div>
    </div>
  );
}
