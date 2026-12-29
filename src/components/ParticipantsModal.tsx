// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useMemo, useState } from "react";
import { Loader2, Mail, MessageSquare, Search, Send, Users, X } from "lucide-react";
import { ModalShell } from "@/components/MotionPrimitives";
import { getCourseParticipants, getCourseUserGroups } from "@/lib/moodleAcademic";
import { formatParticipantRoleLabel } from "@/lib/moodleLabels";
import { sendInstantMessage } from "@/lib/moodleSocial";
import type { CourseGroup, CourseParticipant, Session } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";

interface ParticipantsModalProps {
  session: Session;
  courseId: number;
  courseName: string;
  onClose: () => void;
  onToast: (msg: string) => void;
}

type RoleFilter = "all" | "teachers" | "students" | "mygroups";

function isTeacherRole(participant: CourseParticipant): boolean {
  return (participant.roles ?? []).some(
    (r) => r.shortname === "editingteacher" || r.shortname === "teacher"
  );
}

function QuickMessageBox({
  target,
  text,
  sending,
  onChangeText,
  onSend,
  onCancel,
}: {
  target: CourseParticipant;
  text: string;
  sending: boolean;
  onChangeText: (val: string) => void;
  onSend: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="rounded border border-[#8b9dc3] bg-[#edf2fa] p-3">
      <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-[#1a305e]">
        <span>Ke: {target.fullname}</span>
        <button
          type="button"
          onClick={onCancel}
          className="text-[0.6875rem] font-normal text-[#475569] hover:underline"
        >
          Batal
        </button>
      </div>
      <div className="flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => onChangeText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) onSend();
          }}
          placeholder="Tulis pesan singkat..."
          className="flex-1 rounded border border-[#b4bcc8] bg-white px-2.5 py-1.5 text-xs text-[#1c1e21] outline-none focus:border-[#3b5998]"
        />
        <button
          type="button"
          disabled={sending || !text.trim()}
          onClick={onSend}
          className="fb-blue-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs disabled:opacity-60"
        >
          {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          Kirim
        </button>
      </div>
    </div>
  );
}

function ParticipantGroupChips({
  groups,
  show,
}: {
  groups: CourseGroup[];
  show: boolean;
}) {
  if (!show || groups.length === 0) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {groups.map((g) => (
        <span
          key={g.id}
          className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[0.625rem] font-semibold text-emerald-800"
        >
          {g.name}
        </span>
      ))}
    </div>
  );
}

function ParticipantRow({
  participant,
  isSelf,
  showRoleBadge,
  showGroupChips,
  onStartMessage,
}: {
  participant: CourseParticipant;
  isSelf: boolean;
  showRoleBadge: boolean;
  showGroupChips: boolean;
  onStartMessage: (p: CourseParticipant) => void;
}) {
  const teacher = isTeacherRole(participant);
  const groups = participant.groups ?? [];

  return (
    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-[#f7f9fc]">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="truncate text-xs font-bold text-[#1c1e21]">
            {participant.fullname}
            {isSelf && <span className="ml-1 font-normal text-[#475569]">(Anda)</span>}
          </p>
          {showRoleBadge && (
            <span
              className={cn(
                "rounded px-1.5 py-0.5 text-[0.625rem] font-bold",
                teacher
                  ? "border border-[#b59c5c] bg-[#fff7cc] text-[#6b5620]"
                  : "border border-[#d0d8e8] bg-[#edeff4] text-[#3b5998]"
              )}
            >
              {formatParticipantRoleLabel(participant.roles)}
            </span>
          )}
        </div>

        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[0.6875rem] text-[#475569]">
          {participant.email && (
            <span className="inline-flex items-center gap-1 truncate">
              <Mail className="h-3 w-3 shrink-0" />
              {participant.email}
            </span>
          )}
          {participant.lastaccess && participant.lastaccess > 0 ? (
            <span>Aktif: {formatDateTime(participant.lastaccess)}</span>
          ) : null}
        </div>

        <ParticipantGroupChips groups={groups} show={showGroupChips} />
      </div>

      {!isSelf && (
        <button
          type="button"
          onClick={() => onStartMessage(participant)}
          title="Kirim pesan"
          className="fb-silver-btn inline-flex shrink-0 items-center gap-1 px-2.5 py-1 text-[0.6875rem]"
        >
          <MessageSquare className="h-3 w-3 text-[#3b5998]" />
          Pesan
        </button>
      )}
    </div>
  );
}

function matchesParticipantRole(
  p: CourseParticipant,
  filter: RoleFilter,
  myGroupIds: Set<number>
): boolean {
  if (filter === "teachers") return isTeacherRole(p);
  if (filter === "students") return !isTeacherRole(p);
  if (filter === "mygroups") return (p.groups ?? []).some((g) => myGroupIds.has(g.id));
  return true;
}

function matchesParticipantQuery(p: CourseParticipant, q: string): boolean {
  if (!q) return true;
  return (
    p.fullname.toLowerCase().includes(q) ||
    (p.email ?? "").toLowerCase().includes(q) ||
    (p.groups ?? []).some((g) => g.name.toLowerCase().includes(q))
  );
}

function ParticipantsFilterBar({
  query,
  filter,
  totalCount,
  groupsCount,
  onChangeQuery,
  onChangeFilter,
}: {
  query: string;
  filter: RoleFilter;
  totalCount: number;
  groupsCount: number;
  onChangeQuery: (q: string) => void;
  onChangeFilter: (f: RoleFilter) => void;
}) {
  const filterTabs: Array<{ id: RoleFilter; label: string }> = [
    { id: "all", label: `Semua (${totalCount})` },
    { id: "teachers", label: "Dosen" },
    { id: "students", label: "Mahasiswa" },
    { id: "mygroups", label: `Grup Saya (${groupsCount})` },
  ];

  return (
    <div className="fb-search-strip-silver space-y-2 border-b border-[#cfd7e6] px-3.5 py-2.5">
      <div className="fb-search-pill flex items-center gap-2 px-3 py-1.5">
        <Search className="h-3.5 w-3.5 shrink-0 text-[#8995a8]" />
        <input
          type="text"
          value={query}
          onChange={(e) => onChangeQuery(e.target.value)}
          placeholder="Cari nama, email, atau grup..."
          className="w-full bg-transparent text-xs text-[#1c1e21] placeholder-[#5a677d] outline-none"
        />
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {filterTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onChangeFilter(t.id)}
            className={cn(
              "fb-silver-btn py-1 text-center text-[0.6875rem]",
              filter === t.id && "fb-silver-btn-active"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ParticipantsListBody({
  loading,
  error,
  filtered,
  selfUserId,
  showRoleBadge,
  showGroupChips,
  onStartMessage,
}: {
  loading: boolean;
  error: string | null;
  filtered: CourseParticipant[];
  selfUserId: number;
  showRoleBadge: boolean;
  showGroupChips: boolean;
  onStartMessage: (p: CourseParticipant) => void;
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#475569]">
        <Loader2 className="h-4 w-4 animate-spin text-[#3b5998]" />
        Memuat daftar peserta...
      </div>
    );
  }
  if (error) {
    return (
      <div className="rounded border border-red-200 bg-red-50 p-3 text-xs text-red-700">
        {error}
      </div>
    );
  }
  if (filtered.length === 0) {
    return (
      <p className="py-8 text-center text-xs text-[#475569]">
        Tidak ada peserta.
      </p>
    );
  }
  return (
    <div className="divide-y divide-[#d8dfea] rounded border border-[#d8dfea] bg-white">
      {filtered.map((p) => (
        <ParticipantRow
          key={p.id}
          participant={p}
          isSelf={p.id === selfUserId}
          showRoleBadge={showRoleBadge}
          showGroupChips={showGroupChips}
          onStartMessage={onStartMessage}
        />
      ))}
    </div>
  );
}

export function ParticipantsModal({
  session,
  courseId,
  courseName,
  onClose,
  onToast,
}: ParticipantsModalProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [participants, setParticipants] = useState<CourseParticipant[]>([]);
  const [myGroups, setMyGroups] = useState<CourseGroup[]>([]);
  const [filter, setFilter] = useState<RoleFilter>("all");
  const [query, setQuery] = useState("");
  const [msgTarget, setMsgTarget] = useState<CourseParticipant | null>(null);
  const [msgText, setMsgText] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [users, groups] = await Promise.all([
          getCourseParticipants(session, courseId),
          getCourseUserGroups(session, courseId).catch(() => []),
        ]);
        if (cancelled) return;
        setParticipants(users);
        setMyGroups(groups);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [session, courseId]);

  const myGroupIds = useMemo(() => new Set(myGroups.map((g) => g.id)), [myGroups]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return participants.filter(
      (p) => matchesParticipantRole(p, filter, myGroupIds) && matchesParticipantQuery(p, q)
    );
  }, [participants, filter, query, myGroupIds]);

  async function handleSendQuickMessage() {
    if (!msgTarget || !msgText.trim()) return;
    setSending(true);
    try {
      await sendInstantMessage(session, {
        toUserId: msgTarget.id,
        text: msgText.trim(),
      });
      onToast(`Pesan terkirim ke ${msgTarget.fullname}`);
      setMsgTarget(null);
      setMsgText("");
    } catch (err) {
      onToast(
        `Gagal mengirim pesan: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <ModalShell
      onClose={onClose}
      backdropClassName="safe-top fixed inset-0 z-50 flex items-end justify-center bg-[#1a253b]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      panelClassName="safe-bottom flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-lg border border-[#1d315c] bg-white text-[#1c1e21] shadow-2xl sm:rounded-lg"
    >
        <div className="fb-navbar flex items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2 text-white">
            <Users className="h-4 w-4 shrink-0" />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold">Peserta & Grup</h2>
              <p className="truncate text-[0.625rem] text-white/80">{courseName}</p>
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

        <ParticipantsFilterBar
          query={query}
          filter={filter}
          totalCount={participants.length}
          groupsCount={myGroups.length}
          onChangeQuery={setQuery}
          onChangeFilter={setFilter}
        />

        <div className="flex-1 space-y-3 overflow-y-auto overscroll-y-contain p-3.5">
          {filter === "mygroups" && myGroups.length > 0 && (
            <div className="rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              <span className="font-bold">Grup Anda:</span>{" "}
              {myGroups.map((g) => g.name).join(", ")}
            </div>
          )}

          {msgTarget && (
            <QuickMessageBox
              target={msgTarget}
              text={msgText}
              sending={sending}
              onChangeText={setMsgText}
              onSend={() => void handleSendQuickMessage()}
              onCancel={() => {
                setMsgTarget(null);
                setMsgText("");
              }}
            />
          )}

          <ParticipantsListBody
            loading={loading}
            error={error}
            filtered={filtered}
            selfUserId={session.userid}
            showRoleBadge={filter === "all" || filter === "mygroups"}
            showGroupChips={!(filter === "mygroups" && myGroups.length === 1)}
            onStartMessage={setMsgTarget}
          />
        </div>
    </ModalShell>
  );
}
