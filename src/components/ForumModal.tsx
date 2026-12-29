// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useState } from "react";
import { useFilePreview } from "@/components/FilePreviewModal";
import { ModalShell } from "@/components/MotionPrimitives";
import { useBackHandler } from "@/lib/backNavigation";
import {
  ArrowLeft,
  ExternalLink,
  Lock,
  MessageSquare,
  Paperclip,
  Pin,
  Plus,
  Reply,
  Send,
  X,
} from "lucide-react";
import {
  getCourseForums,
  getDiscussionPosts,
  getForumDiscussions,
  logActivityView,
  submitForumPost,
} from "@/lib/moodleModules";
import type {
  CourseForum,
  CourseModule,
  ForumDiscussion,
  ForumPost,
  ForumPostAttachment,
  Session,
} from "@/lib/types";
import { escapeHtmlParagraphs, formatBytes, formatDateTime, stripHtml } from "@/lib/utils";
import { MoodleHtml } from "./MoodleHtml";

interface ForumModalProps {
  session: Session;
  courseId: number;
  mod: CourseModule;
  initialDiscussionId?: number;
  onClose: () => void;
  onOpenWeb: (url: string) => void;
  onToast: (msg: string) => void;
  onViewed?: () => void;
}

const PAGE_SIZE = 20;

function formatReplySubject(subject: string): string {
  return subject.startsWith("Re:") ? subject : `Re: ${subject}`;
}

function getDiscussionId(disc: ForumDiscussion): number {
  return disc.discussion || disc.id;
}

function getSinglePostDepth(
  post: ForumPost,
  parentMap: Map<number, number>
): number {
  if (!post.parentid) return 0;
  let depth = 1;
  let curr = parentMap.get(post.parentid);
  const seen = new Set<number>([post.id, post.parentid]);

  while (curr && depth < 4) {
    if (seen.has(curr)) break;
    seen.add(curr);
    depth++;
    curr = parentMap.get(curr);
  }
  return depth;
}

function computePostDepths(posts: ForumPost[]): Map<number, number> {
  const parentMap = new Map<number, number>();
  for (const p of posts) {
    if (p.parentid) parentMap.set(p.id, p.parentid);
  }
  const depths = new Map<number, number>();
  for (const p of posts) {
    depths.set(p.id, getSinglePostDepth(p, parentMap));
  }
  return depths;
}

function NewDiscussionForm({
  submitting,
  onCancel,
  onSubmit,
}: {
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (subject: string, message: string) => void;
}) {
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  function handleSave() {
    if (!subject.trim() || !message.trim()) return;
    onSubmit(subject.trim(), message.trim());
  }

  return (
    <div className="space-y-2.5 rounded-md border border-[#9aa8c2] bg-white p-3.5">
      <p className="text-[0.6875rem] font-extrabold tracking-wide text-[#3b5998] uppercase">
        Topik Diskusi Baru
      </p>
      <input
        type="text"
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        placeholder="Judul / subjek diskusi..."
        className="w-full rounded border border-[#b4bcc8] bg-white px-2.5 py-1.5 text-xs text-[#1c1e21] placeholder-[#5a677d] outline-none focus:border-[#3b5998]"
      />
      <textarea
        rows={4}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Tulis isi pesan diskusi..."
        className="w-full rounded border border-[#b4bcc8] bg-white p-2.5 text-xs text-[#1c1e21] placeholder-[#5a677d] outline-none focus:border-[#3b5998]"
      />
      <div className="flex gap-2">
        <button
          type="button"
          disabled={submitting || !subject.trim() || !message.trim()}
          onClick={handleSave}
          className="fb-blue-btn inline-flex items-center gap-1 px-3.5 py-1.5 text-xs disabled:opacity-50"
        >
          <Send className="h-3 w-3" />
          {submitting ? "Mengirim..." : "Kirim Topik"}
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={onCancel}
          className="fb-silver-btn px-3 py-1.5 text-xs"
        >
          Batal
        </button>
      </div>
    </div>
  );
}

function PostAttachmentsList({
  attachments,
  onOpenAttachment,
}: {
  attachments: ForumPostAttachment[];
  onOpenAttachment: (url: string, filename: string) => void;
}) {
  if (attachments.length === 0) return null;
  return (
    <div className="mt-2.5 space-y-1 border-t border-[#e5eaf1] pt-2">
      {attachments.map((att, idx) => {
        const url = att.fileurl || att.urls?.export || att.urls?.view;
        if (!url) return null;
        return (
          <button
            key={`${att.filename}_${idx}`}
            type="button"
            onClick={() => onOpenAttachment(url, att.filename)}
            className="flex w-full items-center justify-between rounded border border-[#d8dfea] bg-[#f7f9fc] px-2.5 py-1.5 text-left text-[0.6875rem] hover:bg-[#edeff4]"
          >
            <span className="fb-link flex items-center gap-1.5 truncate font-bold">
              <Paperclip className="h-3 w-3 shrink-0" />
              {att.filename}
            </span>
            <span className="shrink-0 text-[#475569]">{formatBytes(att.filesize)}</span>
          </button>
        );
      })}
    </div>
  );
}

function PostReplyBox({
  authorName,
  replyText,
  sendingReply,
  onChangeReplyText,
  onSendReply,
  onCancelReply,
}: {
  authorName: string;
  replyText: string;
  sendingReply: boolean;
  onChangeReplyText: (val: string) => void;
  onSendReply: () => void;
  onCancelReply: () => void;
}) {
  return (
    <div className="mt-3 space-y-2 border-t border-[#d8dfea] pt-2.5">
      <textarea
        rows={3}
        value={replyText}
        onChange={(e) => onChangeReplyText(e.target.value)}
        placeholder={`Balas ${authorName}...`}
        className="w-full rounded border border-[#b4bcc8] bg-white p-2 text-xs text-[#1c1e21] placeholder-[#5a677d] outline-none focus:border-[#3b5998]"
      />
      <div className="flex gap-2">
        <button
          type="button"
          disabled={sendingReply || !replyText.trim()}
          onClick={onSendReply}
          className="fb-blue-btn inline-flex items-center gap-1 px-3 py-1 text-xs disabled:opacity-50"
        >
          <Send className="h-3 w-3" />
          {sendingReply ? "Mengirim..." : "Kirim Balasan"}
        </button>
        <button
          type="button"
          disabled={sendingReply}
          onClick={onCancelReply}
          className="fb-silver-btn px-2.5 py-1 text-xs"
        >
          Batal
        </button>
      </div>
    </div>
  );
}

function ForumPostCard({
  session,
  post,
  depth,
  isReplying,
  replyText,
  sendingReply,
  onStartReply,
  onCancelReply,
  onChangeReplyText,
  onSendReply,
  onOpenWeb,
}: {
  session: Session;
  post: ForumPost;
  depth: number;
  isReplying: boolean;
  replyText: string;
  sendingReply: boolean;
  onStartReply: () => void;
  onCancelReply: () => void;
  onChangeReplyText: (val: string) => void;
  onSendReply: () => void;
  onOpenWeb: (url: string) => void;
  onToast?: (msg: string) => void;
}) {
  const { openPreview } = useFilePreview();
  const authorName = post.author?.fullname || "Pengguna";

  function handleOpenAttachment(url: string, filename: string) {
    openPreview({
      filename,
      fileUrl: url,
      cacheKey: `forum_p${post.id}_${filename}`,
    });
  }

  return (
    <div
      style={{ marginLeft: `${depth * 16}px` }}
      className="rounded-md border border-[#c5cedd] bg-white p-3.5"
    >
      <PostAuthorHeader
        subject={post.subject}
        authorName={authorName}
        timecreated={post.timecreated}
        canReply={post.capabilities?.reply !== false}
        onStartReply={onStartReply}
      />

      <div className="mt-2.5 text-xs">
        <MoodleHtml
          html={post.message}
          baseUrl={session.baseUrl}
          token={session.token}
          onOpenWeb={onOpenWeb}
        />
      </div>

      <PostAttachmentsList
        attachments={post.attachments ?? []}
        onOpenAttachment={(url, name) => void handleOpenAttachment(url, name)}
      />

      {isReplying && (
        <PostReplyBox
          authorName={authorName}
          replyText={replyText}
          sendingReply={sendingReply}
          onChangeReplyText={onChangeReplyText}
          onSendReply={onSendReply}
          onCancelReply={onCancelReply}
        />
      )}
    </div>
  );
}

function PostAuthorHeader({
  subject,
  authorName,
  timecreated,
  canReply,
  onStartReply,
}: {
  subject: string;
  authorName: string;
  timecreated: number;
  canReply: boolean;
  onStartReply: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="text-xs font-bold text-[#1d3566]">{subject}</p>
        <p className="mt-0.5 text-[0.6875rem] text-[#475569]">
          <strong className="text-[#334155]">{authorName}</strong> &middot;{" "}
          {formatDateTime(timecreated)}
        </p>
      </div>
      {canReply && (
        <button
          type="button"
          onClick={onStartReply}
          className="fb-silver-btn inline-flex shrink-0 items-center gap-1 px-2 py-1 text-[0.6875rem]"
        >
          <Reply className="h-3 w-3" />
          Balas
        </button>
      )}
    </div>
  );
}

function DiscussionTitleRow({ discussion }: { discussion: ForumDiscussion }) {
  return (
    <div className="flex items-center gap-1.5">
      {discussion.pinned && <Pin className="h-3.5 w-3.5 shrink-0 text-[#3b5998]" />}
      {discussion.locked && <Lock className="h-3.5 w-3.5 shrink-0 text-[#475569]" />}
      <p className="fb-link truncate text-sm font-bold hover:underline">
        {discussion.subject || discussion.name}
      </p>
    </div>
  );
}

function DiscussionMetaLine({ discussion }: { discussion: ForumDiscussion }) {
  return (
    <p className="mt-1 text-[0.6875rem] text-[#475569]">
      {discussion.userfullname || "Pengguna"} &middot;{" "}
      {formatDateTime(discussion.timemodified || discussion.created || 0)}
    </p>
  );
}

function DiscussionRow({
  discussion,
  onSelect,
}: {
  discussion: ForumDiscussion;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition hover:bg-[#f2f5fa]"
    >
      <div className="min-w-0 flex-1">
        <DiscussionTitleRow discussion={discussion} />
        <p className="mt-0.5 line-clamp-2 text-xs text-[#475569]">
          {stripHtml(discussion.message)}
        </p>
        <DiscussionMetaLine discussion={discussion} />
      </div>
      <span className="shrink-0 rounded border border-[#c3cde0] bg-[#edeff4] px-2 py-0.5 text-[0.6875rem] font-bold text-[#3b5998]">
        {discussion.numreplies} balasan
      </span>
    </button>
  );
}

function ForumDiscussionsList({
  discussions,
  loading,
  error,
  hasMore,
  onSelectDiscussion,
  onLoadMore,
}: {
  discussions: ForumDiscussion[];
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  onSelectDiscussion: (d: ForumDiscussion) => void;
  onLoadMore: () => void;
}) {
  if (loading && discussions.length === 0) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded bg-[#edeff4]" />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div className="rounded border border-[#e0a8a8] bg-[#fff5f5] p-3 text-xs font-bold text-[#a62424]">
        {error}
      </div>
    );
  }
  if (discussions.length === 0) {
    return (
      <div className="rounded-md border border-[#d8dfea] bg-white p-8 text-center text-xs text-[#475569]">
        Belum ada diskusi.
      </div>
    );
  }

  return (
    <>
      <div className="divide-y divide-[#d8dfea] overflow-hidden rounded-md border border-[#c5cedd] bg-white">
        {discussions.map((d) => (
          <DiscussionRow
            key={d.id}
            discussion={d}
            onSelect={() => onSelectDiscussion(d)}
          />
        ))}
      </div>

      {hasMore && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            disabled={loading}
            onClick={onLoadMore}
            className="fb-silver-btn px-4 py-1.5 text-xs disabled:opacity-50"
          >
            {loading ? "Memuat..." : "Muat Lebih Banyak"}
          </button>
        </div>
      )}
    </>
  );
}

function ForumPostsThread({
  session,
  posts,
  loading,
  replyTargetId,
  replyText,
  sendingReply,
  onStartReply,
  onCancelReply,
  onChangeReplyText,
  onSendReply,
  onOpenWeb,
  onToast,
}: {
  session: Session;
  posts: ForumPost[];
  loading: boolean;
  replyTargetId: number | null;
  replyText: string;
  sendingReply: boolean;
  onStartReply: (postId: number) => void;
  onCancelReply: () => void;
  onChangeReplyText: (val: string) => void;
  onSendReply: (post: ForumPost) => void;
  onOpenWeb: (url: string) => void;
  onToast: (msg: string) => void;
}) {
  if (loading) {
    return (
      <div className="space-y-2.5">
        {[1, 2].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded bg-[#edeff4]" />
        ))}
      </div>
    );
  }
  if (posts.length === 0) {
    return (
      <div className="rounded-md border border-[#d8dfea] bg-white p-6 text-center text-xs text-[#475569]">
        Belum ada postingan.
      </div>
    );
  }

  const postDepths = computePostDepths(posts);
  return (
    <div className="space-y-2.5">
      {posts.map((post) => (
        <ForumPostCard
          key={post.id}
          session={session}
          post={post}
          depth={postDepths.get(post.id) ?? 0}
          isReplying={replyTargetId === post.id}
          replyText={replyText}
          sendingReply={sendingReply}
          onStartReply={() => onStartReply(post.id)}
          onCancelReply={onCancelReply}
          onChangeReplyText={onChangeReplyText}
          onSendReply={() => onSendReply(post)}
          onOpenWeb={onOpenWeb}
          onToast={onToast}
        />
      ))}
    </div>
  );
}

function ForumModalHeader({
  modName,
  forumType,
  discussionCount,
  activeDiscussion,
  postCount,
  onBack,
  onClose,
}: {
  modName: string;
  forumType?: string;
  discussionCount: number;
  activeDiscussion: ForumDiscussion | null;
  postCount: number;
  onBack: () => void;
  onClose: () => void;
}) {
  const title = activeDiscussion
    ? activeDiscussion.subject || activeDiscussion.name
    : modName;
  const subtitle = activeDiscussion
    ? `${postCount} postingan`
    : forumType === "news"
      ? `${discussionCount} pengumuman`
      : `${discussionCount} topik`;

  return (
    <div className="fb-navbar flex items-start justify-between gap-3 px-4 py-3 text-white">
      <div className="flex min-w-0 items-center gap-2.5">
        {activeDiscussion ? (
          <button
            type="button"
            onClick={onBack}
            title="Kembali ke daftar topik"
            aria-label="Kembali ke daftar topik"
            className="fb-nav-btn inline-flex shrink-0 items-center justify-center p-1"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
          </button>
        ) : (
          <MessageSquare className="h-4 w-4 shrink-0 text-blue-100" />
        )}
        <div className="min-w-0">
          <h2 className="truncate text-sm font-bold text-white drop-shadow-[0_-1px_0_rgba(0,0,0,0.5)]">
            {title}
          </h2>
          <p className="text-[0.6875rem] text-blue-100">{subtitle}</p>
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
  );
}

function ForumModalFooter({
  fallbackWebUrl,
  onOpenWeb,
  onClose,
}: {
  fallbackWebUrl: string;
  onOpenWeb: (url: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="fb-silver-bar flex items-center justify-between border-t border-[#c5cedd] px-4 py-2.5">
      <button
        type="button"
        onClick={() => onOpenWeb(fallbackWebUrl)}
        className="fb-link inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
      >
        <ExternalLink className="h-3.5 w-3.5" />
        Buka di Web
      </button>
      <button type="button" onClick={onClose} className="fb-silver-btn px-3.5 py-1 text-xs">
        Tutup
      </button>
    </div>
  );
}

async function resolveCourseForum(
  session: Session,
  courseId: number,
  mod: CourseModule
): Promise<{ forum: CourseForum | null; forumId?: number }> {
  const forums = await getCourseForums(session, { courseId });
  const found =
    forums.find((f) => f.cmid === mod.id || (mod.instance && f.id === mod.instance)) ??
    null;
  return { forum: found, forumId: found?.id ?? mod.instance };
}

export function ForumModal({
  session,
  courseId,
  mod,
  initialDiscussionId,
  onClose,
  onOpenWeb,
  onToast,
  onViewed,
}: ForumModalProps) {
  const [forum, setForum] = useState<CourseForum | null>(null);
  const [discussions, setDiscussions] = useState<ForumDiscussion[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [showNewForm, setShowNewForm] = useState(false);
  const [creatingDiscussion, setCreatingDiscussion] = useState(false);

  const [activeDiscussion, setActiveDiscussion] = useState<ForumDiscussion | null>(null);
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [replyTargetId, setReplyTargetId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  const fallbackWebUrl = activeDiscussion
    ? `${session.baseUrl}/mod/forum/discuss.php?d=${getDiscussionId(activeDiscussion)}`
    : mod.url || `${session.baseUrl}/mod/forum/view.php?id=${mod.id}`;

  async function fetchDiscussionsPage(
    forumId: number,
    nextPage: number,
    append: boolean
  ): Promise<ForumDiscussion[]> {
    setLoadingList(true);
    setListError(null);
    try {
      const batch = await getForumDiscussions(session, {
        forumId,
        page: nextPage,
        perpage: PAGE_SIZE,
      });
      setDiscussions((prev) => (append ? [...prev, ...batch] : batch));
      setPage(nextPage);
      setHasMore(batch.length >= PAGE_SIZE);
      return batch;
    } catch (err) {
      setListError(err instanceof Error ? err.message : String(err));
      return [];
    } finally {
      setLoadingList(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function init() {
      setLoadingList(true);
      setListError(null);
      try {
        const resolved = await resolveCourseForum(session, courseId, mod);
        if (cancelled) return;
        setForum(resolved.forum);
        if (!resolved.forumId) {
          setListError("Forum tidak ditemukan.");
          setLoadingList(false);
          return;
        }
        void logActivityView(session, { kind: "forum", forumId: resolved.forumId }).then(
          () => onViewed?.()
        );
        const batch = await fetchDiscussionsPage(resolved.forumId, 0, false);
        if (cancelled || !initialDiscussionId) return;
        const matched = batch.find((d) => getDiscussionId(d) === initialDiscussionId);
        const targetDisc: ForumDiscussion = matched ?? {
          id: initialDiscussionId,
          discussion: initialDiscussionId,
          name: mod.name,
          subject: mod.name,
          message: "",
          timemodified: Math.floor(Date.now() / 1000),
          numreplies: 0,
        };
        await handleOpenDiscussion(targetDisc);
      } catch (err) {
        if (!cancelled) {
          setListError(err instanceof Error ? err.message : String(err));
          setLoadingList(false);
        }
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, mod.id, initialDiscussionId]);

  async function handleOpenDiscussion(disc: ForumDiscussion) {
    const discId = getDiscussionId(disc);
    setActiveDiscussion(disc);
    setReplyTargetId(null);
    setReplyText("");
    setLoadingPosts(true);
    try {
      const list = await getDiscussionPosts(session, { discussionId: discId });
      setPosts(list);
      void logActivityView(session, { kind: "discussion", discussionId: discId }).then(
        () => onViewed?.()
      );
    } catch (err) {
      onToast(`Gagal memuat diskusi: ${err instanceof Error ? err.message : String(err)}`);
      setPosts([]);
    } finally {
      setLoadingPosts(false);
    }
  }

  async function handleCreateDiscussion(subject: string, message: string) {
    const forumId = forum?.id ?? mod.instance;
    if (!forumId) return;
    setCreatingDiscussion(true);
    try {
      await submitForumPost(session, {
        mode: "discussion",
        forumId,
        subject,
        messageHtml: escapeHtmlParagraphs(message),
      });
      setShowNewForm(false);
      onToast("Topik diskusi berhasil dibuat!");
      await fetchDiscussionsPage(forumId, 0, false);
    } catch (err) {
      onToast(`Gagal membuat topik: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setCreatingDiscussion(false);
    }
  }

  async function handleSendReply(post: ForumPost) {
    if (!replyText.trim() || !activeDiscussion) return;
    setSendingReply(true);
    try {
      const subject = formatReplySubject(post.subject);
      await submitForumPost(session, {
        mode: "reply",
        postId: post.id,
        subject,
        messageHtml: escapeHtmlParagraphs(replyText.trim()),
      });
      setReplyTargetId(null);
      setReplyText("");
      onToast("Balasan terkirim!");
      const updated = await getDiscussionPosts(session, {
        discussionId: getDiscussionId(activeDiscussion),
      });
      setPosts(updated);
    } catch (err) {
      onToast(`Gagal mengirim balasan: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSendingReply(false);
    }
  }

  const canCreate = forum?.cancreatediscussions !== false && forum?.type !== "news";
  const forumIntro = forum?.intro || mod.description || "";
  const activeForumId = forum?.id ?? mod.instance;

  useBackHandler({
    enabled: Boolean(activeDiscussion),
    onBack: () => {
      setActiveDiscussion(null);
      setPosts([]);
    },
  });

  return (
    <ModalShell
      onClose={onClose}
      backdropClassName="safe-top fixed inset-0 z-50 flex items-end justify-center bg-[#1a253b]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      panelClassName="safe-bottom flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-lg border border-[#1d315c] bg-white text-[#1c1e21] shadow-2xl sm:rounded-lg"
    >
        <ForumModalHeader
          modName={mod.name}
          forumType={forum?.type}
          discussionCount={discussions.length}
          activeDiscussion={activeDiscussion}
          postCount={posts.length}
          onBack={() => {
            setActiveDiscussion(null);
            setPosts([]);
          }}
          onClose={onClose}
        />

        <div className="flex-1 space-y-3 overflow-y-auto overscroll-y-contain bg-[#f7f9fc] px-4 py-4">
          {!activeDiscussion ? (
            <>
              {stripHtml(forumIntro) && (
                <div className="rounded-md border border-[#d8dfea] bg-white p-3 text-xs">
                  <MoodleHtml
                    html={forumIntro}
                    baseUrl={session.baseUrl}
                    token={session.token}
                    onOpenWeb={onOpenWeb}
                  />
                </div>
              )}

              {canCreate && !showNewForm && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowNewForm(true)}
                    className="fb-blue-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Topik Baru
                  </button>
                </div>
              )}

              {showNewForm && (
                <NewDiscussionForm
                  submitting={creatingDiscussion}
                  onCancel={() => setShowNewForm(false)}
                  onSubmit={(s, m) => void handleCreateDiscussion(s, m)}
                />
              )}

              <ForumDiscussionsList
                discussions={discussions}
                loading={loadingList}
                error={listError}
                hasMore={hasMore && Boolean(activeForumId)}
                onSelectDiscussion={(d) => void handleOpenDiscussion(d)}
                onLoadMore={() => {
                  if (activeForumId) void fetchDiscussionsPage(activeForumId, page + 1, true);
                }}
              />
            </>
          ) : (
            <ForumPostsThread
              session={session}
              posts={posts}
              loading={loadingPosts}
              replyTargetId={replyTargetId}
              replyText={replyText}
              sendingReply={sendingReply}
              onStartReply={(id) => {
                setReplyTargetId(id);
                setReplyText("");
              }}
              onCancelReply={() => {
                setReplyTargetId(null);
                setReplyText("");
              }}
              onChangeReplyText={setReplyText}
              onSendReply={(post) => void handleSendReply(post)}
              onOpenWeb={onOpenWeb}
              onToast={onToast}
            />
          )}
        </div>

        <ForumModalFooter
          fallbackWebUrl={fallbackWebUrl}
          onOpenWeb={onOpenWeb}
          onClose={onClose}
        />
    </ModalShell>
  );
}
