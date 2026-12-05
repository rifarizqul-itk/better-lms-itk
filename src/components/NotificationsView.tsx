import { Bell, Check, ExternalLink } from "lucide-react";
import { markNotificationRead } from "@/lib/moodle";
import type { MoodleNotification, Session } from "@/lib/types";
import { cn, formatDateTime, stripHtml } from "@/lib/utils";

interface NotificationsViewProps {
  session: Session;
  notifications: MoodleNotification[];
  loading: boolean;
  onRefresh: () => void;
  onOpenWeb: (url: string) => void;
}

export function NotificationsView({
  session,
  notifications,
  loading,
  onRefresh,
  onOpenWeb,
}: NotificationsViewProps) {
  async function handleMarkRead(id: number) {
    try {
      await markNotificationRead(session, id);
      onRefresh();
    } catch {
      // ignore
    }
  }

  return (
    <div className="fb-panel overflow-hidden">
      <div className="fb-section-header px-4 py-2 text-xs">
        Notifikasi E-Learning ({notifications.length})
      </div>

      {loading && notifications.length === 0 ? (
        <div className="space-y-2 p-3.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded bg-[#edeff4]" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="p-10 text-center text-xs text-[#475569]">
          <Bell className="mx-auto mb-2 h-6 w-6 text-[#8b9dc3]" />
          Belum ada notifikasi baru.
        </div>
      ) : (
        <div className="divide-y divide-[#d8dfea]">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={cn(
                "flex items-start justify-between gap-3 px-4 py-3 transition",
                !n.read && "bg-[#edeff4]/80"
              )}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {!n.read && (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-[#3b5998]" />
                  )}
                  <p className="fb-link truncate text-sm font-bold">
                    {n.shortenedsubject || n.subject || "Notifikasi"}
                  </p>
                </div>
                <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-[#333]">
                  {stripHtml(n.smallmessage || n.text)}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-[#475569]">
                  <span>{formatDateTime(n.timecreated)}</span>
                  {n.contexturl && (
                    <button
                      type="button"
                      onClick={() => onOpenWeb(n.contexturl!)}
                      className="fb-link inline-flex items-center gap-1 font-bold hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" />
                      {n.contexturlname || "Buka di Web"}
                    </button>
                  )}
                </div>
              </div>

              {!n.read && (
                <button
                  type="button"
                  onClick={() => void handleMarkRead(n.id)}
                  title="Tandai sudah dibaca"
                  className="fb-silver-btn shrink-0 p-1.5"
                >
                  <Check className="h-3.5 w-3.5 text-[#3b5998]" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
