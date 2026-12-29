// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useRef, useState } from "react";
import { motion } from "motion/react";
import { Check, Minus, Plus } from "lucide-react";
import { SPRING_POP, SPRING_SNAPPY } from "@/components/MotionPrimitives";
import { cn } from "@/lib/utils";

const TOGGLE_DRAG_THRESHOLD_PX = 4;

interface ToggleDragParams {
  rawDelta: number;
  checked: boolean;
  travel: number;
}

function clampToggleDelta({ rawDelta, checked, travel }: ToggleDragParams): number {
  return checked
    ? Math.max(-travel, Math.min(0, rawDelta))
    : Math.max(0, Math.min(travel, rawDelta));
}

function resolveToggleNext({ rawDelta, checked, travel }: ToggleDragParams): boolean {
  return checked ? rawDelta > -travel / 2 : rawDelta >= travel / 2;
}

function getToggleKeyTarget(input: { key: string; checked: boolean }): boolean | null {
  if (input.key === " " || input.key === "Enter") return !input.checked;
  if (input.key === "ArrowRight") return true;
  if (input.key === "ArrowLeft") return false;
  return null;
}

/**
 * Classic iOS 4-6 Glossy Pill Toggle Switch with drag-to-flip and click support.
 */
export function SkeuoToggle({
  checked,
  onChange,
  ariaLabel,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
  disabled?: boolean;
}) {
  const trackRef = useRef<HTMLButtonElement | null>(null);
  const knobRef = useRef<HTMLSpanElement | null>(null);
  const dragRef = useRef<{ startX: number; travel: number; moved: boolean } | null>(null);
  const [dragDelta, setDragDelta] = useState<number | null>(null);

  const visualOn =
    dragDelta !== null && dragRef.current
      ? resolveToggleNext({
          rawDelta: dragDelta,
          checked,
          travel: dragRef.current.travel,
        })
      : checked;

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (disabled || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const trackWidth = trackRef.current?.clientWidth ?? 42;
    const knobWidth = knobRef.current?.offsetWidth ?? 18;
    dragRef.current = {
      startX: e.clientX,
      travel: Math.max(12, trackWidth - knobWidth - 4),
      moved: false,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const state = dragRef.current;
    if (!state) return;
    const rawDelta = e.clientX - state.startX;
    if (Math.abs(rawDelta) >= TOGGLE_DRAG_THRESHOLD_PX) state.moved = true;
    if (state.moved) {
      setDragDelta(clampToggleDelta({ rawDelta, checked, travel: state.travel }));
    }
  }

  function finishDrag(e: React.PointerEvent<HTMLButtonElement>, cancelled: boolean) {
    const state = dragRef.current;
    if (!state) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    const currentDelta = dragDelta;
    setDragDelta(null);
    if (cancelled) return;
    const next =
      state.moved && currentDelta !== null
        ? resolveToggleNext({ rawDelta: currentDelta, checked, travel: state.travel })
        : !checked;
    if (next !== checked) onChange(next);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    const target = getToggleKeyTarget({ key: e.key, checked });
    if (target === null) return;
    e.preventDefault();
    if (target !== checked) onChange(target);
  }

  return (
    <button
      ref={trackRef}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishDrag(e, false)}
      onPointerCancel={(e) => finishDrag(e, true)}
      onKeyDown={handleKeyDown}
      className={cn(
        "fb-toggle-track relative inline-flex h-6 w-11 shrink-0 touch-none items-center rounded-full p-0.5 select-none disabled:cursor-not-allowed disabled:opacity-45",
        visualOn && "fb-toggle-track-on"
      )}
    >
      <motion.span
        ref={knobRef}
        layout={dragDelta === null}
        animate={{ x: dragDelta ?? 0 }}
        transition={dragDelta !== null ? { duration: 0 } : SPRING_SNAPPY}
        className={cn(
          "fb-toggle-knob relative block h-[1.125rem] w-[1.125rem] rounded-full",
          checked ? "ml-auto" : "ml-0"
        )}
      />
    </button>
  );
}

export interface SegmentedOption<T extends string | number> {
  id: T;
  label: string;
  shortLabel?: string;
}

function SegmentLabel({ opt }: { opt: SegmentedOption<string | number> }) {
  if (!opt.shortLabel) return <>{opt.label}</>;
  return (
    <>
      <span className="sm:hidden">{opt.shortLabel}</span>
      <span className="hidden sm:inline">{opt.label}</span>
    </>
  );
}

function SkeuoSegmentRail<T extends string | number>({
  options,
  isSelected,
  onSelect,
  mode,
  ariaLabel,
  disabled = false,
  fullWidth = false,
  className,
  buttonClassName,
}: {
  options: ReadonlyArray<SegmentedOption<T>>;
  isSelected: (id: T) => boolean;
  onSelect: (id: T) => void;
  mode: "single" | "multi";
  ariaLabel?: string;
  disabled?: boolean;
  fullWidth?: boolean;
  className?: string;
  buttonClassName?: string;
}) {
  return (
    <div
      role={mode === "single" ? "radiogroup" : "group"}
      aria-label={ariaLabel}
      className={cn(
        "fb-seg-group",
        fullWidth && "flex w-full",
        disabled && "opacity-50",
        className
      )}
    >
      {options.map((opt) => {
        const active = isSelected(opt.id);
        return (
          <button
            key={String(opt.id)}
            type="button"
            disabled={disabled}
            role={mode === "single" ? "radio" : undefined}
            aria-checked={mode === "single" ? active : undefined}
            aria-pressed={mode === "multi" ? active : undefined}
            onClick={() => onSelect(opt.id)}
            className={cn(
              "fb-seg-group-btn truncate px-2.5 py-1.5 text-center disabled:cursor-not-allowed",
              fullWidth && "flex-1",
              active && "fb-seg-group-btn-active",
              buttonClassName
            )}
          >
            <SegmentLabel opt={opt} />
          </button>
        );
      })}
    </div>
  );
}

/**
 * Joined Beveled Segmented Control Rail (iOS 4 / iHomework style).
 */
export function SkeuoSegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  className,
  buttonClassName,
  fullWidth = false,
}: {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (next: T) => void;
  className?: string;
  buttonClassName?: string;
  fullWidth?: boolean;
}) {
  return (
    <SkeuoSegmentRail
      options={options}
      isSelected={(id) => value === id}
      onSelect={onChange}
      mode="single"
      fullWidth={fullWidth}
      className={className}
      buttonClassName={buttonClassName}
    />
  );
}

/**
 * Multi-Select Joined Beveled Rail (Snow Leopard iCal / iOS 4 style).
 */
export function SkeuoMultiSegmentControl<T extends string | number>({
  options,
  values,
  onToggle,
  ariaLabel,
  disabled = false,
  fullWidth = false,
  className,
}: {
  options: ReadonlyArray<SegmentedOption<T>>;
  values: ReadonlyArray<T>;
  onToggle: (id: T) => void;
  ariaLabel: string;
  disabled?: boolean;
  fullWidth?: boolean;
  className?: string;
}) {
  return (
    <SkeuoSegmentRail
      options={options}
      isSelected={(id) => values.includes(id)}
      onSelect={onToggle}
      mode="multi"
      ariaLabel={ariaLabel}
      disabled={disabled}
      fullWidth={fullWidth}
      className={className}
    />
  );
}

interface SliderSpec {
  min: number;
  max: number;
  step: number;
  defaultValue?: number;
}

function snapSliderValue(rawRatio: number, spec: SliderSpec): number {
  const clampedRatio = Math.max(0, Math.min(1, rawRatio));
  const rawVal = spec.min + clampedRatio * (spec.max - spec.min);
  if (
    spec.defaultValue !== undefined &&
    Math.abs(rawVal - spec.defaultValue) < spec.step * 0.45
  ) {
    return spec.defaultValue;
  }
  const snapped = Math.round((rawVal - spec.min) / spec.step) * spec.step + spec.min;
  return Math.max(spec.min, Math.min(spec.max, snapped));
}

function getSliderKeyNext(
  input: { key: string; value: number },
  spec: SliderSpec
): number | null {
  if (input.key === "ArrowLeft" || input.key === "ArrowDown") {
    return Math.max(spec.min, input.value - spec.step);
  }
  if (input.key === "ArrowRight" || input.key === "ArrowUp") {
    return Math.min(spec.max, input.value + spec.step);
  }
  if (input.key === "Home") return spec.min;
  if (input.key === "End") return spec.max;
  return null;
}

function computeRatio(value: number, spec: SliderSpec): number {
  const range = Math.max(1, spec.max - spec.min);
  return Math.max(0, Math.min(1, (value - spec.min) / range));
}

function SliderStepButton({
  disabled,
  label,
  onClick,
  icon,
}: {
  disabled: boolean;
  label: string;
  onClick: () => void;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={label}
      aria-label={label}
      className="fb-silver-btn inline-flex shrink-0 items-center justify-center rounded-full! p-1.5 disabled:opacity-35"
    >
      {icon}
    </button>
  );
}

function SliderGrooveVisual({
  ratio,
  defaultRatio,
  dragging,
}: {
  ratio: number;
  defaultRatio: number | null;
  dragging: boolean;
}) {
  return (
    <>
      <div className="fb-slider-track relative h-2.5 w-full overflow-hidden rounded-full">
        <div
          className="fb-slider-fill h-full rounded-full"
          style={{ width: `${ratio * 100}%` }}
        />
      </div>

      {defaultRatio !== null && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 h-3.5 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#8e9db6]/75"
          style={{ left: `${defaultRatio * 100}%` }}
        />
      )}

      <span
        aria-hidden="true"
        className={cn(
          "fb-slider-thumb pointer-events-none absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full",
          dragging && "fb-slider-thumb-active"
        )}
        style={{ left: `${ratio * 100}%` }}
      />
    </>
  );
}

/**
 * Classic iOS 6 Recessed Groove Slider with +/- step buttons and default tick mark.
 */
export function SkeuoSlider({
  value,
  min,
  max,
  step,
  defaultValue,
  ariaLabel,
  onChange,
  decrementLabel = "Kurangi",
  incrementLabel = "Tambah",
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  defaultValue?: number;
  ariaLabel: string;
  onChange: (next: number) => void;
  decrementLabel?: string;
  incrementLabel?: string;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const spec: SliderSpec = { min, max, step, defaultValue };
  const ratio = computeRatio(value, spec);
  const defaultRatio =
    defaultValue !== undefined ? computeRatio(defaultValue, spec) : null;

  function applyClientX(clientX: number) {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const next = snapSliderValue((clientX - rect.left) / rect.width, spec);
    if (next !== value) onChange(next);
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    applyClientX(e.clientX);
  }

  function handlePointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const next = getSliderKeyNext({ key: e.key, value }, spec);
    if (next === null) return;
    e.preventDefault();
    onChange(next);
  }

  return (
    <div className="flex w-full items-center gap-2">
      <SliderStepButton
        disabled={value <= min}
        label={decrementLabel}
        onClick={() => onChange(Math.max(min, value - step))}
        icon={<Minus className="h-3.5 w-3.5 text-[#1d3566]" />}
      />

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        onPointerDown={handlePointerDown}
        onPointerMove={(e) => dragging && applyClientX(e.clientX)}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
        className="relative flex h-7 flex-1 cursor-pointer touch-none items-center select-none"
      >
        <SliderGrooveVisual
          ratio={ratio}
          defaultRatio={defaultRatio}
          dragging={dragging}
        />
      </div>

      <SliderStepButton
        disabled={value >= max}
        label={incrementLabel}
        onClick={() => onChange(Math.min(max, value + step))}
        icon={<Plus className="h-3.5 w-3.5 text-[#1d3566]" />}
      />
    </div>
  );
}

/**
 * Classic iOS 6 Knurled 3-Bar Metallic Drag Grip Handle for reorderable rows.
 */
export function SkeuoDragGrip({
  ariaLabel,
  onPointerDown,
  onMoveUp,
  onMoveDown,
}: {
  ariaLabel: string;
  onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  function handleKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      onMoveUp();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      onMoveDown();
    }
  }

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      title="Seret untuk mengubah urutan (atau gunakan panah atas/bawah)"
      onPointerDown={onPointerDown}
      onKeyDown={handleKeyDown}
      className="fb-drag-grip inline-flex h-8 w-8 shrink-0 cursor-grab touch-none flex-col items-center justify-center gap-[3px] rounded active:cursor-grabbing"
    >
      <span className="fb-drag-grip-bar" />
      <span className="fb-drag-grip-bar" />
      <span className="fb-drag-grip-bar" />
    </button>
  );
}

/**
 * Classic iHomework-style embossed circular completion medal.
 */
export function SkeuoCheckMedal({
  done,
  interactive = false,
  title,
  onClick,
}: {
  done: boolean;
  interactive?: boolean;
  title: string;
  onClick?: () => void;
}) {
  const medal = (
    <motion.span
      key={String(done)}
      initial={false}
      animate={{ scale: done ? [0.82, 1.15, 1] : [0.92, 1] }}
      transition={SPRING_POP}
      className={cn(
        "inline-flex h-5 w-5 items-center justify-center rounded-full",
        done ? "fb-check-medal-done" : "fb-check-medal"
      )}
    >
      {done && (
        <Check
          className="h-3 w-3 stroke-[3] text-white drop-shadow-[0_-1px_0_rgba(12,48,18,0.5)]"
        />
      )}
    </motion.span>
  );

  if (!interactive || !onClick) {
    return (
      <span title={title} className="inline-flex items-center justify-center p-1">
        {medal}
      </span>
    );
  }

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.88 }}
      onClick={onClick}
      title={title}
      aria-label={title}
      aria-pressed={done}
      className="inline-flex h-7 w-7 items-center justify-center rounded-full transition-opacity hover:opacity-90"
    >
      {medal}
    </motion.button>
  );
}
