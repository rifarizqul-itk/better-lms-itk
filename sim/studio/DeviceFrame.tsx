// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useRef } from "react";
import { ExternalLink, Keyboard, RotateCw, Shield } from "lucide-react";
import type { SimEnvPatch } from "../simConfig";
import {
  ANDROID_KEYBOARD_HEIGHT,
  AndroidNavOverlay,
  AndroidSoftKeyboard,
  AndroidStatusOverlay,
  WindowsTitleBar,
} from "./DeviceChrome";
import {
  resolveSafeInsets,
  type AndroidNavMode,
  type DevicePreset,
} from "./presets";

interface DeviceFrameProps {
  title: string;
  preset: DevicePreset;
  iframeSrc: string;
  iframeKey: string;
  scale: number;
  navMode?: AndroidNavMode;
  fontScale?: number;
  rotated?: boolean;
  keyboardOpen?: boolean;
  onToggleRotate?: () => void;
  onToggleKeyboard?: () => void;
}

function pushEnvToIframe(iframe: HTMLIFrameElement | null, patch: SimEnvPatch): void {
  iframe?.contentWindow?.postMessage(
    { type: "SIM_ENV_UPDATE", payload: patch },
    window.location.origin
  );
}

function FrameToolbar(props: {
  title: string;
  preset: DevicePreset;
  width: number;
  height: number;
  scale: number;
  iframeSrc: string;
  rotated: boolean;
  keyboardOpen: boolean;
  onToggleRotate?: () => void;
  onToggleKeyboard?: () => void;
}) {
  const isAndroid = props.preset.platform === "android";
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-300">
      <div className="flex flex-wrap items-center gap-1.5 font-semibold">
        <span className="text-slate-100">{props.title}</span>
        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-sky-300">
          {props.width}×{props.height}
        </span>
        {isAndroid && (
          <span
            className="rounded bg-slate-800/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-400"
            title={`Resolusi fisik: ${props.preset.physical} · DPR ${props.preset.dpr}x`}
          >
            {props.preset.dpr}x · {props.preset.physical}
          </span>
        )}
        <span className="text-[11px] text-slate-400">({Math.round(props.scale * 100)}%)</span>
      </div>
      <div className="flex items-center gap-1">
        {isAndroid && props.onToggleKeyboard && (
          <button
            type="button"
            onClick={props.onToggleKeyboard}
            className={`studio-btn inline-flex items-center gap-1 py-0.5 text-[11px] ${
              props.keyboardOpen ? "studio-btn-active" : ""
            }`}
            title="Simulasikan Keyboard Virtual Android (interactive-widget=resizes-content)"
          >
            <Keyboard className="h-3 w-3" />
            KB
          </button>
        )}
        {isAndroid && props.onToggleRotate && (
          <button
            type="button"
            onClick={props.onToggleRotate}
            className="studio-btn inline-flex items-center gap-1 py-0.5 text-[11px]"
            title="Putar Orientasi Portrait / Landscape"
          >
            <RotateCw className="h-3 w-3" />
            {props.rotated ? "Land" : "Port"}
          </button>
        )}
        <a
          href={props.iframeSrc}
          target="_blank"
          rel="noopener noreferrer"
          className="studio-btn inline-flex items-center gap-1 py-0.5 text-[11px] no-underline"
          title="Buka instance ini di tab browser tersendiri"
        >
          <ExternalLink className="h-3 w-3" />
          Tab
        </a>
      </div>
    </div>
  );
}

function BezelScreenContent(props: {
  isAndroid: boolean;
  preset: DevicePreset;
  width: number;
  iframeHeight: number;
  navMode: AndroidNavMode;
  safeTop: number;
  safeBottom: number;
  showKeyboard: boolean;
  title: string;
  iframeSrc: string;
  iframeKey: string;
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  onIframeLoad: () => void;
  onCloseKeyboard: () => void;
}) {
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-[#e5eaf1]">
      {props.isAndroid && (
        <AndroidStatusOverlay safeTop={props.safeTop} cutout={props.preset.cutout} />
      )}
      <iframe
        ref={props.iframeRef}
        key={props.iframeKey}
        src={props.iframeSrc}
        onLoad={props.onIframeLoad}
        title={props.title}
        style={{ width: `${props.width}px`, height: `${props.iframeHeight}px` }}
        className="block border-0 bg-[#e5eaf1]"
      />
      {props.showKeyboard && <AndroidSoftKeyboard onClose={props.onCloseKeyboard} />}
      {props.isAndroid && !props.showKeyboard && (
        <AndroidNavOverlay navMode={props.navMode} safeBottom={props.safeBottom} />
      )}
    </div>
  );
}

function ScaledBezel(props: {
  preset: DevicePreset;
  width: number;
  height: number;
  scale: number;
  navMode: AndroidNavMode;
  safeTop: number;
  safeBottom: number;
  keyboardOpen: boolean;
  title: string;
  iframeSrc: string;
  iframeKey: string;
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  onIframeLoad: () => void;
  onCloseKeyboard?: () => void;
}) {
  const isAndroid = props.preset.platform === "android";
  const titleBarHeight = isAndroid ? 0 : 32;
  const bezelPad = isAndroid ? 16 : 2;
  const outerW = props.width + bezelPad;
  const outerH = props.height + titleBarHeight + bezelPad;
  const showKeyboard =
    isAndroid && props.keyboardOpen && props.height > ANDROID_KEYBOARD_HEIGHT + 160;
  const iframeHeight = showKeyboard ? props.height - ANDROID_KEYBOARD_HEIGHT : props.height;

  const bezelClass = isAndroid
    ? "relative flex flex-col overflow-hidden rounded-[34px] border-[8px] border-slate-800 bg-black shadow-[0_24px_60px_rgba(0,0,0,0.6)] ring-1 ring-slate-600/80 transition-[width,height] duration-200"
    : "relative flex flex-col overflow-hidden rounded-xl border border-slate-600 bg-slate-900 shadow-[0_24px_60px_rgba(0,0,0,0.55)] transition-[width,height] duration-200";

  return (
    <div
      style={{
        width: `${Math.round(outerW * props.scale)}px`,
        height: `${Math.round(outerH * props.scale)}px`,
      }}
      className="relative shrink-0"
    >
      <div
        style={{
          width: `${outerW}px`,
          height: `${outerH}px`,
          transform: `scale(${props.scale})`,
          transformOrigin: "top left",
        }}
        className={bezelClass}
      >
        {!isAndroid && <WindowsTitleBar title="BetterLMS - Windows Desktop (Simulasi)" />}
        <BezelScreenContent
          isAndroid={isAndroid}
          preset={props.preset}
          width={props.width}
          iframeHeight={iframeHeight}
          navMode={props.navMode}
          safeTop={props.safeTop}
          safeBottom={props.safeBottom}
          showKeyboard={showKeyboard}
          title={props.title}
          iframeSrc={props.iframeSrc}
          iframeKey={props.iframeKey}
          iframeRef={props.iframeRef}
          onIframeLoad={props.onIframeLoad}
          onCloseKeyboard={props.onCloseKeyboard ?? (() => undefined)}
        />
      </div>
    </div>
  );
}

export function DeviceFrame({
  title,
  preset,
  iframeSrc,
  iframeKey,
  scale,
  navMode = "gesture",
  fontScale = 1,
  rotated = false,
  keyboardOpen = false,
  onToggleRotate,
  onToggleKeyboard,
}: DeviceFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const { safeTop, safeBottom } = resolveSafeInsets(preset, navMode);
  const effectiveBottom = keyboardOpen ? 0 : safeBottom;

  useEffect(() => {
    pushEnvToIframe(iframeRef.current, { safeTop, safeBottom: effectiveBottom, fontScale });
  }, [safeTop, effectiveBottom, fontScale]);

  const handleLoad = () => {
    pushEnvToIframe(iframeRef.current, { safeTop, safeBottom: effectiveBottom, fontScale });
  };

  if (preset.fluid) {
    return (
      <div className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
        <WindowsTitleBar title={`${title} - Fluid Viewport`} />
        <iframe
          ref={iframeRef}
          key={iframeKey}
          src={iframeSrc}
          onLoad={handleLoad}
          title={title}
          className="h-full w-full flex-1 border-0 bg-[#e5eaf1]"
        />
      </div>
    );
  }

  const isAndroid = preset.platform === "android";
  const width = rotated ? preset.height : preset.width;
  const height = rotated ? preset.width : preset.height;
  const bezelPad = isAndroid ? 16 : 2;
  const scaledW = Math.round((width + bezelPad) * scale);

  return (
    <div style={{ width: `${scaledW}px` }} className="flex shrink-0 flex-col items-center gap-2">
      <FrameToolbar
        title={title}
        preset={preset}
        width={width}
        height={height}
        scale={scale}
        iframeSrc={iframeSrc}
        rotated={rotated}
        keyboardOpen={keyboardOpen}
        onToggleRotate={onToggleRotate}
        onToggleKeyboard={onToggleKeyboard}
      />
      <ScaledBezel
        preset={preset}
        width={width}
        height={height}
        scale={scale}
        navMode={navMode}
        safeTop={safeTop}
        safeBottom={effectiveBottom}
        keyboardOpen={keyboardOpen}
        title={title}
        iframeSrc={iframeSrc}
        iframeKey={iframeKey}
        iframeRef={iframeRef}
        onIframeLoad={handleLoad}
        onCloseKeyboard={onToggleKeyboard}
      />
      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
        <Shield className="h-3 w-3 text-emerald-400" />
        <span>
          {isAndroid
            ? `Safe-Area ${safeTop}/${effectiveBottom}dp · Font ${Math.round(fontScale * 100)}%`
            : "Terisolasi · Desktop WebView2 Layout"}
        </span>
      </div>
    </div>
  );
}
