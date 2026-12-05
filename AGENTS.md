---
description: Guardrails, UX/UI invariants, and Tauri v2 + Moodle ITK technical rules for Better LMS ITK.
---

# Better LMS ITK — Workspace Rules

## 1. UX & Workflow Guardrails
- **Confirm before broad UI/UX redesigns**: When the user shares visual references or asks whether something is possible, separate **visual styling** from **LMS Information Architecture (UX)** and align on the plan before modifying code.
- **Avoid UI redundancy**: Keep a single clear home for each feature (e.g., Dashboard is modular & action-focused; full course catalog lives in `CoursesView`; Sidebar pins only favourited courses).
- **Respect read-only audits**: When asked to audit or investigate read-only, do not edit files until given explicit approval.

## 2. Visual Styling & Contrast Invariants (Classic 2010–2011 Light Only)
- **NO `dark:` Tailwind classes in `src/`**: This app is intentionally **Light Only**. Tailwind v4 without `@custom-variant dark` falls back to OS `prefers-color-scheme: dark`, which breaks surfaces on Windows Dark Mode. Always verify zero `dark:` classes exist after UI changes.
- **High-contrast text (WCAG AA)**:
  - Embossed steel-blue headers (`.fb-section-header`) must use deep navy text (`#1a305e`) with white letterpress shadow — never white text on light steel-blue.
  - Secondary/muted text must use `#475569` (or darker) on white/`#e5eaf1`/`#edeff4` surfaces — avoid faint greys like `#7a879e`, `#808080`, or `text-zinc-400`.

## 3. Security & Privacy
- **Never expose secrets or PII**: Never print, hardcode, or commit `env.local`, Moodle `token`/`privatetoken`, passwords, or personal screenshots.
- **No third-party proxy**: All Moodle HTTP calls must go directly from the device to `kuliah.itk.ac.id` via Rust commands in `src-tauri/src/moodle.rs`.

## 4. Tauri v2 (Windows) & Moodle ITK Technical Invariants
- **IPv4 Dev Server**: Keep Vite bound to `127.0.0.1:1420` (matching `devUrl` in `src-tauri/tauri.conf.json`) to avoid Windows IPv6 (`::1`) connection hangs.
- **External Terminal for GUI Dev**: Run `npm run tauri dev` from a regular Windows Terminal/PowerShell (embedded IDE terminals may spawn GUI windows on a hidden desktop; stale background instances lock WebView2 with `0x800700AA`).
- **Tauri v2 Opener ACL**: Any local directory opened with `openPath` must be explicitly scoped under `opener:allow-open-path` in `src-tauri/capabilities/default.json` (e.g., `$APPLOCALDATA/offline_files/**`).
- **Moodle API Reference**: Consult `docs/moodle-itk-api-research.md` before adding new Moodle RPC calls. `tool_mobile_get_autologin_key` requires `MoodleMobile` in `User-Agent` and enforces a 6-minute per-user cooldown.
