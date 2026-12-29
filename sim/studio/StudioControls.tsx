// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { Columns2, LayoutGrid, Monitor, RefreshCw, Smartphone } from "lucide-react";
import type { SimScenario } from "../simConfig";
import {
  ANDROID_PRESETS,
  FONT_SCALE_OPTIONS,
  LATENCY_OPTIONS,
  NAV_MODE_OPTIONS,
  SCENARIO_OPTIONS,
  WINDOWS_PRESETS,
  type AndroidNavMode,
  type DevicePreset,
  type StudioViewMode,
  type ZoomMode,
} from "./presets";

function groupAndroidPresets(): Array<{ group: string; items: DevicePreset[] }> {
  const map = new Map<string, DevicePreset[]>();
  for (const preset of ANDROID_PRESETS) {
    const list = map.get(preset.group) ?? [];
    list.push(preset);
    map.set(preset.group, list);
  }
  return Array.from(map.entries()).map(([group, items]) => ({ group, items }));
}

const ANDROID_GROUPS = groupAndroidPresets();

export function ModeSwitcher({
  viewMode,
  onChange,
}: {
  viewMode: StudioViewMode;
  onChange: (mode: StudioViewMode) => void;
}) {
  const buttons: Array<{ id: StudioViewMode; label: string; icon: React.ReactNode }> = [
    { id: "both", label: "Win + And", icon: <Columns2 className="h-3.5 w-3.5" /> },
    { id: "android-trio", label: "Android Trio", icon: <LayoutGrid className="h-3.5 w-3.5" /> },
    { id: "windows", label: "Windows", icon: <Monitor className="h-3.5 w-3.5" /> },
    { id: "android", label: "Android", icon: <Smartphone className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="flex items-center gap-1 rounded-lg bg-slate-950 p-1">
      {buttons.map((b) => (
        <button
          key={b.id}
          type="button"
          onClick={() => onChange(b.id)}
          className={`studio-btn inline-flex items-center gap-1.5 border-0 ${
            viewMode === b.id ? "studio-btn-active" : "bg-transparent"
          }`}
        >
          {b.icon}
          {b.label}
        </button>
      ))}
    </div>
  );
}

export interface StudioControlsProps {
  viewMode: StudioViewMode;
  windowsPresetId: string;
  androidPresetId: string;
  navMode: AndroidNavMode;
  fontScale: number;
  scenario: SimScenario;
  latencyMs: number;
  zoomMode: ZoomMode;
  onWindowsPreset: (id: string) => void;
  onAndroidPreset: (id: string) => void;
  onNavMode: (mode: AndroidNavMode) => void;
  onFontScale: (scale: number) => void;
  onScenario: (s: SimScenario) => void;
  onLatency: (ms: number) => void;
  onZoom: (z: ZoomMode) => void;
  onReset: () => void;
}

function AndroidDeviceSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <select
      aria-label="Model Android"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="studio-select max-w-[260px]"
    >
      {ANDROID_GROUPS.map((g) => (
        <optgroup key={g.group} label={g.group}>
          {g.items.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

export function StudioControls(props: StudioControlsProps) {
  const showWin = props.viewMode === "both" || props.viewMode === "windows";
  const showSingleAndroid = props.viewMode === "both" || props.viewMode === "android";
  const showAndroidEnv = props.viewMode !== "windows";
  const activeHint = SCENARIO_OPTIONS.find((s) => s.id === props.scenario)?.hint;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {showWin && (
        <select
          aria-label="Preset Windows"
          value={props.windowsPresetId}
          onChange={(e) => props.onWindowsPreset(e.target.value)}
          className="studio-select"
        >
          {WINDOWS_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              Win: {p.label}
            </option>
          ))}
        </select>
      )}
      {showSingleAndroid && (
        <AndroidDeviceSelect value={props.androidPresetId} onChange={props.onAndroidPreset} />
      )}
      {showAndroidEnv && (
        <>
          <select
            aria-label="Navigasi Android"
            value={props.navMode}
            onChange={(e) => props.onNavMode(e.target.value as AndroidNavMode)}
            className="studio-select"
            title="Bandingkan Gesture Navigation (~20dp) vs 3-Button Bar (48dp)"
          >
            {NAV_MODE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Skala Font OS"
            value={props.fontScale}
            onChange={(e) => props.onFontScale(Number(e.target.value))}
            className="studio-select"
            title="Simulasikan pengaturan Ukuran Font Sistem Android"
          >
            {FONT_SCALE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </>
      )}
      <select
        aria-label="Skenario Data"
        value={props.scenario}
        onChange={(e) => props.onScenario(e.target.value as SimScenario)}
        className="studio-select"
        title={activeHint}
      >
        {SCENARIO_OPTIONS.map((s) => (
          <option key={s.id} value={s.id}>
            Skenario: {s.label}
          </option>
        ))}
      </select>
      <select
        aria-label="Simulasi Latensi"
        value={props.latencyMs}
        onChange={(e) => props.onLatency(Number(e.target.value))}
        className="studio-select"
      >
        {LATENCY_OPTIONS.map((opt) => (
          <option key={opt.ms} value={opt.ms}>
            {opt.label}
          </option>
        ))}
      </select>
      <select
        aria-label="Skala Tampilan"
        value={props.zoomMode}
        onChange={(e) => props.onZoom(e.target.value as ZoomMode)}
        className="studio-select"
      >
        <option value="auto">Zoom: Auto Fit</option>
        <option value="1">Zoom: 100%</option>
        <option value="0.85">Zoom: 85%</option>
        <option value="0.75">Zoom: 75%</option>
      </select>
      <button
        type="button"
        onClick={props.onReset}
        className="studio-btn inline-flex items-center gap-1"
        title="Reset ulang state simulasi & muat ulang frame"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Reset
      </button>
    </div>
  );
}
