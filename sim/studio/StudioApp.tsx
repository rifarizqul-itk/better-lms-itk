// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useMemo, useState } from "react";
import { ShieldCheck } from "lucide-react";
import type { SimScenario } from "../simConfig";
import { DeviceFrame } from "./DeviceFrame";
import {
  ANDROID_PRESETS,
  ANDROID_TRIO_IDS,
  resolveSafeInsets,
  WINDOWS_PRESETS,
  type AndroidNavMode,
  type DevicePreset,
  type StudioViewMode,
  type ZoomMode,
} from "./presets";
import { ModeSwitcher, StudioControls } from "./StudioControls";

const PREFS_KEY = "blms-sim-studio:v2";

interface SavedStudioPrefs {
  viewMode: StudioViewMode;
  androidPresetId: string;
  windowsPresetId: string;
  navMode: AndroidNavMode;
  fontScale: number;
  scenario: SimScenario;
}

const DEFAULT_PREFS: SavedStudioPrefs = {
  viewMode: "both",
  androidPresetId: "redmi-note-13",
  windowsPresetId: "win-laptop",
  navMode: "gesture",
  fontScale: 1,
  scenario: "rich",
};

function loadPrefs(): SavedStudioPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<SavedStudioPrefs>) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(prefs: SavedStudioPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

function buildAppUrl(opts: {
  platform: "android" | "windows";
  scenario: SimScenario;
  latencyMs: number;
  safeTop: number;
  safeBottom: number;
  fontScale: number;
  instance: string;
}): string {
  const params = new URLSearchParams({
    platform: opts.platform,
    scenario: opts.scenario,
    latency: String(opts.latencyMs),
    safeTop: String(opts.safeTop),
    safeBottom: String(opts.safeBottom),
    fontScale: String(opts.fontScale),
    instance: opts.instance,
  });
  return `/sim/sim-app.html?${params.toString()}`;
}

function fitRowScales(
  frames: Array<{ w: number; h: number }>,
  viewport: { w: number; h: number }
): number[] {
  const availH = Math.max(340, viewport.h - 170);
  const availW = Math.max(340, viewport.w - 96);
  const gap = 32 * Math.max(0, frames.length - 1);
  const heightScales = frames.map((f) => Math.min(1, availH / f.h));
  const totalW = frames.reduce((sum, f, idx) => sum + f.w * heightScales[idx], 0);
  const widthFactor = totalW + gap > availW ? (availW - gap) / totalW : 1;
  return heightScales.map((s) => Math.max(0.3, Math.min(1, s * widthFactor)));
}

function computeStudioScales(opts: {
  zoomMode: ZoomMode;
  viewMode: StudioViewMode;
  viewport: { w: number; h: number };
  androidPreset: DevicePreset;
  windowsPreset: DevicePreset;
  trioPresets: DevicePreset[];
  androidRotated: boolean;
}): { win: number; and: number; trio: number[] } {
  if (opts.zoomMode !== "auto") {
    const fixed = Number(opts.zoomMode);
    return { win: fixed, and: fixed, trio: [fixed, fixed, fixed] };
  }
  const aW = (opts.androidRotated ? opts.androidPreset.height : opts.androidPreset.width) + 16;
  const aH = (opts.androidRotated ? opts.androidPreset.width : opts.androidPreset.height) + 16;

  if (opts.viewMode === "android") {
    const [and] = fitRowScales([{ w: aW, h: aH }], opts.viewport);
    return { win: 1, and, trio: [1, 1, 1] };
  }
  if (opts.viewMode === "windows") {
    const [win] = fitRowScales([{ w: opts.windowsPreset.width + 2, h: opts.windowsPreset.height + 34 }], opts.viewport);
    return { win, and: 1, trio: [1, 1, 1] };
  }
  if (opts.viewMode === "android-trio") {
    const trio = fitRowScales(
      opts.trioPresets.map((p) => ({ w: p.width + 16, h: p.height + 16 })),
      opts.viewport
    );
    return { win: 1, and: 1, trio };
  }
  const [win, and] = fitRowScales(
    [
      { w: opts.windowsPreset.width + 2, h: opts.windowsPreset.height + 34 },
      { w: aW, h: aH },
    ],
    opts.viewport
  );
  return { win, and, trio: [1, 1, 1] };
}

function findAndroidPreset(id: string): DevicePreset {
  return ANDROID_PRESETS.find((p) => p.id === id) ?? ANDROID_PRESETS[0];
}

function StudioStage(props: {
  prefs: SavedStudioPrefs;
  windowsPreset: DevicePreset;
  androidPreset: DevicePreset;
  trioPresets: DevicePreset[];
  scales: { win: number; and: number; trio: number[] };
  winUrl: string;
  andUrl: string;
  trioUrls: string[];
  latencyMs: number;
  reloadSeq: number;
  androidRotated: boolean;
  keyboardOpen: boolean;
  onToggleRotate: () => void;
  onToggleKeyboard: () => void;
}) {
  const { viewMode, navMode, fontScale, scenario } = props.prefs;
  const isFluidWin = viewMode === "windows" && Boolean(props.windowsPreset.fluid);
  const showWin = viewMode === "both" || viewMode === "windows";
  const showSingleAnd = viewMode === "both" || viewMode === "android";

  return (
    <main className="studio-grid-bg flex flex-1 items-start justify-center overflow-auto p-5">
      <div className={isFluidWin ? "h-full w-full" : "flex flex-wrap items-start justify-center gap-7"}>
        {showWin && (
          <DeviceFrame
            title="Windows Desktop"
            preset={props.windowsPreset}
            iframeSrc={props.winUrl}
            iframeKey={`win-${props.winUrl}`}
            scale={props.scales.win}
          />
        )}
        {showSingleAnd && (
          <DeviceFrame
            title={props.androidPreset.shortLabel}
            preset={props.androidPreset}
            iframeSrc={props.andUrl}
            iframeKey={`and-${props.andUrl}`}
            scale={props.scales.and}
            navMode={navMode}
            fontScale={fontScale}
            rotated={props.androidRotated}
            keyboardOpen={props.keyboardOpen}
            onToggleRotate={props.onToggleRotate}
            onToggleKeyboard={props.onToggleKeyboard}
          />
        )}
        {viewMode === "android-trio" &&
          props.trioPresets.map((preset, idx) => (
            <DeviceFrame
              key={preset.id}
              title={preset.shortLabel}
              preset={preset}
              iframeSrc={props.trioUrls[idx]}
              iframeKey={`trio-${preset.id}-${scenario}-${props.latencyMs}-${props.reloadSeq}`}
              scale={props.scales.trio[idx]}
              navMode={navMode}
              fontScale={fontScale}
              keyboardOpen={props.keyboardOpen}
              onToggleKeyboard={props.onToggleKeyboard}
            />
          ))}
      </div>
    </main>
  );
}

function useStudioFrameUrls(opts: {
  prefs: SavedStudioPrefs;
  androidPreset: DevicePreset;
  trioPresets: DevicePreset[];
  latencyMs: number;
  reloadSeq: number;
}) {
  const { prefs, androidPreset, trioPresets, latencyMs, reloadSeq } = opts;

  const winUrl = useMemo(
    () =>
      buildAppUrl({
        platform: "windows",
        scenario: prefs.scenario,
        latencyMs,
        safeTop: 0,
        safeBottom: 0,
        fontScale: 1,
        instance: `win-${prefs.scenario}-${reloadSeq}`,
      }),
    [prefs.scenario, latencyMs, reloadSeq]
  );

  const andUrl = useMemo(() => {
    const { safeTop, safeBottom } = resolveSafeInsets(androidPreset, prefs.navMode);
    return buildAppUrl({
      platform: "android",
      scenario: prefs.scenario,
      latencyMs,
      safeTop,
      safeBottom,
      fontScale: prefs.fontScale,
      instance: `and-${prefs.scenario}-${reloadSeq}`,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs.scenario, latencyMs, reloadSeq]);

  const trioUrls = useMemo(
    () =>
      trioPresets.map((preset) => {
        const { safeTop, safeBottom } = resolveSafeInsets(preset, prefs.navMode);
        return buildAppUrl({
          platform: "android",
          scenario: prefs.scenario,
          latencyMs,
          safeTop,
          safeBottom,
          fontScale: prefs.fontScale,
          instance: `trio-${preset.id}-${prefs.scenario}-${reloadSeq}`,
        });
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trioPresets, prefs.scenario, latencyMs, reloadSeq]
  );

  return { winUrl, andUrl, trioUrls };
}

export function StudioApp() {
  const [prefs, setPrefs] = useState<SavedStudioPrefs>(loadPrefs);
  const [androidRotated, setAndroidRotated] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [latencyMs, setLatencyMs] = useState(0);
  const [zoomMode, setZoomMode] = useState<ZoomMode>("auto");
  const [reloadSeq, setReloadSeq] = useState(1);
  const [viewport, setViewport] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));

  const updatePrefs = (patch: Partial<SavedStudioPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefs(next);
      return next;
    });
  };

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const androidPreset = findAndroidPreset(prefs.androidPresetId);
  const windowsPreset = WINDOWS_PRESETS.find((p) => p.id === prefs.windowsPresetId) ?? WINDOWS_PRESETS[0];
  const trioPresets = useMemo(() => ANDROID_TRIO_IDS.map(findAndroidPreset), []);

  const scales = useMemo(
    () =>
      computeStudioScales({
        zoomMode,
        viewMode: prefs.viewMode,
        viewport,
        androidPreset,
        windowsPreset,
        trioPresets,
        androidRotated,
      }),
    [zoomMode, prefs.viewMode, viewport, androidPreset, windowsPreset, trioPresets, androidRotated]
  );

  const { winUrl, andUrl, trioUrls } = useStudioFrameUrls({
    prefs,
    androidPreset,
    trioPresets,
    latencyMs,
    reloadSeq,
  });

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0f172a]">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/95 px-4 py-2.5 shadow-md">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#3b5998] text-xs font-black text-white shadow">
              BL
            </span>
            <div>
              <h1 className="text-sm font-bold leading-tight text-white">
                BetterLMS - UI Simulator
              </h1>
              <p className="flex items-center gap-1 text-[11px] text-emerald-400">
                <ShieldCheck className="h-3 w-3" />
                Isolated Sandbox · {ANDROID_PRESETS.length} Model Android · Zero Reload Resize
              </p>
            </div>
          </div>
          <ModeSwitcher
            viewMode={prefs.viewMode}
            onChange={(viewMode) => updatePrefs({ viewMode })}
          />
        </div>

        <StudioControls
          viewMode={prefs.viewMode}
          windowsPresetId={prefs.windowsPresetId}
          androidPresetId={prefs.androidPresetId}
          navMode={prefs.navMode}
          fontScale={prefs.fontScale}
          scenario={prefs.scenario}
          latencyMs={latencyMs}
          zoomMode={zoomMode}
          onWindowsPreset={(windowsPresetId) => updatePrefs({ windowsPresetId })}
          onAndroidPreset={(androidPresetId) => updatePrefs({ androidPresetId })}
          onNavMode={(navMode) => updatePrefs({ navMode })}
          onFontScale={(fontScale) => updatePrefs({ fontScale })}
          onScenario={(scenario) => updatePrefs({ scenario })}
          onLatency={setLatencyMs}
          onZoom={setZoomMode}
          onReset={() => setReloadSeq((n) => n + 1)}
        />
      </header>

      <StudioStage
        prefs={prefs}
        windowsPreset={windowsPreset}
        androidPreset={androidPreset}
        trioPresets={trioPresets}
        scales={scales}
        winUrl={winUrl}
        andUrl={andUrl}
        trioUrls={trioUrls}
        latencyMs={latencyMs}
        reloadSeq={reloadSeq}
        androidRotated={androidRotated}
        keyboardOpen={keyboardOpen}
        onToggleRotate={() => setAndroidRotated((r) => !r)}
        onToggleKeyboard={() => setKeyboardOpen((k) => !k)}
      />
    </div>
  );
}
