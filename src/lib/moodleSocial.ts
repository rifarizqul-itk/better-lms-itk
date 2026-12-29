// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { moodleCall } from "./moodle";
import { stripHtml } from "./utils";
import type {
  CalendarMonthView,
  ConversationMessage,
  MessageContact,
  MonthlyCalendarEvent,
  MoodleConversation,
  Session,
} from "./types";

// ─── Direct Messaging (core_message) ────────────────────────────────────────

export async function getConversations(
  session: Session,
  req?: { limitFrom?: number; limitNum?: number }
): Promise<MoodleConversation[]> {
  const res = await moodleCall<{ conversations?: MoodleConversation[] }>(
    session,
    "core_message_get_conversations",
    {
      userid: session.userid,
      limitfrom: req?.limitFrom ?? 0,
      limitnum: req?.limitNum ?? 30,
      mergeself: 1,
    }
  );
  return res?.conversations ?? [];
}

export async function getConversationMessages(
  session: Session,
  req: { conversationId: number; limitFrom?: number; limitNum?: number }
): Promise<ConversationMessage[]> {
  const res = await moodleCall<{ messages?: ConversationMessage[] }>(
    session,
    "core_message_get_conversation_messages",
    {
      currentuserid: session.userid,
      convid: req.conversationId,
      limitfrom: req.limitFrom ?? 0,
      limitnum: req.limitNum ?? 50,
      newest: 1,
    }
  );
  return (res?.messages ?? []).slice().reverse();
}

function isPostCommitProcessorError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("force_process_messages");
}

function isRecentMatchingMessage(
  msg: ConversationMessage,
  senderId: number,
  expectedText: string
): boolean {
  const nowSec = Math.floor(Date.now() / 1000);
  const withinWindow = Math.abs(nowSec - msg.timecreated) <= 120;
  const sameText = stripHtml(msg.text).trim() === expectedText.trim();
  return msg.useridfrom === senderId && withinWindow && sameText;
}

async function recoverSentConversationMessage(
  session: Session,
  conversationId: number,
  expectedText: string
): Promise<ConversationMessage | null> {
  const recent = await getConversationMessages(session, {
    conversationId,
    limitNum: 5,
  });
  for (let i = recent.length - 1; i >= 0; i--) {
    if (isRecentMatchingMessage(recent[i], session.userid, expectedText)) {
      return recent[i];
    }
  }
  return null;
}

async function verifyInstantMessageDelivered(
  session: Session,
  toUserId: number,
  expectedText: string
): Promise<boolean> {
  const convs = await getConversations(session, { limitNum: 10 });
  const target = convs.find((c) =>
    (c.members ?? []).some((m) => m.id === toUserId)
  );
  if (!target) return false;
  const recovered = await recoverSentConversationMessage(
    session,
    target.id,
    expectedText
  );
  return recovered !== null;
}

export async function sendConversationMessage(
  session: Session,
  req: { conversationId: number; text: string }
): Promise<ConversationMessage | null> {
  try {
    const res = await moodleCall<ConversationMessage[]>(
      session,
      "core_message_send_messages_to_conversation",
      {
        conversationid: req.conversationId,
        "messages[0][text]": req.text,
        "messages[0][textformat]": 0,
      }
    );
    return Array.isArray(res) && res.length > 0 ? res[0] : null;
  } catch (err) {
    if (!isPostCommitProcessorError(err)) throw err;
    const recovered = await recoverSentConversationMessage(
      session,
      req.conversationId,
      req.text
    );
    if (recovered) return recovered;
    throw err;
  }
}

export async function sendInstantMessage(
  session: Session,
  req: { toUserId: number; text: string }
): Promise<void> {
  try {
    await moodleCall(session, "core_message_send_instant_messages", {
      "messages[0][touserid]": req.toUserId,
      "messages[0][text]": req.text,
      "messages[0][textformat]": 0,
    });
  } catch (err) {
    if (!isPostCommitProcessorError(err)) throw err;
    const delivered = await verifyInstantMessageDelivered(
      session,
      req.toUserId,
      req.text
    );
    if (!delivered) throw err;
  }
}

export async function markConversationRead(
  session: Session,
  conversationId: number
): Promise<void> {
  await moodleCall(session, "core_message_mark_all_conversation_messages_as_read", {
    userid: session.userid,
    conversationid: conversationId,
  });
}

export async function getUnreadConversationsCount(
  session: Session
): Promise<number> {
  const res = await moodleCall<number>(
    session,
    "core_message_get_unread_conversations_count",
    { useridto: session.userid }
  );
  return typeof res === "number" ? res : 0;
}

async function fetchContactList(
  session: Session,
  wsfunction: string,
  params: Record<string, string | number>
): Promise<MessageContact[]> {
  const res = await moodleCall<MessageContact[]>(session, wsfunction, params);
  return Array.isArray(res) ? res : [];
}

export async function getUserContacts(
  session: Session
): Promise<MessageContact[]> {
  return fetchContactList(session, "core_message_get_user_contacts", {
    userid: session.userid,
    limitfrom: 0,
    limitnum: 50,
  });
}

export async function searchMessageContacts(
  session: Session,
  searchText: string
): Promise<MessageContact[]> {
  return fetchContactList(session, "core_message_search_contacts", {
    searchtext: searchText.trim(),
    onlymycourses: 0,
  });
}

// ─── Full Academic Calendar (core_calendar) ─────────────────────────────────

export async function getCalendarMonthView(
  session: Session,
  req: { year: number; month: number; courseId?: number }
): Promise<CalendarMonthView> {
  const params: Record<string, string | number> = {
    year: req.year,
    month: req.month,
  };
  if (req.courseId && req.courseId > 0) {
    params.courseid = req.courseId;
  }
  return moodleCall<CalendarMonthView>(
    session,
    "core_calendar_get_calendar_monthly_view",
    params
  );
}

export async function getCalendarDayView(
  session: Session,
  req: { year: number; month: number; day: number }
): Promise<MonthlyCalendarEvent[]> {
  const res = await moodleCall<{ events?: MonthlyCalendarEvent[] }>(
    session,
    "core_calendar_get_calendar_day_view",
    { year: req.year, month: req.month, day: req.day }
  );
  return res?.events ?? [];
}

export async function createPersonalCalendarEvent(
  session: Session,
  req: {
    name: string;
    description?: string;
    timestart: number;
    timeduration?: number;
  }
): Promise<void> {
  await moodleCall(session, "core_calendar_create_calendar_events", {
    "events[0][name]": req.name,
    "events[0][description]": req.description ?? "",
    "events[0][format]": 1,
    "events[0][eventtype]": "user",
    "events[0][timestart]": req.timestart,
    "events[0][timeduration]": req.timeduration ?? 0,
  });
}

export async function deletePersonalCalendarEvent(
  session: Session,
  eventId: number
): Promise<void> {
  await moodleCall(session, "core_calendar_delete_calendar_events", {
    "events[0][eventid]": eventId,
    "events[0][repeat]": 0,
  });
}
