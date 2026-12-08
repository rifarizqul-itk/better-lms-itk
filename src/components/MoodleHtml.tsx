import { useMemo } from "react";
import { cn } from "@/lib/utils";

interface MoodleHtmlProps {
  html: string;
  baseUrl?: string;
  className?: string;
  onOpenWeb?: (url: string) => void;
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

function resolveSafeHref(rawHref: string | null, baseUrl?: string): string | null {
  if (!rawHref) return null;
  const trimmed = rawHref.trim();
  if (!trimmed || trimmed.startsWith("#")) return null;
  try {
    const parsed = baseUrl ? new URL(trimmed, baseUrl) : new URL(trimmed);
    const allowedProtocol =
      parsed.protocol === "http:" ||
      parsed.protocol === "https:" ||
      parsed.protocol === "mailto:";
    return allowedProtocol ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function copySafeAnchorAttrs(
  source: Element,
  target: Element,
  baseUrl?: string
) {
  const safeHref = resolveSafeHref(source.getAttribute("href"), baseUrl);
  if (safeHref) {
    target.setAttribute("href", safeHref);
    target.setAttribute("rel", "noopener noreferrer");
  }
  const title = source.getAttribute("title");
  if (title) target.setAttribute("title", title);
}

function appendSanitizedChildren(
  source: Element,
  target: Node,
  doc: Document,
  baseUrl?: string
) {
  for (const child of Array.from(source.childNodes)) {
    const cleanChild = sanitizeNode(child, doc, baseUrl);
    if (cleanChild) target.appendChild(cleanChild);
  }
}

function sanitizeNode(node: Node, doc: Document, baseUrl?: string): Node | null {
  if (node.nodeType === Node.TEXT_NODE) {
    return doc.createTextNode(node.textContent ?? "");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return null;

  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (DROP_WITH_CHILDREN.has(tag)) return null;

  const container: Node = ALLOWED_TAGS.has(tag)
    ? doc.createElement(tag)
    : doc.createDocumentFragment();

  if (tag === "a" && container instanceof Element) {
    copySafeAnchorAttrs(el, container, baseUrl);
  }

  appendSanitizedChildren(el, container, doc, baseUrl);
  return container;
}

export function sanitizeMoodleHtml(rawHtml: string, baseUrl?: string): string {
  if (!rawHtml.trim()) return "";
  const parser = new DOMParser();
  const parsed = parser.parseFromString(rawHtml, "text/html");
  const outDoc = document.implementation.createHTMLDocument("");
  const wrapper = outDoc.createElement("div");

  for (const child of Array.from(parsed.body.childNodes)) {
    const clean = sanitizeNode(child, outDoc, baseUrl);
    if (clean) wrapper.appendChild(clean);
  }

  return wrapper.innerHTML;
}

export function MoodleHtml({
  html,
  baseUrl,
  className,
  onOpenWeb,
}: MoodleHtmlProps) {
  const safeHtml = useMemo(
    () => sanitizeMoodleHtml(html, baseUrl),
    [html, baseUrl]
  );

  if (!safeHtml.trim()) return null;

  function handleClick(e: React.MouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement | null;
    const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
    if (!anchor) return;

    const href = anchor.getAttribute("href");
    if (!href) return;
    e.preventDefault();
    e.stopPropagation();

    if (onOpenWeb) {
      onOpenWeb(href);
    } else {
      window.open(href, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <div
      onClick={handleClick}
      className={cn("moodle-html", className)}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}
