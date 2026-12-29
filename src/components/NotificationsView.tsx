// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Check, CheckCheck, ChevronDown, ExternalLink } from "lucide-react";
import { BrandMascot } from "@/components/BrandMascot";
import { SmoothCollapse, SPRING_SNAPPY } from "@/components/MotionPrimitives";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/moodle";
import type { MoodleNotification, Session } from "@/lib/types";
import { cn, formatDateTime, stripHtml } from "@/lib/utils";
import { MoodleHtml } from "./MoodleHtml";

interface NotificationsViewProps {
  session: Session;
  notifications: MoodleNotification[];
  loading: boolean;
  onRefresh: () => void;
  onOpenWeb: (url: string) => void;
  onOpenContext?: (url: string) => void;
  onToast?: (msg: string) => void;
}

const PAGE_SIZE = 25;

function mergeUniqueNotifications(
  base: MoodleNotification[],
  extra: MoodleNotification[]
): MoodleNotification[] {
  const seen = new Set<number>();
  const merged: MoodleNotification[] = [];
  for (const n of [...base, ...extra]) {
    if (!seen.has(n.id)) {
      seen.add(n.id);
      merged.push(n);
    }
  }
  return merged;
}

function NotificationBody({
  session,
  notif,
  isExpanded,
  onToggleExpand,
  onOpenWeb,
}: {
  session: Session;
  notif: MoodleNotification;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onOpenWeb: (url: string) => void;
}) {
  const richHtml = notif.fullmessagehtml || notif.text || "";
  return (
    <>
      {(!isExpanded || !richHtml) && (
        <p
          onClick={onToggleExpand}
          className="mt-1 line-clamp-3 cursor-pointer text-xs leading-relaxed text-[#333]"
        >
          {stripHtml(notif.smallmessage || notif.text)}
        </p>
      )}
      <SmoothCollapse isOpen={Boolean(isExpanded && richHtml)}>
        <div className="mt-2 rounded border border-[#d8dfea] bg-white p-3 text-xs">
          <MoodleHtml
            html={richHtml}
            baseUrl={session.baseUrl}
            token={session.token}
            onOpenWeb={onOpenWeb}
          />
        </div>
      </SmoothCollapse>
    </>
  );
}

function NotificationMetaFooter({
  notif,
  onOpenContext,
}: {
  notif: MoodleNotification;
  onOpenContext: (url: string) => void;
}) {
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[0.6875rem] text-[#475569]">
      <span>{formatDateTime(notif.timecreated)}</span>
      {notif.contexturl && (
        <button
          type="button"
          onClick={() => onOpenContext(notif.contexturl!)}
          className="fb-link inline-flex items-center gap-1 font-bold hover:underline"
        >
          <ExternalLink className="h-3 w-3 shrink-0" />
          {notif.contexturlname || "Buka"}
        </button>
      )}
    </div>
  );
}

function NotificationRow({
  session,
  notif,
  isExpanded,
  onToggleExpand,
  onMarkRead,
  onOpenWeb,
  onOpenContext,
}: {
  session: Session;
  notif: MoodleNotification;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onMarkRead: () => void;
  onOpenWeb: (url: string) => void;
  onOpenContext: (url: string) => void;
}) {
  const title = notif.shortenedsubject || notif.subject || "Notifikasi";

  return (
    <div
      className={cn(
        "fb-row-interactive flex items-start justify-between gap-3 px-4 py-3",
        !notif.read && "bg-[#edeff4]/80"
      )}
    >
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={onToggleExpand}
          className="flex w-full items-center gap-2 text-left"
        >
          {!notif.read && <span className="h-2 w-2 shrink-0 rounded-full bg-[#3b5998]" />}
          <p className="fb-link flex-1 truncate text-sm font-bold hover:underline">
            {title}
          </p>
          <motion.span
            animate={{ rotate: isExpanded ? 180 : 0 }}
            transition={SPRING_SNAPPY}
            className="inline-flex shrink-0 text-[#475569]"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </motion.span>
        </button>

        <NotificationBody
          session={session}
          notif={notif}
          isExpanded={isExpanded}
          onToggleExpand={onToggleExpand}
          onOpenWeb={onOpenWeb}
        />
        <NotificationMetaFooter notif={notif} onOpenContext={onOpenContext} />
      </div>

      {!notif.read && (
        <button
          type="button"
          onClick={onMarkRead}
          title="Tandai sudah dibaca"
          className="fb-silver-btn inline-flex shrink-0 items-center justify-center p-1.5"
        >
          <Check className="h-3.5 w-3.5 text-[#3b5998]" />
        </button>
      )}
    </div>
  );
}

function NotificationsHeader({
  totalCount,
  hasUnread,
  markingAll,
  onMarkAllRead,
}: {
  totalCount: number;
  hasUnread: boolean;
  markingAll: boolean;
  onMarkAllRead: () => void;
}) {
  return (
    <div className="fb-section-header flex items-center justify-between gap-2 px-4 py-2 text-xs">
      <span>Notifikasi ({totalCount})</span>
      {hasUnread && (
        <button
          type="button"
          disabled={markingAll}
          onClick={onMarkAllRead}
          className="fb-silver-btn inline-flex items-center gap-1 px-2.5 py-0.5 text-[0.6875rem] disabled:opacity-50"
        >
          <CheckCheck className="h-3.5 w-3.5 text-[#3b5998]" />
          {markingAll ? "Menyimpan..." : "Tandai dibaca"}
        </button>
      )}
    </div>
  );
}

export function NotificationsView({
  session,
  notifications,
  loading,
  onRefresh,
  onOpenWeb,
  onOpenContext,
  onToast,
}: NotificationsViewProps) {
  const [extraNotifs, setExtraNotifs] = useState<MoodleNotification[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(notifications.length >= PAGE_SIZE);
  const [markingAll, setMarkingAll] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  useEffect(() => {
    setExtraNotifs([]);
    setHasMore(notifications.length >= PAGE_SIZE);
  }, [notifications]);

  const allNotifications = mergeUniqueNotifications(notifications, extraNotifs);
  const hasUnread = allNotifications.some((n) => !n.read);

  async function handleMarkRead(id: number) {
    try {
      await markNotificationRead(session, id);
      onRefresh();
    } catch {
      // ignore
    }
  }

  async function handleMarkAllRead() {
    if (markingAll) return;
    setMarkingAll(true);
    try {
      await markAllNotificationsRead(session);
      onRefresh();
      onToast?.("Semua notifikasi ditandai sudah dibaca.");
    } catch (err) {
      onToast?.(
        `Gagal menandai semua dibaca: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleLoadMore() {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await getNotifications(session, PAGE_SIZE, allNotifications.length);
      setExtraNotifs((prev) => [...prev, ...res.notifications]);
      setHasMore(res.notifications.length >= PAGE_SIZE);
    } catch (err) {
      onToast?.(
        `Gagal memuat notifikasi lama: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="fb-panel overflow-hidden">
      <NotificationsHeader
        totalCount={allNotifications.length}
        hasUnread={hasUnread}
        markingAll={markingAll}
        onMarkAllRead={() => void handleMarkAllRead()}
      />

      {loading && allNotifications.length === 0 ? (
        <div className="space-y-2 p-3.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="fb-skeleton h-16 rounded" />
          ))}
        </div>
      ) : allNotifications.length === 0 ? (
        <div className="p-10 text-center text-xs text-[#475569]">
          <BrandMascot variant="badge" className="mx-auto mb-2.5 h-12 w-12" />
          <p>Tidak ada notifikasi.</p>
        </div>
      ) : (
        <>
          <div className="divide-y divide-[#d8dfea]">
            {allNotifications.map((n) => (
              <NotificationRow
                key={n.id}
                session={session}
                notif={n}
                isExpanded={expandedId === n.id}
                onToggleExpand={() => setExpandedId(expandedId === n.id ? null : n.id)}
                onMarkRead={() => void handleMarkRead(n.id)}
                onOpenWeb={onOpenWeb}
                onOpenContext={onOpenContext ?? onOpenWeb}
              />
            ))}
          </div>

          {hasMore && (
            <div className="border-t border-[#d8dfea] bg-[#f7f9fc] p-3 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void handleLoadMore()}
                className="fb-silver-btn px-4 py-1.5 text-xs disabled:opacity-50"
              >
                {loadingMore ? "Memuat..." : "Muat sebelumnya"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
