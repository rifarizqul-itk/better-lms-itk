// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useMemo } from "react";
import { cn } from "@/lib/utils";

interface MoodleHtmlProps {
  html: string;
  baseUrl?: string;
  token?: string;
  className?: string;
  onOpenWeb?: (url: string) => void;
}

interface SanitizeContext {
  doc: Document;
  baseUrl?: string;
  token?: string;
}

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "ul",
  "ol",
  "li",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "a",
  "img",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
  "code",
  "pre",
  "hr",
  "span",
  "div",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "sub",
  "sup",
]);

const DROP_WITH_CHILDREN = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "form",
  "input",
  "button",
  "meta",
  "link",
  "noscript",
]);

const SAFE_LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);
const SAFE_IMAGE_PROTOCOLS = new Set(["http:", "https:"]);

function parseUrlSafe(raw: string | null, baseUrl?: string): URL | null {
  const trimmed = raw?.trim();
  if (!trimmed || trimmed.startsWith("#")) return null;
  try {
    return baseUrl ? new URL(trimmed, baseUrl) : new URL(trimmed);
  } catch {
    return null;
  }
}

function isSameHostPluginfile(parsed: URL, ctx: SanitizeContext): boolean {
  const baseParsed = parseUrlSafe(ctx.baseUrl ?? null);
  return Boolean(
    ctx.token &&
      baseParsed &&
      parsed.host === baseParsed.host &&
      parsed.pathname.includes("pluginfile.php")
  );
}

function rewritePluginfileUrl(parsed: URL, ctx: SanitizeContext): void {
  if (!parsed.pathname.includes("/webservice/pluginfile.php")) {
    parsed.pathname = parsed.pathname.replace(
      "/pluginfile.php",
      "/webservice/pluginfile.php"
    );
  }
  if (ctx.token && !parsed.searchParams.has("token")) {
    parsed.searchParams.set("token", ctx.token);
  }
}

function copyAttrIfPresent(source: Element, target: Element, attr: string) {
  const val = source.getAttribute(attr);
  if (val) target.setAttribute(attr, val);
}

function copySafeAnchorAttrs(source: Element, target: Element, ctx: SanitizeContext) {
  const parsed = parseUrlSafe(source.getAttribute("href"), ctx.baseUrl);
  if (parsed && SAFE_LINK_PROTOCOLS.has(parsed.protocol)) {
    target.setAttribute("href", parsed.toString());
    target.setAttribute("rel", "noopener noreferrer");
  }
  copyAttrIfPresent(source, target, "title");
}

function createSafeImage(source: Element, ctx: SanitizeContext): Element | null {
  const parsed = parseUrlSafe(source.getAttribute("src"), ctx.baseUrl);
  if (!parsed || !SAFE_IMAGE_PROTOCOLS.has(parsed.protocol)) return null;

  if (isSameHostPluginfile(parsed, ctx)) {
    rewritePluginfileUrl(parsed, ctx);
  }
  const img = ctx.doc.createElement("img");
  img.setAttribute("src", parsed.toString());
  img.setAttribute("loading", "lazy");
  copyAttrIfPresent(source, img, "alt");
  copyAttrIfPresent(source, img, "title");
  return img;
}

function isValidTableSpan(val: number): boolean {
  return Number.isInteger(val) && val > 1 && val <= 50;
}

function copySafeTableCellAttrs(source: Element, target: Element) {
  for (const attr of ["colspan", "rowspan"] as const) {
    const raw = source.getAttribute(attr);
    const parsed = raw ? Number(raw) : NaN;
    if (isValidTableSpan(parsed)) {
      target.setAttribute(attr, String(parsed));
    }
  }
}

function copySafeElementAttrs(
  tag: string,
  source: Element,
  target: Node,
  ctx: SanitizeContext
) {
  if (!(target instanceof Element)) return;
  if (tag === "a") {
    copySafeAnchorAttrs(source, target, ctx);
    return;
  }
  if (tag === "td" || tag === "th") {
    copySafeTableCellAttrs(source, target);
  }
}

function createElementContainer(tag: string, ctx: SanitizeContext): Node {
  return ALLOWED_TAGS.has(tag)
    ? ctx.doc.createElement(tag)
    : ctx.doc.createDocumentFragment();
}

function appendSanitizedChildren(source: Element, target: Node, ctx: SanitizeContext) {
  for (const child of Array.from(source.childNodes)) {
    const cleanChild = sanitizeNode(child, ctx);
    if (cleanChild) target.appendChild(cleanChild);
  }
}

function sanitizeNode(node: Node, ctx: SanitizeContext): Node | null {
  if (node.nodeType === Node.TEXT_NODE) {
    return ctx.doc.createTextNode(node.textContent ?? "");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return null;

  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (DROP_WITH_CHILDREN.has(tag)) return null;
  if (tag === "img") return createSafeImage(el, ctx);

  const container = createElementContainer(tag, ctx);
  copySafeElementAttrs(tag, el, container, ctx);
  appendSanitizedChildren(el, container, ctx);
  return container;
}

export function sanitizeMoodleHtml(options: {
  rawHtml: string;
  baseUrl?: string;
  token?: string;
}): string {
  if (!options.rawHtml.trim()) return "";
  const parsed = new DOMParser().parseFromString(options.rawHtml, "text/html");
  const outDoc = document.implementation.createHTMLDocument("");
  const wrapper = outDoc.createElement("div");

  appendSanitizedChildren(parsed.body, wrapper, {
    doc: outDoc,
    baseUrl: options.baseUrl,
    token: options.token,
  });
  return wrapper.innerHTML;
}

function openExternalHref(href: string, onOpenWeb?: (url: string) => void) {
  if (onOpenWeb) {
    onOpenWeb(href);
  } else {
    window.open(href, "_blank", "noopener,noreferrer");
  }
}

export function MoodleHtml({
  html,
  baseUrl,
  token,
  className,
  onOpenWeb,
}: MoodleHtmlProps) {
  const safeHtml = useMemo(
    () => sanitizeMoodleHtml({ rawHtml: html, baseUrl, token }),
    [html, baseUrl, token]
  );

  if (!safeHtml.trim()) return null;

  function handleClick(e: React.MouseEvent<HTMLDivElement>) {
    const anchor = (e.target as HTMLElement | null)?.closest("a[href]");
    const href = anchor?.getAttribute("href");
    if (!href) return;
    e.preventDefault();
    e.stopPropagation();
    openExternalHref(href, onOpenWeb);
  }

  return (
    <div
      onClick={handleClick}
      className={cn("moodle-html", className)}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}
