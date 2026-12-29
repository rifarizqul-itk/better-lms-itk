// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Loader2,
  MessageSquare,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Send,
  Users,
} from "lucide-react";
import { EASE_ORGANIC } from "@/components/MotionPrimitives";
import { useBackHandler } from "@/lib/backNavigation";
import {
  getConversationMessages,
  getConversations,
  getUserContacts,
  markConversationRead,
  searchMessageContacts,
  sendConversationMessage,
  sendInstantMessage,
} from "@/lib/moodleSocial";
import type {
  ConversationMessage,
  MessageContact,
  MoodleConversation,
  Session,
} from "@/lib/types";
import { cn, formatDateTime, stripHtml } from "@/lib/utils";

interface MessagesViewProps {
  session: Session;
  onToast: (msg: string) => void;
  onUnreadChanged?: () => void;
}

function getConversationTitle(conv: MoodleConversation, selfId: number): string {
  if (conv.name && conv.name.trim()) return conv.name;
  const other = conv.members.find((m) => m.id !== selfId) ?? conv.members[0];
  return other?.fullname || `Percakapan #${conv.id}`;
}

function ConversationListItem({
  conv,
  selfId,
  active,
  onSelect,
}: {
  conv: MoodleConversation;
  selfId: number;
  active: boolean;
  onSelect: () => void;
}) {
  const title = getConversationTitle(conv, selfId);
  const lastMsg = conv.messages[0];
  const preview = lastMsg ? stripHtml(lastMsg.text).slice(0, 80) : "Belum ada pesan";
  const unread = conv.unreadcount ?? (conv.isread ? 0 : 1);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "fb-row-interactive flex w-full items-start justify-between gap-2 px-3.5 py-2.5 text-left",
        active && "bg-[#e7eef9] hover:bg-[#e1eaf8]"
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {conv.membercount > 2 && <Users className="h-3.5 w-3.5 shrink-0 text-[#3b5998]" />}
          <p className="truncate text-xs font-bold text-[#1a305e]">{title}</p>
        </div>
        <p className="mt-0.5 truncate text-[0.6875rem] text-[#475569]">{preview}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {lastMsg && (
          <span className="text-[0.625rem] text-[#475569]">
            {formatDateTime(lastMsg.timecreated)}
          </span>
        )}
        {unread > 0 && (
          <span className="fb-red-badge flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[0.625rem]">
            {unread}
          </span>
        )}
      </div>
    </button>
  );
}

function ComposeRecipientBox({
  contact,
  composeText,
  sending,
  onChangeText,
  onSend,
}: {
  contact: MessageContact;
  composeText: string;
  sending: boolean;
  onChangeText: (v: string) => void;
  onSend: () => void;
}) {
  return (
    <div className="space-y-2 rounded border border-[#8b9dc3] bg-[#edf2fa] p-3">
      <p className="text-xs font-bold text-[#1a305e]">Kepada: {contact.fullname}</p>
      <div className="flex gap-2">
        <input
          type="text"
          value={composeText}
          onChange={(e) => onChangeText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onSend();
          }}
          placeholder="Tulis pesan..."
          className="flex-1 rounded border border-[#b4bcc8] bg-white px-2.5 py-1.5 text-xs text-[#1c1e21] outline-none"
        />
        <button
          type="button"
          disabled={sending || !composeText.trim()}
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

function ContactResultsList({
  searching,
  contacts,
  selectedId,
  onSelectContact,
}: {
  searching: boolean;
  contacts: MessageContact[];
  selectedId?: number;
  onSelectContact: (c: MessageContact) => void;
}) {
  if (searching) {
    return (
      <div className="flex items-center justify-center gap-2 py-6 text-xs text-[#475569]">
        <Loader2 className="h-4 w-4 animate-spin text-[#3b5998]" />
        Mencari kontak...
      </div>
    );
  }
  if (contacts.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-[#475569]">
        Kontak tidak ditemukan.
      </p>
    );
  }
  return (
    <div className="divide-y divide-[#d8dfea] rounded border border-[#d8dfea] bg-white">
      {contacts.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onSelectContact(c)}
          className={cn(
            "flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[#f7f9fc]",
            selectedId === c.id && "bg-[#e7eef9]"
          )}
        >
          <span className="font-bold text-[#1c1e21]">{c.fullname}</span>
          {selectedId === c.id && (
            <span className="text-[0.6875rem] font-semibold text-[#3b5998]">Dipilih</span>
          )}
        </button>
      ))}
    </div>
  );
}

function ContactSearchPanel({
  contacts,
  searchQuery,
  searching,
  selectedContact,
  composeText,
  sending,
  onChangeQuery,
  onSearch,
  onSelectContact,
  onChangeText,
  onSend,
  onClose,
}: {
  contacts: MessageContact[];
  searchQuery: string;
  searching: boolean;
  selectedContact: MessageContact | null;
  composeText: string;
  sending: boolean;
  onChangeQuery: (v: string) => void;
  onSearch: () => void;
  onSelectContact: (c: MessageContact) => void;
  onChangeText: (v: string) => void;
  onSend: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fb-panel overflow-hidden">
      <div className="fb-section-header flex items-center justify-between px-3.5 py-2 text-xs">
        <span>Pesan Baru</span>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex shrink-0 items-center gap-1 text-[0.6875rem] font-bold text-[#3b5998] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
          Kembali
        </button>
      </div>

      <div className="space-y-3 p-3.5">
        <div className="flex gap-2">
          <div className="fb-search-pill flex flex-1 items-center gap-2 px-3 py-1.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#8995a8]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onChangeQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onSearch();
              }}
              placeholder="Cari nama dosen atau mahasiswa..."
              className="w-full bg-transparent text-xs text-[#1c1e21] placeholder-[#5a677d] outline-none"
            />
          </div>
          <button type="button" onClick={onSearch} className="fb-blue-btn px-3 py-1.5 text-xs">
            Cari
          </button>
        </div>

        {selectedContact && (
          <ComposeRecipientBox
            contact={selectedContact}
            composeText={composeText}
            sending={sending}
            onChangeText={onChangeText}
            onSend={onSend}
          />
        )}

        <ContactResultsList
          searching={searching}
          contacts={contacts}
          selectedId={selectedContact?.id}
          onSelectContact={onSelectContact}
        />
      </div>
    </div>
  );
}

function ThreadPane({
  conversation,
  selfId,
  messages,
  loadingMessages,
  replyText,
  sending,
  onBackMobile,
  onChangeReply,
  onSendReply,
}: {
  conversation: MoodleConversation;
  selfId: number;
  messages: ConversationMessage[];
  loadingMessages: boolean;
  replyText: string;
  sending: boolean;
  onBackMobile: () => void;
  onChangeReply: (v: string) => void;
  onSendReply: () => void;
}) {
  const title = getConversationTitle(conversation, selfId);

  return (
    <div className="flex h-[min(540px,calc(100dvh-8.5rem))] min-h-[210px] flex-col bg-white md:h-[min(540px,calc(100dvh-12.5rem))] md:min-h-[340px]">
      <ThreadHeader title={title} onBackMobile={onBackMobile} />
      <ThreadMessagesList loadingMessages={loadingMessages} messages={messages} selfId={selfId} />
      <ThreadReplyBar
        replyText={replyText}
        sending={sending}
        onChangeReply={onChangeReply}
        onSendReply={onSendReply}
      />
    </div>
  );
}

function ThreadHeader({
  title,
  onBackMobile,
}: {
  title: string;
  onBackMobile: () => void;
}) {
  return (
    <div className="flex items-center gap-2 border-b border-[#d8dfea] bg-[#f4f6fa] px-3.5 py-2.5">
      <button
        type="button"
        onClick={onBackMobile}
        className="fb-silver-btn inline-flex items-center justify-center p-1 md:hidden"
        aria-label="Kembali"
      >
        <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
      </button>
      <p className="truncate text-xs font-bold text-[#1a305e]">{title}</p>
    </div>
  );
}

function ThreadReplyBar({
  replyText,
  sending,
  onChangeReply,
  onSendReply,
}: {
  replyText: string;
  sending: boolean;
  onChangeReply: (v: string) => void;
  onSendReply: () => void;
}) {
  return (
    <div className="flex gap-2 border-t border-[#d8dfea] bg-white p-2.5">
      <input
        type="text"
        value={replyText}
        onChange={(e) => onChangeReply(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) onSendReply();
        }}
        placeholder="Tulis balasan..."
        className="flex-1 rounded border border-[#b4bcc8] bg-white px-3 py-1.5 text-xs text-[#1c1e21] outline-none focus:border-[#3b5998]"
      />
      <button
        type="button"
        disabled={sending || !replyText.trim()}
        onClick={onSendReply}
        className="fb-blue-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs disabled:opacity-60"
      >
        {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
        Kirim
      </button>
    </div>
  );
}

function MessageBubble({ message, isMine }: { message: ConversationMessage; isMine: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.18, ease: EASE_ORGANIC }}
      className={cn("flex flex-col", isMine ? "items-end" : "items-start")}
    >
      <div
        className={cn(
          "max-w-[82%] px-3.5 py-2 text-xs leading-relaxed whitespace-pre-wrap",
          isMine ? "fb-chat-bubble-mine" : "fb-chat-bubble-other"
        )}
      >
        {stripHtml(message.text)}
      </div>
      <span className="mt-0.5 text-[0.625rem] text-[#475569]">
        {formatDateTime(message.timecreated)}
      </span>
    </motion.div>
  );
}

function ThreadMessagesList({
  loadingMessages,
  messages,
  selfId,
}: {
  loadingMessages: boolean;
  messages: ConversationMessage[];
  selfId: number;
}) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!loadingMessages && messages.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [loadingMessages, messages.length]);

  return (
    <div
      data-ptr-ignore="true"
      className="flex-1 space-y-2.5 overflow-y-auto overscroll-y-contain bg-[#f7f9fc] p-3.5"
    >
      {loadingMessages ? (
        <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#475569]">
          <Loader2 className="h-4 w-4 animate-spin text-[#3b5998]" />
          Memuat pesan...
        </div>
      ) : messages.length === 0 ? (
        <p className="py-10 text-center text-xs text-[#475569]">Belum ada pesan.</p>
      ) : (
        <>
          {messages.map((m) => (
            <MessageBubble key={m.id} message={m} isMine={m.useridfrom === selfId} />
          ))}
          <div ref={bottomRef} />
        </>
      )}
    </div>
  );
}

function isSameMessageList(
  prev: ConversationMessage[],
  next: ConversationMessage[]
): boolean {
  if (prev.length !== next.length) return false;
  return prev[prev.length - 1]?.id === next[next.length - 1]?.id;
}

function fetchFreshConversationMessages(spec: {
  session: Session;
  conversationId: number;
  onLoaded: (fresh: ConversationMessage[]) => void;
}): void {
  if (document.visibilityState !== "visible") return;
  void getConversationMessages(spec.session, {
    conversationId: spec.conversationId,
    limitNum: 50,
  })
    .then(spec.onLoaded)
    .catch(() => undefined);
}

function useConversationAutoRefresh(spec: {
  session: Session;
  conversationId?: number;
  onMessages: (next: ConversationMessage[]) => void;
}) {
  const onMessagesRef = useRef(spec.onMessages);
  onMessagesRef.current = spec.onMessages;

  useEffect(() => {
    const convId = spec.conversationId;
    if (!convId) return;
    let active = true;
    const timer = window.setInterval(() => {
      fetchFreshConversationMessages({
        session: spec.session,
        conversationId: convId,
        onLoaded: (fresh) => {
          if (active) onMessagesRef.current(fresh);
        },
      });
    }, 12000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [spec.session, spec.conversationId]);
}

function useMessagesBackNavigation(opts: {
  composeMode: boolean;
  hasSelectedConv: boolean;
  onCloseCompose: () => void;
  onClearSelected: () => void;
}) {
  useBackHandler({
    enabled: opts.composeMode,
    onBack: opts.onCloseCompose,
  });
  useBackHandler({
    enabled: !opts.composeMode && opts.hasSelectedConv,
    onBack: opts.onClearSelected,
  });
}

export function MessagesView({
  session,
  onToast,
  onUnreadChanged,
}: MessagesViewProps) {
  const [conversations, setConversations] = useState<MoodleConversation[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selectedConv, setSelectedConv] = useState<MoodleConversation | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);

  const [composeMode, setComposeMode] = useState(false);
  const [contacts, setContacts] = useState<MessageContact[]>([]);
  const [contactQuery, setContactQuery] = useState("");
  const [searchingContacts, setSearchingContacts] = useState(false);
  const [selectedContact, setSelectedContact] = useState<MessageContact | null>(null);
  const [composeText, setComposeText] = useState("");

  useMessagesBackNavigation({
    composeMode,
    hasSelectedConv: Boolean(selectedConv),
    onCloseCompose: () => setComposeMode(false),
    onClearSelected: () => setSelectedConv(null),
  });

  const loadInbox = useCallback(async () => {
    setLoadingList(true);
    try {
      const list = await getConversations(session, { limitFrom: 0, limitNum: 30 });
      setConversations(list);
    } catch (err) {
      onToast(`Gagal memuat pesan: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoadingList(false);
    }
  }, [session, onToast]);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  useConversationAutoRefresh({
    session,
    conversationId: selectedConv?.id,
    onMessages: (fresh) =>
      setMessages((prev) => (isSameMessageList(prev, fresh) ? prev : fresh)),
  });

  async function handleSelectConversation(conv: MoodleConversation) {
    setSelectedConv(conv);
    setLoadingMsgs(true);
    try {
      const msgs = await getConversationMessages(session, {
        conversationId: conv.id,
        limitNum: 50,
      });
      setMessages(msgs);
      if (!conv.isread || (conv.unreadcount ?? 0) > 0) {
        await markConversationRead(session, conv.id).catch(() => undefined);
        setConversations((prev) =>
          prev.map((c) =>
            c.id === conv.id ? { ...c, isread: true, unreadcount: 0 } : c
          )
        );
        onUnreadChanged?.();
      }
    } catch (err) {
      onToast(`Gagal memuat isi pesan: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoadingMsgs(false);
    }
  }

  async function handleSendReply() {
    if (!selectedConv || !replyText.trim()) return;
    setSending(true);
    try {
      const sent = await sendConversationMessage(session, {
        conversationId: selectedConv.id,
        text: replyText.trim(),
      });
      setReplyText("");
      if (sent) {
        setMessages((prev) => [...prev, sent]);
      } else {
        const refreshed = await getConversationMessages(session, {
          conversationId: selectedConv.id,
          limitNum: 50,
        });
        setMessages(refreshed);
      }
      void loadInbox();
    } catch (err) {
      onToast(`Gagal mengirim pesan: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSending(false);
    }
  }

  async function handleOpenCompose() {
    setComposeMode(true);
    setSelectedContact(null);
    setComposeText("");
    setSearchingContacts(true);
    try {
      const list = await getUserContacts(session);
      setContacts(list);
    } catch {
      setContacts([]);
    } finally {
      setSearchingContacts(false);
    }
  }

  async function handleSearchContacts() {
    if (!contactQuery.trim()) return;
    setSearchingContacts(true);
    try {
      const list = await searchMessageContacts(session, contactQuery);
      setContacts(list);
    } catch (err) {
      onToast(`Gagal mencari kontak: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSearchingContacts(false);
    }
  }

  async function handleSendNewMessage() {
    if (!selectedContact || !composeText.trim()) return;
    setSending(true);
    try {
      await sendInstantMessage(session, {
        toUserId: selectedContact.id,
        text: composeText.trim(),
      });
      onToast(`Pesan terkirim ke ${selectedContact.fullname}`);
      setComposeMode(false);
      setComposeText("");
      await loadInbox();
    } catch (err) {
      onToast(`Gagal mengirim pesan: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSending(false);
    }
  }

  if (composeMode) {
    return (
      <ContactSearchPanel
        contacts={contacts}
        searchQuery={contactQuery}
        searching={searchingContacts}
        selectedContact={selectedContact}
        composeText={composeText}
        sending={sending}
        onChangeQuery={setContactQuery}
        onSearch={() => void handleSearchContacts()}
        onSelectContact={setSelectedContact}
        onChangeText={setComposeText}
        onSend={() => void handleSendNewMessage()}
        onClose={() => setComposeMode(false)}
      />
    );
  }

  return (
    <div className="fb-panel overflow-hidden">
      <div className="fb-section-header flex items-center justify-between gap-2 px-3.5 py-2 text-xs">
        <span>Pesan ({conversations.length})</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleOpenCompose()}
            className="fb-blue-btn inline-flex items-center gap-1 px-2.5 py-1 text-[0.6875rem]"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            Pesan Baru
          </button>
          <button
            type="button"
            onClick={() => void loadInbox()}
            className="fb-silver-btn inline-flex items-center justify-center p-1"
            title="Muat ulang pesan"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loadingList && "animate-spin")} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y divide-[#d8dfea] md:grid-cols-12 md:divide-x md:divide-y-0">
        <div
          data-ptr-ignore="true"
          className={cn(
            "max-h-[min(540px,calc(100dvh-11.5rem))] divide-y divide-[#d8dfea] overflow-y-auto overscroll-y-contain md:col-span-5",
            selectedConv && "hidden md:block"
          )}
        >
          {loadingList && conversations.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-[#475569]">
              <Loader2 className="h-4 w-4 animate-spin text-[#3b5998]" />
              Memuat percakapan...
            </div>
          ) : conversations.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#475569]">
              Belum ada percakapan.
            </p>
          ) : (
            conversations.map((conv) => (
              <ConversationListItem
                key={conv.id}
                conv={conv}
                selfId={session.userid}
                active={selectedConv?.id === conv.id}
                onSelect={() => void handleSelectConversation(conv)}
              />
            ))
          )}
        </div>

        <div className={cn("md:col-span-7", !selectedConv && "hidden md:block")}>
          {selectedConv ? (
            <ThreadPane
              conversation={selectedConv}
              selfId={session.userid}
              messages={messages}
              loadingMessages={loadingMsgs}
              replyText={replyText}
              sending={sending}
              onBackMobile={() => setSelectedConv(null)}
              onChangeReply={setReplyText}
              onSendReply={() => void handleSendReply()}
            />
          ) : (
            <div className="flex h-[min(540px,calc(100dvh-12.5rem))] min-h-[340px] flex-col items-center justify-center gap-2 bg-[#f9fafc] p-6 text-center text-xs text-[#475569]">
              <MessageSquare className="h-6 w-6 text-[#8b9dc3]" />
              <span>Pilih percakapan</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
