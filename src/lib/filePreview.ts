import { invoke } from "@tauri-apps/api/core";
import { loadSettings } from "./storage";

export type PreviewKind = "pdf" | "image" | "text" | "unsupported";

export interface PreviewFileTarget {
  filename: string;
  fileUrl: string;
  cacheKey: string;
  filesize?: number;
  timemodified?: number;
  mimetype?: string;
  onCached?: (cacheKey: string) => void;
  onAfterLoad?: () => void;
}

export interface FileTypeDescriptor {
  filename: string;
  mimetype?: string;
}

export interface LocalFileRef {
  localPath: string;
}

export interface ExportFileRequest {
  localPath: string;
  displayName: string;
}

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif", "bmp", "svg"]);
const TEXT_EXTENSIONS = new Set([
  "txt",
  "md",
  "csv",
  "json",
  "xml",
  "html",
  "htm",
  "css",
  "js",
  "ts",
  "tsx",
  "jsx",
  "py",
  "java",
  "c",
  "cpp",
  "h",
  "hpp",
  "sql",
  "yaml",
  "yml",
  "toml",
  "ini",
  "log",
  "sh",
  "rs",
]);

const EXT_TO_MIME: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  bmp: "image/bmp",
  svg: "image/svg+xml",
  txt: "text/plain;charset=utf-8",
  md: "text/markdown;charset=utf-8",
  csv: "text/csv;charset=utf-8",
  json: "application/json;charset=utf-8",
  xml: "application/xml;charset=utf-8",
  html: "text/html;charset=utf-8",
};

function extractExtension(file: FileTypeDescriptor): string {
  const clean = file.filename.split("?")[0].trim();
  const idx = clean.lastIndexOf(".");
  return idx >= 0 ? clean.slice(idx + 1).toLowerCase() : "";
}

function isTextFileDescriptor(file: FileTypeDescriptor): boolean {
  const ext = extractExtension(file);
  if (TEXT_EXTENSIONS.has(ext)) return true;
  const mime = (file.mimetype ?? "").toLowerCase();
  return mime.startsWith("text/") || mime === "application/json";
}

export function detectPreviewKind(file: FileTypeDescriptor): PreviewKind {
  const ext = extractExtension(file);
  const mime = (file.mimetype ?? "").toLowerCase();

  if (ext === "pdf" || mime === "application/pdf") return "pdf";
  if (IMAGE_EXTENSIONS.has(ext) || mime.startsWith("image/")) return "image";
  if (isTextFileDescriptor(file)) return "text";
  return "unsupported";
}

export function inferMimeType(file: FileTypeDescriptor): string {
  if (file.mimetype && file.mimetype.trim()) return file.mimetype;
  const ext = extractExtension(file);
  return EXT_TO_MIME[ext] ?? "application/octet-stream";
}

function normalizeToUint8Array(raw: ArrayBuffer | Uint8Array | number[]): Uint8Array {
  if (raw instanceof Uint8Array) return raw;
  if (raw instanceof ArrayBuffer) return new Uint8Array(raw);
  if (Array.isArray(raw)) return new Uint8Array(raw);
  return new Uint8Array();
}

export async function readLocalFileBytes(ref: LocalFileRef): Promise<Uint8Array> {
  const settings = await loadSettings();
  const customDir = settings.downloadDir?.trim() || null;
  const raw = await invoke<ArrayBuffer | Uint8Array | number[]>("read_local_file_bytes", {
    path: ref.localPath,
    customDir,
  });
  return normalizeToUint8Array(raw);
}

export async function exportOfflineFile(req: ExportFileRequest): Promise<string> {
  const settings = await loadSettings();
  const customDir = settings.downloadDir?.trim() || null;
  return invoke<string>("export_offline_file", {
    path: req.localPath,
    displayName: req.displayName,
    customDir,
  });
}

export async function openLocalFileExternal(ref: LocalFileRef): Promise<void> {
  await invoke("open_local_path", { path: ref.localPath });
}
