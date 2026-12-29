// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import type {
  CalendarEvent,
  CourseModule,
  CourseSection,
  MonthlyCalendarEvent,
} from "./types";

export interface CourseDeepLinkTarget {
  courseId?: number;
  cmid?: number;
  modname?: string;
  instance?: number;
  discussionId?: number;
  fallbackUrl?: string;
}

const SUPPORTED_NATIVE_MODS = new Set([
  "assign",
  "quiz",
  "forum",
  "folder",
  "page",
  "book",
  "resource",
  "zoom",
  "bigbluebuttonbn",
  "choice",
  "journal",
  "checklist",
  "customcert",
]);

function parsePositiveInt(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

function parseUrlSafe(rawUrl?: string): URL | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl.trim());
  } catch {
    return null;
  }
}

function matchSingleIdPath(spec: {
  parsed: URL;
  pathRegex: RegExp;
  paramKey: string;
}): number | undefined {
  if (!spec.pathRegex.test(spec.parsed.pathname)) return undefined;
  return parsePositiveInt(spec.parsed.searchParams.get(spec.paramKey));
}

function parseModViewTarget(parsed: URL, rawUrl: string): CourseDeepLinkTarget | null {
  const modMatch = parsed.pathname.match(/\/mod\/([a-z0-9_]+)\/view\.php$/i);
  if (!modMatch) return null;
  const modname = modMatch[1].toLowerCase();
  const cmid = parsePositiveInt(parsed.searchParams.get("id"));
  if (!cmid || !SUPPORTED_NATIVE_MODS.has(modname)) return null;
  return { cmid, modname, fallbackUrl: rawUrl };
}

export function parseMoodleDeepLink(rawUrl?: string): CourseDeepLinkTarget | null {
  const parsed = parseUrlSafe(rawUrl);
  if (!parsed || !rawUrl) return null;

  const courseId = matchSingleIdPath({
    parsed,
    pathRegex: /\/course\/view\.php$/i,
    paramKey: "id",
  });
  if (courseId) return { courseId, fallbackUrl: rawUrl };

  const discussionId = matchSingleIdPath({
    parsed,
    pathRegex: /\/mod\/forum\/discuss\.php$/i,
    paramKey: "d",
  });
  if (discussionId) {
    return { modname: "forum", discussionId, fallbackUrl: rawUrl };
  }

  return parseModViewTarget(parsed, rawUrl);
}

function extractEventFallbackUrl(
  ev: CalendarEvent | MonthlyCalendarEvent
): string | undefined {
  if ("action" in ev && ev.action?.url) return ev.action.url;
  if (ev.url) return ev.url;
  return "viewurl" in ev ? ev.viewurl : undefined;
}

function hasResolvableTarget(target: CourseDeepLinkTarget): boolean {
  return Boolean(target.courseId || target.cmid || target.discussionId);
}

export function buildDeepLinkFromCalendarEvent(
  ev: CalendarEvent | MonthlyCalendarEvent
): CourseDeepLinkTarget | null {
  const fallbackUrl = extractEventFallbackUrl(ev);
  const fromUrl = parseMoodleDeepLink(fallbackUrl);
  const target: CourseDeepLinkTarget = {
    courseId: ev.course?.id ?? fromUrl?.courseId,
    modname: ev.modulename ?? fromUrl?.modname,
    instance: ev.instance ?? fromUrl?.instance,
    cmid: fromUrl?.cmid,
    discussionId: fromUrl?.discussionId,
    fallbackUrl,
  };
  return hasResolvableTarget(target) ? target : null;
}

function findModuleMatch(
  sections: CourseSection[],
  predicate: (mod: CourseModule) => boolean
): { section: CourseSection; mod: CourseModule } | null {
  for (const section of sections) {
    const mod = section.modules.find(predicate);
    if (mod) return { section, mod };
  }
  return null;
}

function findByCmid(
  sections: CourseSection[],
  cmid?: number
): { section: CourseSection; mod: CourseModule } | null {
  if (!cmid) return null;
  return findModuleMatch(sections, (m) => m.id === cmid);
}

function findByInstance(
  sections: CourseSection[],
  target: CourseDeepLinkTarget
): { section: CourseSection; mod: CourseModule } | null {
  if (!target.modname || !target.instance) return null;
  return findModuleMatch(
    sections,
    (m) => m.modname === target.modname && m.instance === target.instance
  );
}

function findForumModule(
  sections: CourseSection[],
  target: CourseDeepLinkTarget
): { section: CourseSection; mod: CourseModule } | null {
  if (target.modname !== "forum" || !target.discussionId) return null;
  return findModuleMatch(sections, (m) => m.modname === "forum");
}

export function findTargetModuleInSections(
  sections: CourseSection[],
  target: CourseDeepLinkTarget
): { section: CourseSection; mod: CourseModule } | null {
  return (
    findByCmid(sections, target.cmid) ??
    findByInstance(sections, target) ??
    findForumModule(sections, target)
  );
}
