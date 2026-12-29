// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { AssignmentTrackerPanel } from "@/components/AssignmentTrackerPanel";
import { EASE_ORGANIC, SmoothCollapse } from "@/components/MotionPrimitives";
import { SkeuoSegmentedControl } from "@/components/SkeuoControls";
import { exportTextToDownloads } from "@/lib/filePreview";
import { buildCalendarIcs } from "@/lib/icsExport";
import {
  buildDeepLinkFromCalendarEvent,
  type CourseDeepLinkTarget,
} from "@/lib/moodleDeepLink";
import {
  createPersonalCalendarEvent,
  deletePersonalCalendarEvent,
  getCalendarMonthView,
} from "@/lib/moodleSocial";
import type {
  CalendarDayCell,
  CalendarMonthView,
  Course,
  MonthlyCalendarEvent,
  Session,
} from "@/lib/types";
import { formatEventTypeLabel } from "@/lib/moodleLabels";
import { cn } from "@/lib/utils";
import { MoodleHtml } from "./MoodleHtml";

interface CalendarViewProps {
  session: Session;
  courses: Course[];
  onOpenDeepLink: (target: CourseDeepLinkTarget) => void;
  onOpenWeb: (url: string) => void;
  onToast: (msg: string) => void;
}

type CalendarViewMode = "calendar" | "tasks";

const CALENDAR_MODE_OPTIONS = [
  { id: "calendar", label: "Kalender" },
  { id: "tasks", label: "Tugas" },
] as const;

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const DAYNO_LABELS: Record<number, string> = {
  0: "Min",
  1: "Sen",
  2: "Sel",
  3: "Rab",
  4: "Kam",
  5: "Jum",
  6: "Sab",
};

const DEFAULT_WEEKDAY_LABELS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function resolveWeekdayLabels(daynames?: CalendarMonthView["daynames"]): string[] {
  if (!daynames || daynames.length !== 7) return DEFAULT_WEEKDAY_LABELS;
  return daynames.map((d) => DAYNO_LABELS[d.dayno] ?? d.shortname);
}

function formatEventTime(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function AddEventForm({
  defaultDateStr,
  saving,
  onSubmit,
  onCancel,
}: {
  defaultDateStr: string;
  saving: boolean;
  onSubmit: (data: { name: string; description: string; dateStr: string; timeStr: string }) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [dateStr, setDateStr] = useState(defaultDateStr);
  const [timeStr, setTimeStr] = useState("09:00");

  useEffect(() => {
    setDateStr(defaultDateStr);
  }, [defaultDateStr]);

  return (
    <div className="space-y-2.5 border-b border-[#cfd7e6] bg-[#edf2fa] p-3.5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-[#1a305e]">Agenda Baru</p>
        <button
          type="button"
          onClick={onCancel}
          className="rounded p-0.5 text-[#475569] hover:bg-white/60"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Judul agenda atau pengingat..."
          className="rounded border border-[#b4bcc8] bg-white px-2.5 py-1.5 text-xs text-[#1c1e21] outline-none sm:col-span-2"
        />
        <div className="flex gap-1.5">
          <input
            type="date"
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
            className="w-full rounded border border-[#b4bcc8] bg-white px-2 py-1.5 text-xs text-[#1c1e21] outline-none"
          />
          <input
            type="time"
            value={timeStr}
            onChange={(e) => setTimeStr(e.target.value)}
            className="w-24 rounded border border-[#b4bcc8] bg-white px-2 py-1.5 text-xs text-[#1c1e21] outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Catatan tambahan (opsional)..."
          className="min-w-[200px] flex-1 rounded border border-[#b4bcc8] bg-white px-2.5 py-1.5 text-xs text-[#1c1e21] outline-none"
        />
        <button
          type="button"
          disabled={saving || !name.trim() || !dateStr}
          onClick={() => onSubmit({ name: name.trim(), description: description.trim(), dateStr, timeStr })}
          className="fb-blue-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          Simpan
        </button>
      </div>
    </div>
  );
}

function DayEventActionButtons({
  canOpen,
  canDelete,
  isDeleting,
  onOpen,
  onDelete,
}: {
  canOpen: boolean;
  canDelete: boolean;
  isDeleting: boolean;
  onOpen: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {canOpen && (
        <button
          type="button"
          onClick={onOpen}
          className="fb-silver-btn inline-flex items-center gap-1 px-2 py-1 text-[0.6875rem]"
        >
          <ExternalLink className="h-3 w-3 shrink-0" />
          Buka
        </button>
      )}
      {canDelete && (
        <button
          type="button"
          disabled={isDeleting}
          onClick={onDelete}
          title="Hapus agenda pribadi"
          className="fb-silver-btn inline-flex items-center justify-center p-1 text-red-600 hover:bg-red-50"
        >
          {isDeleting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Trash2 className="h-3.5 w-3.5" />
          )}
        </button>
      )}
    </div>
  );
}

function DayEventRow({
  ev,
  session,
  isDeleting,
  onDelete,
  onOpenDeepLink,
  onOpenWeb,
}: {
  ev: MonthlyCalendarEvent;
  session: Session;
  isDeleting: boolean;
  onDelete: (eventId: number) => void;
  onOpenDeepLink: (target: CourseDeepLinkTarget) => void;
  onOpenWeb: (url: string) => void;
}) {
  const canDelete = ev.eventtype === "user" || Boolean(ev.candelete);
  const targetUrl = ev.url || ev.viewurl;
  const deepLink = buildDeepLinkFromCalendarEvent(ev);

  const handleOpen = () => {
    if (deepLink) onOpenDeepLink(deepLink);
    else if (targetUrl) onOpenWeb(targetUrl);
  };

  return (
    <div className="space-y-1.5 px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded border border-[#c3cde0] bg-[#edeff4] px-1.5 py-0.5 text-[0.625rem] font-bold text-[#3b5998]">
              {formatEventTypeLabel(ev.eventtype)}
            </span>
            <p className="text-xs font-bold text-[#1a305e]">{ev.name}</p>
          </div>
          <p className="mt-0.5 text-[0.6875rem] text-[#475569]">
            {formatEventTime(ev.timestart)}
            {ev.course?.fullname ? ` · ${ev.course.fullname}` : ""}
          </p>
        </div>

        <DayEventActionButtons
          canOpen={Boolean(deepLink || targetUrl)}
          canDelete={canDelete}
          isDeleting={isDeleting}
          onOpen={handleOpen}
          onDelete={() => onDelete(ev.id)}
        />
      </div>

      {ev.description && (
        <div className="rounded border border-[#e5eaf1] bg-[#f9fafc] px-2.5 py-1.5 text-xs">
          <MoodleHtml
            html={ev.description}
            baseUrl={session.baseUrl}
            token={session.token}
            onOpenWeb={onOpenWeb}
          />
        </div>
      )}
    </div>
  );
}

function DayEventsList({
  dayLabel,
  events,
  session,
  deletingId,
  onDelete,
  onOpenDeepLink,
  onOpenWeb,
}: {
  dayLabel: string;
  events: MonthlyCalendarEvent[];
  session: Session;
  deletingId: number | null;
  onDelete: (eventId: number) => void;
  onOpenDeepLink: (target: CourseDeepLinkTarget) => void;
  onOpenWeb: (url: string) => void;
}) {
  return (
    <div className="fb-panel overflow-hidden">
      <div className="fb-section-header px-3.5 py-2 text-xs">
        Agenda {dayLabel} ({events.length})
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={dayLabel}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: EASE_ORGANIC }}
        >
          {events.length === 0 ? (
            <p className="p-6 text-center text-xs text-[#475569]">
              Tidak ada agenda.
            </p>
          ) : (
            <div className="divide-y divide-[#d8dfea]">
              {events.map((ev) => (
                <DayEventRow
                  key={ev.id}
                  ev={ev}
                  session={session}
                  isDeleting={deletingId === ev.id}
                  onDelete={onDelete}
                  onOpenDeepLink={onOpenDeepLink}
                  onOpenWeb={onOpenWeb}
                />
              ))}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function getCalendarCellClass(isSelected: boolean, isToday: boolean): string {
  if (isSelected) {
    return "fb-cal-tile-selected font-bold text-white";
  }
  if (isToday) {
    return "fb-cal-tile-today font-bold text-[#1a305e]";
  }
  return "fb-cal-tile text-[#1c1e21]";
}

function getCalendarDotClass(spec: {
  isSelected: boolean;
  eventType: string;
  idx: number;
}): string {
  if (spec.isSelected) {
    return spec.idx === 0 ? "bg-[#f8ce5e]" : "bg-white/95";
  }
  if (spec.eventType === "user") return "bg-[#2e8b57]";
  return spec.idx === 0 ? "bg-[#3b5998]" : "bg-[#d97706]";
}

function CalendarDayDots({
  events,
  isSelected,
}: {
  events: MonthlyCalendarEvent[];
  isSelected: boolean;
}) {
  if (events.length === 0) return null;
  const extra = events.length - 3;
  return (
    <span className="flex items-center gap-0.5">
      {events.slice(0, 3).map((ev, idx) => (
        <span
          key={ev.id ?? idx}
          className={cn(
            "fb-cal-dot h-1.5 w-1.5 rounded-full",
            getCalendarDotClass({ isSelected, eventType: ev.eventtype, idx })
          )}
        />
      ))}
      {extra > 0 && (
        <span
          className={cn(
            "text-[0.5rem] leading-none font-bold",
            isSelected ? "text-white/90" : "text-[#3b5998]"
          )}
        >
          +{extra}
        </span>
      )}
    </span>
  );
}

function CalendarDayButton({
  cell,
  isSelected,
  onSelect,
}: {
  cell: CalendarDayCell;
  isSelected: boolean;
  onSelect: () => void;
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.94 }}
      onClick={onSelect}
      className={cn(
        "flex h-12 flex-col items-center justify-between rounded border p-1.5 text-xs transition-colors duration-150",
        getCalendarCellClass(isSelected, cell.istoday)
      )}
    >
      <span>{cell.mday}</span>
      <CalendarDayDots events={cell.events} isSelected={isSelected} />
    </motion.button>
  );
}

function CalendarMonthGrid({
  weeks,
  selectedDay,
  onSelectDay,
}: {
  weeks: CalendarMonthView["weeks"];
  selectedDay: number;
  onSelectDay: (day: number) => void;
}) {
  return (
    <div className="space-y-1">
      {weeks.map((week, wi) => (
        <div key={wi} className="grid grid-cols-7 gap-1">
          {week.prepadding.map((p) => (
            <div key={`pre-${p}`} className="h-12 rounded bg-[#f4f6fa]/60" />
          ))}
          {week.days.map((cell) => (
            <CalendarDayButton
              key={cell.mday}
              cell={cell}
              isSelected={cell.mday === selectedDay}
              onSelect={() => onSelectDay(cell.mday)}
            />
          ))}
          {week.postpadding.map((p) => (
            <div key={`post-${p}`} className="h-12 rounded bg-[#f4f6fa]/60" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function CalendarView({
  session,
  courses,
  onOpenDeepLink,
  onOpenWeb,
  onToast,
}: CalendarViewProps) {
  const now = new Date();
  const [mode, setMode] = useState<CalendarViewMode>("calendar");
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [selectedDay, setSelectedDay] = useState(now.getDate());
  const [monthData, setMonthData] = useState<CalendarMonthView | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [savingEvent, setSavingEvent] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [exportingIcs, setExportingIcs] = useState(false);

  const loadMonth = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getCalendarMonthView(session, { year, month });
      setMonthData(data);
    } catch (err) {
      onToast(
        `Gagal memuat kalender: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setLoading(false);
    }
  }, [session, year, month, onToast]);

  useEffect(() => {
    void loadMonth();
  }, [loadMonth]);

  const weekdayLabels = useMemo(
    () => resolveWeekdayLabels(monthData?.daynames),
    [monthData]
  );

  const allDays = useMemo(() => {
    const map = new Map<number, CalendarDayCell>();
    for (const w of monthData?.weeks ?? []) {
      for (const d of w.days) map.set(d.mday, d);
    }
    return map;
  }, [monthData]);

  const allMonthEvents = useMemo(() => {
    const list: MonthlyCalendarEvent[] = [];
    for (const d of allDays.values()) {
      list.push(...d.events);
    }
    return list;
  }, [allDays]);

  const selectedCell = allDays.get(selectedDay);
  const selectedEvents = selectedCell?.events ?? [];

  async function handleExportIcs() {
    if (allMonthEvents.length === 0) {
      onToast("Tidak ada agenda di bulan ini untuk diekspor.");
      return;
    }
    setExportingIcs(true);
    try {
      const monthStr = String(month).padStart(2, "0");
      const filename = `betterlms-kalender-${year}-${monthStr}.ics`;
      const content = buildCalendarIcs({
        calName: `BetterLMS ${MONTH_NAMES[month - 1]} ${year}`,
        events: allMonthEvents,
      });
      const saved = await exportTextToDownloads({
        filename,
        content,
        mimeType: "text/calendar",
      });
      onToast(`Kalender diekspor ke ${saved}`);
    } catch (err) {
      onToast(
        `Gagal mengekspor kalender: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setExportingIcs(false);
    }
  }

  function shiftMonth(delta: number) {
    const nextDate = new Date(year, month - 1 + delta, 1);
    setYear(nextDate.getFullYear());
    setMonth(nextDate.getMonth() + 1);
    setSelectedDay(1);
  }

  function jumpToToday() {
    const today = new Date();
    setYear(today.getFullYear());
    setMonth(today.getMonth() + 1);
    setSelectedDay(today.getDate());
  }

  async function handleCreateEvent(data: {
    name: string;
    description: string;
    dateStr: string;
    timeStr: string;
  }) {
    setSavingEvent(true);
    try {
      const ts = Math.floor(new Date(`${data.dateStr}T${data.timeStr || "09:00"}`).getTime() / 1000);
      if (Number.isNaN(ts)) throw new Error("Tanggal atau jam tidak valid.");
      await createPersonalCalendarEvent(session, {
        name: data.name,
        description: data.description,
        timestart: ts,
      });
      onToast("Agenda pribadi ditambahkan.");
      setShowAddForm(false);
      await loadMonth();
    } catch (err) {
      onToast(`Gagal membuat agenda: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSavingEvent(false);
    }
  }

  async function handleDeleteEvent(eventId: number) {
    setDeletingId(eventId);
    try {
      await deletePersonalCalendarEvent(session, eventId);
      onToast("Agenda pribadi dihapus.");
      await loadMonth();
    } catch (err) {
      onToast(`Gagal menghapus agenda: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setDeletingId(null);
    }
  }

  const defaultDateStr = `${year}-${String(month).padStart(2, "0")}-${String(selectedDay).padStart(2, "0")}`;
  const dayLabel = `${selectedDay} ${MONTH_NAMES[month - 1]} ${year}`;

  return (
    <div className="space-y-4">
      <div className="fb-panel overflow-hidden">
        <div className="fb-silver-bar px-3 py-2">
          <SkeuoSegmentedControl
            options={CALENDAR_MODE_OPTIONS}
            value={mode}
            onChange={setMode}
            fullWidth
          />
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {mode === "tasks" ? (
            <motion.div
              key="calendar-tasks"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: EASE_ORGANIC }}
            >
              <AssignmentTrackerPanel
                session={session}
                courses={courses}
                onOpenWeb={onOpenWeb}
                onToast={onToast}
              />
            </motion.div>
          ) : (
            <motion.div
              key="calendar-month"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: EASE_ORGANIC }}
            >
              <div className="fb-section-header flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs">
                <span className="flex items-center gap-1.5">
                  <CalendarDays className="h-4 w-4 shrink-0 text-[#3b5998]" />
                  {MONTH_NAMES[month - 1]} {year}
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => shiftMonth(-1)}
                    className="fb-silver-btn inline-flex shrink-0 items-center justify-center p-1"
                    aria-label="Bulan sebelumnya"
                  >
                    <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={jumpToToday}
                    className="fb-silver-btn px-2 py-1 text-[0.6875rem]"
                  >
                    Hari Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => shiftMonth(1)}
                    className="fb-silver-btn inline-flex shrink-0 items-center justify-center p-1"
                    aria-label="Bulan berikutnya"
                  >
                    <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                  <button
                    type="button"
                    disabled={exportingIcs}
                    onClick={() => void handleExportIcs()}
                    title="Ekspor agenda bulan ini ke file .ics"
                    className="fb-silver-btn inline-flex items-center gap-1 px-2 py-1 text-[0.6875rem] disabled:opacity-50"
                  >
                    {exportingIcs ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5 shrink-0 text-[#3b5998]" />
                    )}
                    <span className="hidden sm:inline">Ekspor .ics</span>
                    <span className="sm:hidden">.ics</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddForm((v) => !v)}
                    className="fb-blue-btn inline-flex items-center gap-1 px-2.5 py-1 text-[0.6875rem]"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    Agenda
                  </button>
                </div>
              </div>

              <SmoothCollapse isOpen={showAddForm}>
                <AddEventForm
                  defaultDateStr={defaultDateStr}
                  saving={savingEvent}
                  onSubmit={(d) => void handleCreateEvent(d)}
                  onCancel={() => setShowAddForm(false)}
                />
              </SmoothCollapse>

              <div className="p-3">
                <div className="mb-1.5 grid grid-cols-7 text-center text-[0.6875rem] font-bold text-[#475569]">
                  {weekdayLabels.map((d) => (
                    <div key={d} className="py-1">
                      {d}
                    </div>
                  ))}
                </div>

                {loading && !monthData ? (
                  <div className="flex items-center justify-center gap-2 py-12 text-xs text-[#475569]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#3b5998]" />
                    Memuat...
                  </div>
                ) : (
                  <CalendarMonthGrid
                    weeks={monthData?.weeks ?? []}
                    selectedDay={selectedDay}
                    onSelectDay={setSelectedDay}
                  />
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {mode === "calendar" && (
        <DayEventsList
          dayLabel={dayLabel}
          events={selectedEvents}
          session={session}
          deletingId={deletingId}
          onDelete={(id) => void handleDeleteEvent(id)}
          onOpenDeepLink={onOpenDeepLink}
          onOpenWeb={onOpenWeb}
        />
      )}
    </div>
  );
}
