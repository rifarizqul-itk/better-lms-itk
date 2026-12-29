// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import type { MonthlyCalendarEvent } from "@/lib/types";
import { buildMonthlyCalendarView } from "../mockData/socialData";
import { allocateSimId, type SimMockState } from "../mockData/stateStore";
import type { RpcHandler, RpcParams } from "./moodleAcademicHandlers";

function numParam(params: RpcParams, key: string, fallback = 0): number {
  const n = Number(params[key]);
  return Number.isFinite(n) ? n : fallback;
}

function collectMonthlyEvents(
  state: SimMockState,
  courseId?: number
): MonthlyCalendarEvent[] {
  const fromUpcoming: MonthlyCalendarEvent[] = state.upcomingEvents.map((ev) => ({
    id: ev.id,
    name: ev.name,
    description: ev.description,
    eventtype: "due",
    modulename: ev.modulename,
    instance: ev.instance,
    timestart: ev.timestart,
    url: ev.url,
    viewurl: ev.url,
    canedit: false,
    candelete: false,
    course: ev.course,
  }));

  const merged = [...fromUpcoming, ...state.personalCalendarEvents];
  if (courseId && courseId > 0) {
    return merged.filter((e) => e.course?.id === courseId);
  }
  return merged;
}

function handleSendConvMessage(params: RpcParams, state: SimMockState) {
  const convId = numParam(params, "conversationid");
  const text = params["messages[0][text]"] ?? "";
  const conv = state.conversations.find((c) => c.id === convId);
  const newMsg = {
    id: allocateSimId(),
    useridfrom: state.siteInfo.userid,
    text,
    timecreated: Math.floor(Date.now() / 1000),
  };
  if (conv) {
    conv.messages.push(newMsg);
    conv.isread = true;
    conv.unreadcount = 0;
  }
  return [newMsg];
}

function handleSendInstantMessage(params: RpcParams, state: SimMockState) {
  const toUserId = numParam(params, "messages[0][touserid]");
  const text = params["messages[0][text]"] ?? "";
  const nowSec = Math.floor(Date.now() / 1000);
  const newMsg = { id: allocateSimId(), useridfrom: state.siteInfo.userid, text, timecreated: nowSec };

  let conv = state.conversations.find((c) => c.members.some((m) => m.id === toUserId));
  if (!conv) {
    const contact = state.contacts.find((c) => c.id === toUserId) ?? {
      id: toUserId,
      fullname: `Pengguna #${toUserId}`,
      isonline: false,
    };
    conv = {
      id: allocateSimId(),
      name: null,
      type: 1,
      membercount: 2,
      isread: true,
      unreadcount: 0,
      members: [contact],
      messages: [],
    };
    state.conversations.unshift(conv);
  }
  conv.messages.push(newMsg);
  return [{ msgid: newMsg.id }];
}

function handleAddDiscussion(params: RpcParams, state: SimMockState) {
  const forumId = numParam(params, "forumid");
  const subject = params.subject ?? "Topik Baru";
  const message = params.message ?? "";
  const nowSec = Math.floor(Date.now() / 1000);
  const discId = allocateSimId();
  const postId = allocateSimId();

  const list = state.discussionsByForum[forumId] ?? [];
  list.unshift({
    id: discId,
    discussion: discId,
    name: subject,
    subject,
    message,
    timemodified: nowSec,
    created: nowSec,
    userfullname: state.siteInfo.fullname,
    numreplies: 0,
    canreply: true,
  });
  state.discussionsByForum[forumId] = list;
  state.postsByDiscussion[discId] = [
    {
      id: postId,
      subject,
      message,
      hasparent: false,
      timecreated: nowSec,
      author: { id: state.siteInfo.userid, fullname: state.siteInfo.fullname },
      capabilities: { reply: true },
    },
  ];
  return { discussionid: discId };
}

function bumpDiscussionReplies(
  discussionsByForum: SimMockState["discussionsByForum"],
  discId: number,
  nowSec: number
): void {
  const allDiscussions = Object.values(discussionsByForum).flat();
  const target = allDiscussions.find((d) => d.discussion === discId);
  if (!target) return;
  target.numreplies += 1;
  target.timemodified = nowSec;
}

function handleAddDiscussionPost(params: RpcParams, state: SimMockState) {
  const parentId = numParam(params, "postid");
  const subject = params.subject ?? "Balasan";
  const message = params.message ?? "";
  const nowSec = Math.floor(Date.now() / 1000);
  const postId = allocateSimId();

  const entry = Object.entries(state.postsByDiscussion).find(([, posts]) =>
    posts.some((p) => p.id === parentId)
  );
  if (!entry) return { postid: postId };

  const [discKey, posts] = entry;
  posts.push({
    id: postId,
    subject,
    message,
    parentid: parentId,
    hasparent: true,
    timecreated: nowSec,
    author: { id: state.siteInfo.userid, fullname: state.siteInfo.fullname },
    capabilities: { reply: true },
  });
  bumpDiscussionReplies(state.discussionsByForum, Number(discKey), nowSec);
  return { postid: postId };
}

export const SOCIAL_RPC_HANDLERS: Record<string, RpcHandler> = {
  core_calendar_get_action_events_by_timesort: (params, state) => {
    const afterId = params.aftereventid ? numParam(params, "aftereventid") : undefined;
    if (afterId !== undefined) return { events: [], lastid: afterId };
    return {
      events: state.upcomingEvents,
      lastid: state.upcomingEvents[state.upcomingEvents.length - 1]?.id ?? 0,
    };
  },

  core_calendar_get_calendar_monthly_view: (params, state) => {
    const year = numParam(params, "year", new Date().getFullYear());
    const month = numParam(params, "month", new Date().getMonth() + 1);
    const courseId = numParam(params, "courseid", 0);
    return buildMonthlyCalendarView({ year, month, allEvents: collectMonthlyEvents(state, courseId) });
  },

  core_calendar_get_calendar_day_view: (params, state) => {
    const year = numParam(params, "year", new Date().getFullYear());
    const month = numParam(params, "month", new Date().getMonth() + 1);
    const day = numParam(params, "day", new Date().getDate());
    const events = collectMonthlyEvents(state).filter((ev) => {
      const d = new Date(ev.timestart * 1000);
      return d.getFullYear() === year && d.getMonth() + 1 === month && d.getDate() === day;
    });
    return { events };
  },

  core_calendar_create_calendar_events: (params, state) => {
    const ev: MonthlyCalendarEvent = {
      id: allocateSimId(),
      name: params["events[0][name]"] || "Event Baru",
      description: params["events[0][description]"] || "",
      eventtype: "user",
      timestart: numParam(params, "events[0][timestart]", Math.floor(Date.now() / 1000)),
      timeduration: numParam(params, "events[0][timeduration]", 0),
      canedit: true,
      candelete: true,
    };
    state.personalCalendarEvents.push(ev);
    return { events: [ev], warnings: [] };
  },

  core_calendar_delete_calendar_events: (params, state) => {
    const targetId = numParam(params, "events[0][eventid]");
    state.personalCalendarEvents = state.personalCalendarEvents.filter((e) => e.id !== targetId);
    return { warnings: [] };
  },

  message_popup_get_popup_notifications: (_params, state) => ({
    notifications: state.notifications,
    unreadcount: state.notifications.filter((n) => !n.read).length,
  }),

  core_message_mark_notification_read: (params, state) => {
    const id = numParam(params, "notificationid");
    const found = state.notifications.find((n) => n.id === id);
    if (found) found.read = true;
    return { notificationid: id };
  },

  core_message_mark_all_notifications_as_read: (_params, state) => {
    state.notifications.forEach((n) => {
      n.read = true;
    });
    return true;
  },

  core_message_get_conversations: (_params, state) => ({
    conversations: state.conversations,
  }),

  core_message_get_conversation_messages: (params, state) => {
    const convId = numParam(params, "convid");
    const conv = state.conversations.find((c) => c.id === convId);
    const reversed = (conv?.messages ?? []).slice().reverse();
    return { id: convId, messages: reversed };
  },

  core_message_send_messages_to_conversation: handleSendConvMessage,
  core_message_send_instant_messages: handleSendInstantMessage,

  core_message_mark_all_conversation_messages_as_read: (params, state) => {
    const conv = state.conversations.find((c) => c.id === numParam(params, "conversationid"));
    if (conv) {
      conv.isread = true;
      conv.unreadcount = 0;
    }
    return true;
  },

  core_message_get_unread_conversations_count: (_params, state) =>
    state.conversations.filter((c) => !c.isread).length,

  core_message_get_user_contacts: (_params, state) => state.contacts,

  core_message_search_contacts: (params, state) => {
    const q = (params.searchtext || "").toLowerCase();
    return q
      ? state.contacts.filter((c) => c.fullname.toLowerCase().includes(q))
      : state.contacts;
  },

  mod_forum_get_forums_by_courses: (params, state) => {
    const forums = [];
    for (const [k, v] of Object.entries(params)) {
      if (!k.startsWith("courseids[")) continue;
      const cid = Number(v);
      if (Number.isFinite(cid) && cid > 0) {
        forums.push(...(state.forumsByCourse[cid] ?? []));
      }
    }
    return forums;
  },

  mod_forum_get_forum_discussions: (params, state) => ({
    discussions: state.discussionsByForum[numParam(params, "forumid")] ?? [],
  }),

  mod_forum_get_discussion_posts: (params, state) => ({
    posts: state.postsByDiscussion[numParam(params, "discussionid")] ?? [],
  }),

  mod_forum_add_discussion: handleAddDiscussion,
  mod_forum_add_discussion_post: handleAddDiscussionPost,

  core_comment_get_comments: (params, state) => ({
    comments: state.commentsBySubmission[numParam(params, "itemid")] ?? [],
  }),

  core_comment_add_comments: (params, state) => {
    const subId = numParam(params, "comments[0][itemid]");
    const list = state.commentsBySubmission[subId] ?? [];
    list.push({
      id: allocateSimId(),
      content: params["comments[0][content]"] || "",
      timecreated: Math.floor(Date.now() / 1000),
      userid: state.siteInfo.userid,
      fullname: state.siteInfo.fullname,
    });
    state.commentsBySubmission[subId] = list;
    return list;
  },

  mod_zoom_get_state: (params, state) =>
    state.zoomByCmid[numParam(params, "zoomid")] ?? { available: true, status: "available" },

  mod_bigbluebuttonbn_get_bigbluebuttonbns_by_courses: (params, state) => ({
    bigbluebuttonbns: state.bbbByCourse[numParam(params, "courseids[0]")] ?? [],
  }),

  mod_bigbluebuttonbn_meeting_info: (params, state) =>
    state.bbbMeetingById[numParam(params, "bigbluebuttonbnid")] ?? {
      running: false,
      statusmessage: "Ruang kelas belum dimulai.",
    },

  mod_bigbluebuttonbn_get_recordings: (params, state) => ({
    recordings: state.bbbRecordingsById[numParam(params, "bigbluebuttonbnid")] ?? [],
  }),

  mod_choice_get_choices_by_courses: (params, state) => ({
    choices: state.choicesByCourse[numParam(params, "courseids[0]")] ?? [],
  }),

  mod_choice_get_choice_options: (params, state) => ({
    options: state.choiceOptionsById[numParam(params, "choiceid")] ?? [],
  }),

  mod_choice_submit_choice_response: (params, state) => {
    const choiceId = numParam(params, "choiceid");
    const selectedIds = new Set<number>();
    for (const [k, v] of Object.entries(params)) {
      if (k.startsWith("responses[")) selectedIds.add(Number(v));
    }
    const opts = state.choiceOptionsById[choiceId] ?? [];
    opts.forEach((opt) => {
      const wasChecked = Boolean(opt.checked);
      const isNowChecked = selectedIds.has(opt.id);
      opt.checked = isNowChecked;
      if (!wasChecked && isNowChecked) opt.countanswers = (opt.countanswers ?? 0) + 1;
      if (wasChecked && !isNowChecked) opt.countanswers = Math.max(0, (opt.countanswers ?? 1) - 1);
    });
    return { status: true };
  },

  mod_journal_get_entry: (params, state) => ({
    entry: state.journalByCmid[numParam(params, "journalid")] ?? null,
  }),

  mod_journal_set_text: (params, state) => {
    const cmid = numParam(params, "journalid");
    const existing = state.journalByCmid[cmid];
    state.journalByCmid[cmid] = {
      id: existing?.id ?? allocateSimId(),
      text: params.text ?? "",
      modified: Math.floor(Date.now() / 1000),
      rating: existing?.rating ?? null,
      entrycomment: existing?.entrycomment,
    };
    return { status: true };
  },

  core_user_get_private_files_info: (_params, state) => ({
    filecount: state.privateFiles.length,
    foldercount: 0,
    filesize: state.privateFiles.reduce((acc, f) => acc + f.filesize, 0),
  }),

  core_files_get_files: (_params, state) => ({
    files: state.privateFiles,
  }),

  core_user_add_user_private_files: (_params, state) => {
    const nowSec = Math.floor(Date.now() / 1000);
    state.privateFiles.unshift({
      filename: `Dokumen_Simulasi_${state.privateFiles.length + 1}.pdf`,
      filepath: "/",
      filesize: 284_100,
      timemodified: nowSec,
      url: "https://sim.kuliah.itk.ac.id/sim-private/uploaded.pdf",
      isdir: false,
    });
    return { warnings: [] };
  },

  core_badges_get_user_badges: (_params, state) => ({
    badges: state.badges,
  }),
};
