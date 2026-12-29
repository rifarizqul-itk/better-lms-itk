// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import type { LocalFileMeta, OfflineFileEntry, OfflineFilesStats } from "@/lib/types";
import { allocateSimId, getSimState } from "../mockData/stateStore";
import { emitSimNativeEvent, getSimConfig, waitSimLatency } from "../simConfig";
import { routeMockMoodleCall } from "./moodleRpcRouter";

type InvokeArgs = Record<string, unknown>;

function handleMoodleLogin(args: InvokeArgs) {
  const username = String(args.username ?? "").trim();
  const password = String(args.password ?? "");
  if (!username || !password) {
    throw new Error("Username dan password wajib diisi (Mode Simulasi).");
  }
  const state = getSimState();
  state.siteInfo = {
    ...state.siteInfo,
    username,
    fullname: username === "11221045" ? "Raka Pratama Wijaya" : `Mahasiswa Simulasi (${username})`,
  };
  return {
    token: `sim-token-${username}`,
    privatetoken: `sim-private-${username}`,
  };
}

function handleUploadFile(args: InvokeArgs) {
  const rawPath = String(args.filePath ?? "Berkas_Simulasi.pdf");
  const filename = rawPath.split(/[\\/]/).pop() || "Berkas_Simulasi.pdf";
  const itemid = typeof args.itemid === "number" && args.itemid > 0 ? args.itemid : allocateSimId();
  emitSimNativeEvent({
    kind: "file",
    title: "Upload File (Simulasi)",
    detail: `${filename} berhasil diunggah ke draft #${itemid}`,
  });
  return [{ itemid, filename, filesize: 428_500 }];
}

function handleDownloadFile(args: InvokeArgs): string {
  const state = getSimState();
  const req = (args.req as Record<string, unknown> | undefined) ?? args;
  const cacheKey = String(req.cache_key ?? req.cacheKey ?? "materi.pdf");
  const rawCustomDir = req.custom_dir ?? req.customDir;
  const customDir = typeof rawCustomDir === "string" && rawCustomDir ? rawCustomDir : "C:\\Simulasi\\BetterLMS\\offline_files";
  if (!state.cachedFileKeys.has(cacheKey)) {
    state.cachedFileKeys.add(cacheKey);
    state.offlineBytes += 842_000;
  }
  const localPath = `${customDir}\\${cacheKey}`;
  emitSimNativeEvent({
    kind: "file",
    title: "Unduhan Tersimpan (Simulasi)",
    detail: localPath,
  });
  return localPath;
}

function handleOfflineStats(args: InvokeArgs): OfflineFilesStats {
  const state = getSimState();
  const customDir = typeof args.customDir === "string" && args.customDir
    ? args.customDir
    : "C:\\Simulasi\\BetterLMS\\offline_files";
  return {
    count: state.cachedFileKeys.size,
    total_bytes: state.offlineBytes,
    folder_path: customDir,
  };
}

function handleCheckCachedBatch(args: InvokeArgs): string[] {
  const state = getSimState();
  const req = args.req as { items?: Array<{ cache_key: string }> } | undefined;
  const items = req?.items ?? [];
  return items
    .map((it) => it.cache_key)
    .filter((k) => state.cachedFileKeys.has(k));
}

function handleFetchText(args: InvokeArgs): string {
  const state = getSimState();
  const req = args.req as { file_url?: string } | undefined;
  const url = req?.file_url ?? "";
  return (
    state.bookChapterHtml[url] ??
    "<p>Konten bab buku simulasi berhasil dimuat di lingkungan browser terisolasi.</p>"
  );
}

function handleLocalMetadata(args: InvokeArgs): LocalFileMeta[] {
  const paths = Array.isArray(args.paths) ? (args.paths as string[]) : [];
  return paths.map((p, i) => ({
    path: p,
    name: p.split(/[\\/]/).pop() || `file_${i + 1}.pdf`,
    size: 356_000 + i * 112_000,
  }));
}

function buildSamplePdfBytes(title: string): Uint8Array {
  const safe = title.replace(/[()\\]/g, " ").slice(0, 64);
  const page1Stream = `BT /F1 18 Tf 50 740 Td (BetterLMS - Preview PDF Simulasi) Tj 0 -28 Td /F1 12 Tf (Berkas: ${safe}) Tj 0 -22 Td (Halaman 1 dari 2 - Mode Offline In-App Viewer) Tj ET`;
  const page2Stream = `BT /F1 18 Tf 50 740 Td (Halaman 2 - Ringkasan Materi) Tj 0 -28 Td /F1 12 Tf (Navigasi halaman dan kontrol zoom berfungsi normal.) Tj ET`;
  const objs = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 5 0 R /Resources << /Font << /F1 7 0 R >> >> >>\nendobj\n",
    "4 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 6 0 R /Resources << /Font << /F1 7 0 R >> >> >>\nendobj\n",
    `5 0 obj\n<< /Length ${page1Stream.length} >>\nstream\n${page1Stream}\nendstream\nendobj\n`,
    `6 0 obj\n<< /Length ${page2Stream.length} >>\nstream\n${page2Stream}\nendstream\nendobj\n`,
    "7 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objs) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

function handleReadLocalFileBytes(args: InvokeArgs): Uint8Array {
  const rawPath = String(args.path ?? "materi.pdf");
  const filename = rawPath.split(/[\\/]/).pop() || "materi.pdf";
  const lower = filename.toLowerCase();
  if (lower.endsWith(".pdf")) {
    return buildSamplePdfBytes(filename);
  }
  if (lower.endsWith(".svg")) {
    return new TextEncoder().encode(
      `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#edf2fa"/><text x="20" y="95" font-size="16" fill="#1d3566">${filename}</text></svg>`
    );
  }
  return new TextEncoder().encode(
    `BetterLMS - Preview Teks Simulasi\nBerkas: ${filename}\nStatus: Tersimpan offline.\n`
  );
}

function handleExportOfflineFile(args: InvokeArgs): string {
  const displayName = String(args.displayName ?? "materi.pdf");
  const isAndroid = getSimConfig().platform === "android";
  const saved = isAndroid
    ? `Downloads/BetterLMS/${displayName}`
    : `C:\\Users\\Simulasi\\Downloads\\${displayName}`;
  emitSimNativeEvent({
    kind: "file",
    title: "Ekspor ke Downloads (Simulasi)",
    detail: saved,
  });
  return saved;
}

function handleListOfflineFiles(args: InvokeArgs): OfflineFileEntry[] {
  const state = getSimState();
  const customDir =
    typeof args.customDir === "string" && args.customDir
      ? args.customDir
      : "C:\\Simulasi\\BetterLMS\\offline_files";
  const nowMs = Date.now();
  return Array.from(state.cachedFileKeys).map((filename, idx) => {
    const match = filename.match(/^c?(\d+)_m?(\d+)_(.+)$/);
    return {
      filename,
      display_name: match ? match[3] : filename,
      path: `${customDir}\\${filename}`,
      size: 512_000 + idx * 245_000,
      modified_ms: nowMs - idx * 3600_000,
      course_id: match ? Number(match[1]) : null,
      cmid: match ? Number(match[2]) : null,
    };
  });
}

function handleDeleteOfflineFile(args: InvokeArgs): null {
  const state = getSimState();
  const rawPath = String(args.path ?? "");
  const name = rawPath.split(/[\\/]/).pop() ?? "";
  if (state.cachedFileKeys.delete(name)) {
    state.offlineBytes = Math.max(0, state.offlineBytes - 512_000);
  }
  return null;
}

function handleExportTextToDownloads(args: InvokeArgs): string {
  const filename = String(args.filename ?? "betterlms-kalender.ics");
  const isAndroid = getSimConfig().platform === "android";
  const saved = isAndroid
    ? `Downloads/BetterLMS/${filename}`
    : `C:\\Users\\Simulasi\\Downloads\\${filename}`;
  emitSimNativeEvent({
    kind: "file",
    title: "Ekspor Kalender .ics (Simulasi)",
    detail: saved,
  });
  return saved;
}

const COMMAND_HANDLERS: Record<string, (args: InvokeArgs) => unknown> = {
  moodle_login: handleMoodleLogin,
  moodle_call: (args) =>
    routeMockMoodleCall(
      String(args.wsfunction ?? ""),
      (args.params as Record<string, string>) ?? {}
    ),
  moodle_upload_file: handleUploadFile,
  moodle_download_file: handleDownloadFile,
  moodle_check_cached_file: (args) => {
    const key = String(args.cacheKey ?? "");
    return getSimState().cachedFileKeys.has(key) ? `C:\\Simulasi\\BetterLMS\\offline_files\\${key}` : null;
  },
  moodle_check_cached_files_batch: handleCheckCachedBatch,
  moodle_fetch_text: handleFetchText,
  moodle_get_autologin_url: (args) => String(args.targetUrl ?? "https://sim.kuliah.itk.ac.id"),
  open_in_app_browser: (args) => {
    emitSimNativeEvent({
      kind: "browser",
      title: String(args.title ?? "In-App Browser (Simulasi)"),
      detail: `Membuka URL terisolasi: ${String(args.url ?? "")}`,
    });
    return null;
  },
  open_local_path: (args) => {
    emitSimNativeEvent({
      kind: "file",
      title: "Buka File / Folder Lokal (Simulasi)",
      detail: String(args.path ?? ""),
    });
    return null;
  },
  read_local_file_bytes: handleReadLocalFileBytes,
  export_offline_file: handleExportOfflineFile,
  export_text_to_downloads: handleExportTextToDownloads,
  list_offline_files: handleListOfflineFiles,
  delete_offline_file: handleDeleteOfflineFile,
  get_offline_files_stats: handleOfflineStats,
  clear_offline_files: () => {
    const state = getSimState();
    const removed = state.cachedFileKeys.size;
    state.cachedFileKeys.clear();
    state.offlineBytes = 0;
    return removed;
  },
  get_local_files_metadata: handleLocalMetadata,
  get_runtime_platform: () => getSimConfig().platform,
  set_minimize_to_tray: () => null,
  take_pending_notification_action: () => null,
  take_pending_deep_link: () => null,
  check_android_update: () => {
    emitSimNativeEvent({
      kind: "notification",
      title: "Cek Pembaruan Android (Simulasi)",
      detail: "Versi terbaru sudah terpasang (v0.8.0).",
    });
    return null;
  },
  download_and_install_android_update: () => "launched",
  install_cached_android_apk: () => "launched",
  cleanup_update_installers: () => 0,
  "plugin:notification|is_permission_granted": () => true,
  "plugin:notification|batch": (args) => {
    const items = Array.isArray(args.notifications) ? args.notifications : [];
    if (items.length > 0) {
      emitSimNativeEvent({
        kind: "notification",
        title: `Jadwal Pengingat Android (Simulasi)`,
        detail: `${items.length} pengingat deadline dijadwalkan di background`,
      });
    }
    return [];
  },
};

export async function invoke<T>(cmd: string, args: InvokeArgs = {}): Promise<T> {
  await waitSimLatency();
  const handler = COMMAND_HANDLERS[cmd];
  if (!handler) {
    console.warn(`[BetterLMS Sim] Unhandled Tauri command: ${cmd}`, args);
    return undefined as T;
  }
  return handler(args) as T;
}
