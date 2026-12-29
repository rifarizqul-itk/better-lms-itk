// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

const host = process.env.TAURI_DEV_HOST;

const CHUNK_GROUPS: Array<[string, string[]]> = [
  ["vendor-react", ["/react/", "/react-dom/", "/scheduler/"]],
  ["vendor-icons", ["/lucide-react/"]],
  ["vendor-tauri", ["/@tauri-apps/"]],
  ["vendor-sanitize", ["/dompurify/"]],
];

function resolveManualChunk(id: string): string | undefined {
  const normalized = id.replace(/\\/g, "/");
  if (!normalized.includes("/node_modules/")) return undefined;
  const match = CHUNK_GROUPS.find(([, patterns]) =>
    patterns.some((p) => normalized.includes(p))
  );
  return match?.[0];
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: resolveManualChunk,
      },
    },
  },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || "127.0.0.1",
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
});
