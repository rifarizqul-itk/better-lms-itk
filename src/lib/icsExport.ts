// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import type { MonthlyCalendarEvent } from "./types";
import { stripHtml } from "./utils";

function formatIcsUtc(unixSeconds: number): string {
  const d = new Date(unixSeconds * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function foldIcsLine(line: string): string {
  if (line.length <= 72) return line;
  const parts: string[] = [];
  let cursor = 0;
  while (cursor < line.length) {
    const chunkLen = cursor === 0 ? 72 : 71;
    parts.push((cursor === 0 ? "" : " ") + line.slice(cursor, cursor + chunkLen));
    cursor += chunkLen;
  }
  return parts.join("\r\n");
}

function resolveEventDurationSec(ev: MonthlyCalendarEvent): number {
  return ev.timeduration && ev.timeduration > 0 ? ev.timeduration : 3600;
}

function buildEventSummary(ev: MonthlyCalendarEvent): string {
  const prefix = ev.course?.fullname ? `[${ev.course.fullname}] ` : "";
  return `${prefix}${ev.name}`;
}

function buildEventBlock(ev: MonthlyCalendarEvent, dtStamp: string): string[] {
  const start = ev.timestart;
  const end = start + resolveEventDurationSec(ev);
  const desc = stripHtml(ev.description);
  const url = ev.url || ev.viewurl;

  const lines = [
    "BEGIN:VEVENT",
    `UID:betterlms-event-${ev.id}@kuliah.itk.ac.id`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${formatIcsUtc(start)}`,
    `DTEND:${formatIcsUtc(end)}`,
    foldIcsLine(`SUMMARY:${escapeIcsText(buildEventSummary(ev))}`),
  ];

  if (desc) lines.push(foldIcsLine(`DESCRIPTION:${escapeIcsText(desc)}`));
  if (url) lines.push(foldIcsLine(`URL:${url}`));
  lines.push("END:VEVENT");
  return lines;
}

export function buildCalendarIcs(spec: {
  calName: string;
  events: MonthlyCalendarEvent[];
}): string {
  const dtStamp = formatIcsUtc(Math.floor(Date.now() / 1000));
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BetterLMS//E-Learning ITK//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    foldIcsLine(`X-WR-CALNAME:${escapeIcsText(spec.calName)}`),
  ];

  const seen = new Set<number>();
  for (const ev of spec.events) {
    if (seen.has(ev.id)) continue;
    seen.add(ev.id);
    lines.push(...buildEventBlock(ev, dtStamp));
  }

  lines.push("END:VCALENDAR", "");
  return lines.join("\r\n");
}
