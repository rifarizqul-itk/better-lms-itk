// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useState } from "react";
import { ModalShell } from "@/components/MotionPrimitives";
import {
  Award,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Loader2,
  PenLine,
  PlayCircle,
  Save,
  Video,
  X,
} from "lucide-react";
import {
  getBbbMeetingInfo,
  getBbbRecordings,
  getChoiceOptions,
  getCourseBbbActivities,
  getCourseChoices,
  getJournalEntry,
  getZoomState,
  saveJournalEntry,
  submitChoiceResponse,
} from "@/lib/moodleEcosystem";
import type {
  BbbActivity,
  BbbMeetingInfo,
  BbbRecording,
  ChoiceActivity,
  ChoiceOption,
  CourseModule,
  JournalEntry,
  Session,
  ZoomState,
} from "@/lib/types";
import { formatDateTime, stripHtml } from "@/lib/utils";
import { MoodleHtml } from "./MoodleHtml";

interface ItkActivityModalProps {
  session: Session;
  courseId: number;
  mod: CourseModule;
  onClose: () => void;
  onOpenWeb: (url: string) => void;
  onToast: (msg: string) => void;
}

function ZoomBody({
  zoom,
  mod,
  fallbackUrl,
  session,
  onOpenWeb,
}: {
  zoom: ZoomState;
  mod: CourseModule;
  fallbackUrl: string;
  session: Session;
  onOpenWeb: (url: string) => void;
}) {
  const statusLabel =
    zoom.status?.trim() || (zoom.available ? "Tersedia" : "Belum tersedia / Selesai");

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded border border-[#d8dfea] bg-[#f7f9fc] p-2.5">
          <p className="text-[0.625rem] font-bold uppercase text-[#475569]">Jadwal Mulai</p>
          <p className="mt-0.5 font-bold text-[#1c1e21]">
            {zoom.start_time ? formatDateTime(zoom.start_time) : "Sesuai jadwal kelas"}
          </p>
        </div>
        <div className="rounded border border-[#d8dfea] bg-[#f7f9fc] p-2.5">
          <p className="text-[0.625rem] font-bold uppercase text-[#475569]">Durasi</p>
          <p className="mt-0.5 font-bold text-[#1c1e21]">
            {zoom.duration ? `${Math.round(zoom.duration / 60)} menit` : "-"}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#c3cde0] bg-[#edf2fa] px-3 py-2 text-xs text-[#1a305e]">
        <span>
          Status: <strong>{statusLabel}</strong>
        </span>
        {typeof zoom.haspassword === "boolean" && (
          <span className="text-[0.6875rem] text-[#475569]">
            Passcode: <strong>{zoom.haspassword ? "Diperlukan" : "Tidak"}</strong>
          </span>
        )}
      </div>

      {mod.description && (
        <div className="rounded border border-[#d8dfea] bg-white p-3 text-xs">
          <MoodleHtml
            html={mod.description}
            baseUrl={session.baseUrl}
            token={session.token}
            onOpenWeb={onOpenWeb}
          />
        </div>
      )}

      <button
        type="button"
        onClick={() => onOpenWeb(fallbackUrl)}
        className="fb-blue-btn inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs"
      >
        <Video className="h-4 w-4" />
        Gabung Zoom
      </button>
    </div>
  );
}

function BbbRecordingRow({
  rec,
  onOpenWeb,
}: {
  rec: BbbRecording;
  onOpenWeb: (url: string) => void;
}) {
  const link = rec.playbacks?.[0]?.url;
  return (
    <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
      <div className="min-w-0">
        <p className="truncate font-bold text-[#1c1e21]">{rec.name}</p>
        {rec.date && <p className="text-[0.6875rem] text-[#475569]">{rec.date}</p>}
      </div>
      {link && (
        <button
          type="button"
          onClick={() => onOpenWeb(link)}
          className="fb-silver-btn inline-flex shrink-0 items-center gap-1 px-2.5 py-1 text-[0.6875rem]"
        >
          <PlayCircle className="h-3.5 w-3.5 text-[#3b5998]" />
          Tonton
        </button>
      )}
    </div>
  );
}

function BbbRecordingsList({
  recordings,
  onOpenWeb,
}: {
  recordings: BbbRecording[];
  onOpenWeb: (url: string) => void;
}) {
  if (recordings.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-bold text-[#1a305e]">
        Rekaman Kelas ({recordings.length})
      </p>
      <div className="divide-y divide-[#d8dfea] rounded border border-[#d8dfea] bg-white">
        {recordings.map((rec) => (
          <BbbRecordingRow key={rec.recordingid} rec={rec} onOpenWeb={onOpenWeb} />
        ))}
      </div>
    </div>
  );
}

function BbbStatusCard({ info }: { info: BbbMeetingInfo | null }) {
  const isRunning = Boolean(info?.statusrunning ?? info?.running);
  return (
    <div className="flex items-center justify-between rounded border border-[#c3cde0] bg-[#edf2fa] px-3 py-2.5 text-xs">
      <div>
        <p className="font-bold text-[#1a305e]">
          Status Ruang: {isRunning ? "Sedang Berlangsung" : "Belum Dimulai / Tutup"}
        </p>
        {info?.statusmessage && (
          <p className="text-[0.6875rem] text-[#475569]">{info.statusmessage}</p>
        )}
      </div>
      {typeof info?.participantcount === "number" && (
        <span className="rounded border border-[#96a9c9] bg-white px-2 py-0.5 text-[0.6875rem] font-bold text-[#1a305e]">
          {info.participantcount} peserta
        </span>
      )}
    </div>
  );
}

function BbbBody({
  bbb,
  info,
  recordings,
  session,
  onOpenWeb,
}: {
  bbb: BbbActivity;
  info: BbbMeetingInfo | null;
  recordings: BbbRecording[];
  session: Session;
  onOpenWeb: (url: string) => void;
}) {
  return (
    <div className="space-y-3">
      <BbbStatusCard info={info} />

      {bbb.intro && (
        <div className="rounded border border-[#d8dfea] bg-white p-3 text-xs">
          <MoodleHtml
            html={bbb.intro}
            baseUrl={session.baseUrl}
            token={session.token}
            onOpenWeb={onOpenWeb}
          />
        </div>
      )}

      {info?.joinurl && (
        <button
          type="button"
          onClick={() => onOpenWeb(info.joinurl!)}
          className="fb-blue-btn inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs"
        >
          <Video className="h-4 w-4" />
          Gabung Sesi BigBlueButton
        </button>
      )}

      <BbbRecordingsList recordings={recordings} onOpenWeb={onOpenWeb} />
    </div>
  );
}

function ChoiceBody({
  choice,
  options,
  selectedIds,
  saving,
  session,
  onToggle,
  onSubmit,
  onOpenWeb,
}: {
  choice: ChoiceActivity;
  options: ChoiceOption[];
  selectedIds: number[];
  saving: boolean;
  session: Session;
  onToggle: (id: number) => void;
  onSubmit: () => void;
  onOpenWeb: (url: string) => void;
}) {
  return (
    <div className="space-y-3">
      {choice.intro && (
        <div className="rounded border border-[#d8dfea] bg-white p-3 text-xs">
          <MoodleHtml
            html={choice.intro}
            baseUrl={session.baseUrl}
            token={session.token}
            onOpenWeb={onOpenWeb}
          />
        </div>
      )}

      <div className="divide-y divide-[#d8dfea] rounded border border-[#d8dfea] bg-white">
        {options.map((opt) => {
          const checked = selectedIds.includes(opt.id);
          return (
            <label
              key={opt.id}
              className="flex cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-xs hover:bg-[#f7f9fc]"
            >
              <span className="flex items-center gap-2.5">
                <input
                  type={choice.allowmultiple ? "checkbox" : "radio"}
                  name={`choice-${choice.id}`}
                  checked={checked}
                  disabled={Boolean(opt.disabled)}
                  onChange={() => onToggle(opt.id)}
                  className="h-4 w-4 accent-[#3b5998]"
                />
                <span className="font-medium text-[#1c1e21]">{opt.text}</span>
              </span>
              {typeof opt.countanswers === "number" && (
                <span className="text-[0.6875rem] text-[#475569]">{opt.countanswers} suara</span>
              )}
            </label>
          );
        })}
      </div>

      <button
        type="button"
        disabled={saving || selectedIds.length === 0}
        onClick={onSubmit}
        className="fb-blue-btn inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs disabled:opacity-60"
      >
        {saving ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <CheckCircle2 className="h-3.5 w-3.5" />
        )}
        Simpan Pilihan
      </button>
    </div>
  );
}

function JournalBody({
  entry,
  error,
  text,
  saving,
  fallbackUrl,
  onChangeText,
  onSave,
  onOpenWeb,
}: {
  entry: JournalEntry | null;
  error: string | null;
  text: string;
  saving: boolean;
  fallbackUrl: string;
  onChangeText: (v: string) => void;
  onSave: () => void;
  onOpenWeb: (url: string) => void;
}) {
  if (error) {
    return (
      <div className="space-y-2.5 rounded border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
        <p className="font-bold">Jurnal tidak dapat dimuat langsung.</p>
        <p className="text-[0.6875rem]">{error}</p>
        <button
          type="button"
          onClick={() => onOpenWeb(fallbackUrl)}
          className="fb-blue-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Buka di Web
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {entry?.entrycomment && (
        <div className="rounded border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
          <p className="font-bold">Feedback Dosen:</p>
          <p className="mt-1 whitespace-pre-wrap">{stripHtml(entry.entrycomment)}</p>
        </div>
      )}

      <div className="space-y-1.5">
        <label className="text-xs font-bold text-[#1a305e]">Catatan Jurnal</label>
        <textarea
          rows={6}
          value={text}
          onChange={(e) => onChangeText(e.target.value)}
          placeholder="Tulis catatan..."
          className="w-full rounded border border-[#b4bcc8] bg-white p-2.5 text-xs text-[#1c1e21] outline-none focus:border-[#3b5998]"
        />
      </div>

      <button
        type="button"
        disabled={saving || !text.trim()}
        onClick={onSave}
        className="fb-blue-btn inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs disabled:opacity-60"
      >
        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
        Simpan Jurnal
      </button>
    </div>
  );
}

function getHeaderMeta(modname: string): { label: string; Icon: typeof Video } {
  if (modname === "zoom") return { label: "Zoom Meeting", Icon: Video };
  if (modname === "msteams") return { label: "Microsoft Teams", Icon: Video };
  if (modname === "bigbluebuttonbn") return { label: "Kelas Virtual", Icon: Video };
  if (modname === "choice") return { label: "Polling", Icon: ClipboardList };
  if (modname === "journal") return { label: "Jurnal", Icon: PenLine };
  if (modname === "checklist") return { label: "Checklist", Icon: ClipboardList };
  if (modname === "customcert") return { label: "Sertifikat", Icon: Award };
  return { label: "Aktivitas", Icon: ClipboardList };
}

interface ItkActivityPayload {
  zoom?: ZoomState | null;
  bbb?: BbbActivity | null;
  bbbInfo?: BbbMeetingInfo | null;
  bbbRecordings?: BbbRecording[];
  choice?: ChoiceActivity | null;
  choiceOptions?: ChoiceOption[];
  journalEntry?: JournalEntry | null;
  journalError?: string | null;
}

function matchesMod<T extends { coursemodule?: number; id: number }>(
  item: T,
  mod: CourseModule
): boolean {
  return item.coursemodule === mod.id || item.id === mod.instance;
}

async function fetchZoomPayload(session: Session, mod: CourseModule): Promise<ItkActivityPayload> {
  const zoom = await getZoomState(session, mod.id).catch(() => null);
  return { zoom };
}

async function fetchBbbPayload(session: Session, courseId: number, mod: CourseModule): Promise<ItkActivityPayload> {
  const list = await getCourseBbbActivities(session, courseId).catch(() => []);
  const found = list.find((b) => matchesMod(b, mod)) ?? null;
  if (!found) return { bbb: null };
  const [bbbInfo, bbbRecordings] = await Promise.all([
    getBbbMeetingInfo(session, found.id).catch(() => null),
    getBbbRecordings(session, found.id).catch(() => []),
  ]);
  return { bbb: found, bbbInfo, bbbRecordings };
}

async function fetchChoicePayload(session: Session, courseId: number, mod: CourseModule): Promise<ItkActivityPayload> {
  const list = await getCourseChoices(session, courseId).catch(() => []);
  const found = list.find((c) => matchesMod(c, mod)) ?? null;
  if (!found) return { choice: null };
  const choiceOptions = await getChoiceOptions(session, found.id).catch(() => []);
  return { choice: found, choiceOptions };
}

async function fetchJournalPayload(session: Session, mod: CourseModule): Promise<ItkActivityPayload> {
  try {
    const journalEntry = await getJournalEntry(session, mod.id);
    return { journalEntry, journalError: null };
  } catch (err) {
    return {
      journalEntry: null,
      journalError: err instanceof Error ? err.message : String(err),
    };
  }
}

const EMPTY_ITK_PAYLOAD: Required<ItkActivityPayload> = {
  zoom: null,
  bbb: null,
  bbbInfo: null,
  bbbRecordings: [],
  choice: null,
  choiceOptions: [],
  journalEntry: null,
  journalError: null,
};

async function fetchItkActivityPayload(
  session: Session,
  courseId: number,
  mod: CourseModule
): Promise<Required<ItkActivityPayload>> {
  let partial: ItkActivityPayload = {};
  if (mod.modname === "zoom") partial = await fetchZoomPayload(session, mod);
  else if (mod.modname === "bigbluebuttonbn") partial = await fetchBbbPayload(session, courseId, mod);
  else if (mod.modname === "choice") partial = await fetchChoicePayload(session, courseId, mod);
  else if (mod.modname === "journal") partial = await fetchJournalPayload(session, mod);
  return { ...EMPTY_ITK_PAYLOAD, ...partial };
}

function getCheckedChoiceIds(options: ChoiceOption[]): number[] {
  return options.filter((o) => o.checked).map((o) => o.id);
}

export function ItkActivityModal({
  session,
  courseId,
  mod,
  onClose,
  onOpenWeb,
  onToast,
}: ItkActivityModalProps) {
  const [loading, setLoading] = useState(true);
  const [zoom, setZoom] = useState<ZoomState | null>(null);
  const [bbb, setBbb] = useState<BbbActivity | null>(null);
  const [bbbInfo, setBbbInfo] = useState<BbbMeetingInfo | null>(null);
  const [bbbRecordings, setBbbRecordings] = useState<BbbRecording[]>([]);
  const [choice, setChoice] = useState<ChoiceActivity | null>(null);
  const [choiceOptions, setChoiceOptions] = useState<ChoiceOption[]>([]);
  const [selectedChoiceIds, setSelectedChoiceIds] = useState<number[]>([]);
  const [journalEntry, setJournalEntry] = useState<JournalEntry | null>(null);
  const [journalError, setJournalError] = useState<string | null>(null);
  const [journalText, setJournalText] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const data = await fetchItkActivityPayload(session, courseId, mod);
        if (cancelled) return;
        setZoom(data.zoom);
        setBbb(data.bbb);
        setBbbInfo(data.bbbInfo);
        setBbbRecordings(data.bbbRecordings);
        setChoice(data.choice);
        setChoiceOptions(data.choiceOptions);
        setSelectedChoiceIds(getCheckedChoiceIds(data.choiceOptions));
        setJournalEntry(data.journalEntry);
        setJournalError(data.journalError);
        setJournalText(stripHtml(data.journalEntry?.text ?? ""));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [session, courseId, mod]);

  function handleToggleChoice(id: number) {
    if (choice?.allowmultiple) {
      setSelectedChoiceIds((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      );
    } else {
      setSelectedChoiceIds([id]);
    }
  }

  async function handleSubmitChoice() {
    if (!choice || selectedChoiceIds.length === 0) return;
    setSaving(true);
    try {
      await submitChoiceResponse(session, {
        choiceId: choice.id,
        responseIds: selectedChoiceIds,
      });
      onToast("Pilihan Anda berhasil disimpan!");
      const opts = await getChoiceOptions(session, choice.id).catch(() => choiceOptions);
      setChoiceOptions(opts);
    } catch (err) {
      onToast(`Gagal menyimpan pilihan: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveJournal() {
    if (!journalText.trim()) return;
    setSaving(true);
    try {
      await saveJournalEntry(session, {
        cmid: mod.id,
        text: journalText.trim(),
      });
      onToast("Jurnal tersimpan.");
    } catch (err) {
      onToast(`Gagal menyimpan jurnal: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSaving(false);
    }
  }

  const { label, Icon } = getHeaderMeta(mod.modname);
  const fallbackUrl = mod.url || `${session.baseUrl}/mod/${mod.modname}/view.php?id=${mod.id}`;
  const hasNativeContent = Boolean(zoom || bbb || choice || mod.modname === "journal");
  const hasBodyWebCta = Boolean(
    !hasNativeContent || zoom || bbbInfo?.joinurl || (mod.modname === "journal" && journalError)
  );

  return (
    <ModalShell
      onClose={onClose}
      backdropClassName="safe-top fixed inset-0 z-50 flex items-end justify-center bg-[#1a253b]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      panelClassName="safe-bottom flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-lg border border-[#1d315c] bg-white text-[#1c1e21] shadow-2xl sm:rounded-lg"
    >
        <div className="fb-navbar flex items-center justify-between gap-2 px-4 py-2.5 text-white">
          <div className="flex min-w-0 items-center gap-2">
            <Icon className="h-4 w-4 shrink-0" />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold">{mod.name}</h2>
              <p className="text-[0.625rem] text-white/80">{label}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="fb-nav-btn inline-flex shrink-0 items-center justify-center p-1"
            title="Tutup"
            aria-label="Tutup"
          >
            <X className="h-3.5 w-3.5 shrink-0" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto overscroll-y-contain p-4">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#475569]">
              <Loader2 className="h-4 w-4 animate-spin text-[#3b5998]" />
              Memuat {label}...
            </div>
          ) : (
            <>
              {zoom && (
                <ZoomBody
                  zoom={zoom}
                  mod={mod}
                  fallbackUrl={fallbackUrl}
                  session={session}
                  onOpenWeb={onOpenWeb}
                />
              )}
              {bbb && (
                <BbbBody
                  bbb={bbb}
                  info={bbbInfo}
                  recordings={bbbRecordings}
                  session={session}
                  onOpenWeb={onOpenWeb}
                />
              )}
              {choice && (
                <ChoiceBody
                  choice={choice}
                  options={choiceOptions}
                  selectedIds={selectedChoiceIds}
                  saving={saving}
                  session={session}
                  onToggle={handleToggleChoice}
                  onSubmit={() => void handleSubmitChoice()}
                  onOpenWeb={onOpenWeb}
                />
              )}
              {mod.modname === "journal" && (
                <JournalBody
                  entry={journalEntry}
                  error={journalError}
                  text={journalText}
                  saving={saving}
                  fallbackUrl={fallbackUrl}
                  onChangeText={setJournalText}
                  onSave={() => void handleSaveJournal()}
                  onOpenWeb={onOpenWeb}
                />
              )}
              {!hasNativeContent && (
                <div className="space-y-3 text-xs text-[#475569]">
                  {mod.description && (
                    <div className="rounded border border-[#d8dfea] bg-[#f9fafc] p-3">
                      <MoodleHtml
                        html={mod.description}
                        baseUrl={session.baseUrl}
                        token={session.token}
                        onOpenWeb={onOpenWeb}
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenWeb(fallbackUrl)}
                    className="fb-blue-btn inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Buka {label} di Web
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {!hasBodyWebCta && (
          <div className="flex items-center justify-between border-t border-[#d8dfea] bg-[#f4f6fa] px-4 py-2.5">
            <button
              type="button"
              onClick={() => onOpenWeb(fallbackUrl)}
              className="fb-link inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Buka di Web
            </button>
            <button type="button" onClick={onClose} className="fb-silver-btn px-3 py-1 text-xs">
              Tutup
            </button>
          </div>
        )}
    </ModalShell>
  );
}
