// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

function simulatorRootRedirect(): Plugin {
  return {
    name: "better-lms-simulator-redirect",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === "/" || req.url === "/index.html") {
          res.writeHead(302, { Location: "/sim/simulator.html" });
          res.end();
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), simulatorRootRedirect()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@tauri-apps/api/app": path.resolve(__dirname, "./sim/tauri-mock/app.ts"),
      "@tauri-apps/api/core": path.resolve(__dirname, "./sim/tauri-mock/core.ts"),
      "@tauri-apps/api/event": path.resolve(__dirname, "./sim/tauri-mock/event.ts"),
      "@tauri-apps/plugin-opener": path.resolve(__dirname, "./sim/tauri-mock/opener.ts"),
      "@tauri-apps/plugin-dialog": path.resolve(__dirname, "./sim/tauri-mock/dialog.ts"),
      "@tauri-apps/plugin-store": path.resolve(__dirname, "./sim/tauri-mock/store.ts"),
      "@tauri-apps/plugin-updater": path.resolve(__dirname, "./sim/tauri-mock/updater.ts"),
      "@tauri-apps/plugin-process": path.resolve(__dirname, "./sim/tauri-mock/process.ts"),
      "@tauri-apps/plugin-notification": path.resolve(
        __dirname,
        "./sim/tauri-mock/notification.ts"
      ),
    },
  },
  clearScreen: false,
  server: {
    host: "127.0.0.1",
    port: 1425,
    strictPort: true,
    open: false,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
});
