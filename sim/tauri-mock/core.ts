import type { LocalFileMeta, OfflineFilesStats } from "@/lib/types";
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
