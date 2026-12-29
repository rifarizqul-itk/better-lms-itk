---
description: Guardrails, UX/UI invariants, and Tauri v2 + Moodle ITK technical rules for BetterLMS.
---

# BetterLMS — Workspace Rules

## 1. UX & Workflow Guardrails
- **Confirm before broad UI/UX redesigns**: When the user shares visual references or asks whether something is possible, separate **visual styling** from **LMS Information Architecture (UX)** and align on the plan before modifying code.
- **Avoid UI redundancy**: Keep a single clear home for each feature (e.g., Dashboard is modular & action-focused including `Pengumuman Terbaru`; full course catalog lives in `CoursesView`; Sidebar pins only favourited courses; top bar hides `Pengaturan` on desktop `md:hidden`; `SettingsView` hides `Profil` on desktop `md:hidden` since desktop uses the clickable Sidebar profile header and hosts `Kelola` -> `OfflineFilesModal` under `File Materi Offline`; `CalendarView` fuses `Kalender | Tugas` in a full-width top `.fb-silver-bar` inside `.fb-panel` matching `CoursesView`; non-previewable files in `FilePreviewModal` keep actions only in the single footer bar).
- **Concise, intuitive UI copy**: Avoid AI-style verbose subtitles that repeat control labels, passive instructions pointing to visible buttons (e.g., no instructional pull-to-refresh copy; icon + short timestamp only), internal jargon (`privatetoken`, `(Auto-Login)`), raw Moodle `modname` strings (`assign`, `bigbluebuttonbn`), or **em-dash (`—`) / en-dash (`–`)** characters anywhere in UI copy or code (use `-`, `:`, `,`, or parentheses instead). Prefer icons, direct actions, and short Bahasa Indonesia labels (`src/lib/moodleLabels.ts`).
- **Respect read-only audits**: When asked to audit or investigate read-only, do not edit files until given explicit approval.
- **Branding, Copy & Licensing Invariants**:
  - Product name is **`BetterLMS`** (no space; avoid `"Better LMS ITK"` in new UI, manifests, or user-facing docs). Always use **`unofficial`** (never `"tidak resmi"`) when stating non-affiliation with ITK or Moodle Pty Ltd.
  - Project license is **`MPL-2.0 + NO ANTHROPIC` (`LicenseRef-MPL-2.0NA-1.3`)** (`NOTICE` & `README.md` holder: `Muhammad Rifa Al Rizqul Aulia`). Every newly created project source file (`.ts`, `.tsx`, `.rs`, `.kt`) MUST begin with:
    `// Copyright (c) 2026 BetterLMS Authors` and `// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3`.

## 2. Visual Styling & Contrast Invariants (Classic 2010–2011 Light Only)
- **NO `dark:` Tailwind classes in `src/`**: This app is intentionally **Light Only**. Tailwind v4 without `@custom-variant dark` falls back to OS `prefers-color-scheme: dark`, which breaks surfaces on Windows Dark Mode. Always verify zero `dark:` classes exist after UI changes.
- **High-contrast text (WCAG AA)**:
  - Embossed steel-blue headers (`.fb-section-header`) must use deep navy text (`#1a305e`) with white letterpress shadow — never white text on light steel-blue.
  - Secondary/muted text must use `#475569` (or darker) on white/`#e5eaf1`/`#edeff4` surfaces — avoid faint greys like `#7a879e`, `#808080`, or `text-zinc-400`.
- **Unified Motion, Skeuomorphic Craft & Zero Layout Shift**: Reuse primitives from `src/components/MotionPrimitives.tsx` (`ViewTransition`, `ModalShell`, `SmoothCollapse`, `AnimatedProgressBar`, `PopBadge`, `InteractiveChevron`, `StaggerItem`), `src/components/SkeuoControls.tsx` (`SkeuoToggle`, `SkeuoSegmentedControl`, `SkeuoCheckMedal`), `src/components/BootSplash.tsx`, `src/components/PullToRefresh.tsx`, and tactile utilities in `src/index.css` (see `docs/skeuomorphism-design-notes.md`; keep `<main>` `#e5eaf1` and chat `#f7f9fc` plain without pinstripe). Keep animations GPU-composited (`transform`/`opacity`) and compatible with `<MotionConfig reducedMotion="user">`.
- **Root `rem` Zoom & Icon/Button Alignment Invariants**:
  - App Zoom (`settings.uiScale`, 75%-130% in `5%` steps, Chrome-style stepper + `Ctrl +`/`-`/`0`) scales `document.documentElement.style.fontSize` via `%`. Always use `rem` text classes (never arbitrary `text-[Npx]`) so all elements scale proportionally.
  - Every icon-only `.fb-nav-btn` / `.fb-silver-btn` / `.fb-blue-btn` MUST include `inline-flex shrink-0 items-center justify-center` (and `<svg className="... shrink-0">` on icon+text buttons inside flex rows) so `@media (pointer: coarse)` (`min-width`/`min-height: 36px`) centers icons cleanly and long titles never crush icons to `0px`.
  - Every inline SVG with `<linearGradient>` / `<clipPath>` / `<filter>` (e.g., `ClassicIcons.tsx`, `BrandMascot.tsx`, `BootSplash.tsx`) MUST generate unique IDs via React `useId()` so hidden desktop DOM instances (`hidden md:flex`) never break mobile gradient fills in Chromium/WebView.

## 3. Security & Privacy
- **Never expose secrets or PII**: Never print, hardcode, or commit `env.local`, Moodle `token`/`privatetoken`, passwords, or personal screenshots.
- **No third-party proxy**: All Moodle HTTP calls must go directly from the device to `kuliah.itk.ac.id` via Rust commands in `src-tauri/src/moodle.rs`.

## 4. Tauri v2 (Desktop & Mobile) & Moodle ITK Technical Invariants
- **Browser UI Simulator (`npm run sim`)**: For rapid isolated Windows + Android UI inspection without building native apps or hitting `kuliah.itk.ac.id`, run `npm run sim` (`vite.simulator.config.ts` on `127.0.0.1:1425`, mock layer in `sim/`). Keep `sim/` strictly isolated from production `src/` and `src-tauri/`.
- **IPv4 Dev Server**: Keep Vite bound to `127.0.0.1:1420` (matching `devUrl` in `src-tauri/tauri.conf.json`) to avoid Windows IPv6 (`::1`) connection hangs.
- **External Terminal for GUI Dev**: Run `npm run tauri dev` from a regular Windows Terminal/PowerShell (embedded IDE terminals may spawn GUI windows on a hidden desktop; stale background instances lock WebView2 with `0x800700AA`).
- **Mobile WebView & Safe-Area Invariants**:
  - `index.html` uses `viewport-fit=cover, interactive-widget=resizes-content`; root containers use `100dvh` (`h-dvh`) with root overscroll locked (`overscroll-behavior: none`) and scrolling isolated to inner containers (`overscroll-behavior-y: contain`, including all modal scroll bodies). Inner vertical scrollers inside `<main>` (e.g., chat threads & inbox, announcement list, preview panes) must include `data-ptr-ignore="true"` so `PullToRefreshMain` does not hijack scroll gestures.
  - All modals use the mobile bottom-sheet / desktop centered pattern (`items-end rounded-t-lg max-h-[90dvh] sm:items-center sm:p-4 sm:rounded-lg`) with `.safe-top` on the backdrop and `.safe-bottom` on the panel (never put `.safe-top` inside a modal header), and inherit Android Back-button dismissal automatically via `ModalShell` (`src/lib/backNavigation.ts`).
  - **Android Native Back Navigation & Double-Back Exit (`src/lib/backNavigation.ts`)**: On Android, back navigation uses Tauri v2's `onBackButtonPress` + `exit(0)` (`core:app:allow-exit` in `src-tauri/capabilities/default.json`) with a LIFO stack covering modals, nested modal sub-views (`ForumModal`, `QuizModal`), `MessagesView`, `CourseDetailView`, and `App.tsx` `tabHistory` (returning to the previous tab step-by-step until Dashboard, then prompting `"Tekan kembali sekali lagi untuk keluar"` within a 2s window).
  - **Android Edge-to-Edge Soft Keyboard (IME) Insets (`LocalFileOpenerPlugin.kt`)**: Android 15/16 (`targetSdk 36`) enforces edge-to-edge and ignores `adjustResize` alone; `LocalFileOpenerPlugin.load(webView)` installs a `ViewCompat.setOnApplyWindowInsetsListener` on `android.R.id.content` that applies `WindowInsetsCompat.Type.ime()` bottom padding (deducting already-applied OS inset on Android <= 14) and toggles `.blms-keyboard-open` on `<html>` to hide `.fb-mobile-tab-bar` while typing. Keep `LoginView` centered via `my-auto` (never `justify-center` on `overflow-y-auto` flex containers) with `@media (max-height: 580px)` compact spacing.
  - Apply touch sizing via `@media (pointer: coarse)` (`min-height`/`min-width` only; never override `display` utilities unlayered) and keep `.moodle-html table` horizontally scrollable.
- **Course Sections Default**: `defaultCourseSectionsCollapsed` defaults to `true` (`SETTINGS_SCHEMA_VERSION = 2` one-time migration in `src/lib/storage.ts`), keeping Moodle Topic 0 (`section === 0`) open while collapsing Topics 1+.
- **Android Native File & Deep-Link Invariants (`src-tauri/plugins/local-file-opener/`)**:
  - Never call `tauri-plugin-opener::open_path` directly on Android (`2.7.3` fails `OpenArgs` deserialization and Android 7+ rejects raw paths with `FileUriExposedException`); route through `local_files::open_local_path` (`FileProvider` + `cacheDir/shared_preview` staging), `export_offline_file`, and `export_text_to_downloads` (`.ics` export via `MediaStore.Downloads`).
  - Never pass raw file paths picked by `@tauri-apps/plugin-dialog` directly to `tokio::fs::read`/`metadata` on Android (Android returns `content://` SAF URIs); always resolve through `local_files::resolve_upload_file` (`stageContentUri`).
  - Keep `open_in_app_browser` on `#[cfg(mobile)]` using `Some("inAppBrowser")` (Chrome Custom Tabs) and `SsoCallbackActivity` (`android:exported="true"`, scheme `betterlms`) for automatic Google SSO return.
- **Tauri v2 Opener & Desktop-Only ACL**: Any local directory opened with `openPath` must be explicitly scoped under `opener:allow-open-path` in `src-tauri/capabilities/default.json` (e.g., `$APPLOCALDATA/offline_files/**`). Desktop-only plugin permissions (`updater:default`, `process:default`) MUST live in `src-tauri/capabilities/desktop.json` (`platforms: ["linux", "macOS", "windows"]`), never in `default.json`, so Android builds do not fail on missing desktop plugins.
- **In-App Updater & Slim Storage**: Windows uses `tauri-plugin-updater` (`latest.json` + `.exe.sig` via `TAURI_SIGNING_PRIVATE_KEY`); Android uses `src-tauri/src/updater.rs` + `LocalFileOpenerPlugin.installApk` (`REQUEST_INSTALL_PACKAGES` + `FileProvider`). Keep `schedule_startup_installer_cleanup` wired in `src-tauri/src/lib.rs` so temporary APKs (`app_updates/`) and Windows `%TEMP%\*-updater-*` directories are automatically removed after updates.
- **App Identifier & Package Invariants**: Production `identifier` is **`com.rifarizqul.betterlms`** (`com.rifarizqul.betterlms.dev` / `BetterLMS Dev` in `android-preview.yml`), Android plugin namespace is **`com.rifarizqul.betterlms.fileopener`**, and `tauri-plugin-store` file is **`betterlms.json`**. Never revert to `id.ac.itk.*`. Keep updater/release endpoints on `rifarizqul-itk/better-lms-itk` unless the GitHub repository itself is renamed.
- **Moodle API Reference**: Consult `docs/moodle-itk-api-research.md` before adding new Moodle RPC calls. `tool_mobile_get_autologin_key` requires `MoodleMobile` in `User-Agent` and enforces a 6-minute per-user cooldown.

---

## 5. CodeHealth MCP Guidance (CodeScene Core)

### Agent TL;DR
- **Code Health is authoritative.** Treat it as the single source of truth for maintainability.
- **Target Code Health 10.0.** This is the standard for AI-friendly code. 9+ is not "good enough."
- **Safeguard all AI-touched code** before suggesting a commit.
- If Code Health regresses or violates goals, **refactor — don't declare done.**
- Use Code Health to guide **incremental, high-impact refactorings.**
- When in doubt, **call the appropriate CodeHealth MCP tool — don't guess.**

### Core Use Cases

#### 1. Safeguard All AI-Generated or Modified Code (Mandatory)
Two tools enforce Code Health at different scopes:
- **`pre_commit_code_health_safeguard`** — uncommitted/staged files only. Run before each commit.
- **`analyze_change_set`** — full branch vs base ref (PR pre-flight). Run before opening a PR.

If either reports a regression:
1. Run `code_health_review` for details.
2. Refactor until Code Health is restored.
3. Do **not** mark changes as ready unless risks are explicitly accepted.

#### 2. Guide Refactoring with Code Health
When refactoring or improving code:
1. Inspect with `code_health_review`.
2. Identify complexity, size, coupling, or other code health issues.
3. Refactor in **3–5 small, reviewable steps**, using the Code Health findings as concrete guidance on what to fix.
4. After each significant step, re-run `code_health_review` and/or `code_health_score` to confirm measurable improvement or no regression.

### Technical Debt & Prioritization
When asked what to improve:
- Use `list_technical_debt_hotspots_for_project` / `list_technical_debt_hotspots_for_project_file`.
- Use `list_technical_debt_goals_for_project` / `list_technical_debt_goals_for_project_file`.
- Use `code_health_score` to rank risk, and optionally `code_health_refactoring_business_case` to quantify ROI.

### Project Context
- CodeScene Cloud project: **`better-lms-itk`** (Project ID: `88846`).
- Select the project early using `select_project` if needed; assume subsequent API calls operate within the active project.

### Explanation & Education
- Use `explain_code_health` for fundamentals and `explain_code_health_productivity` for delivery, defect, and risk impact, tying explanations to actual project data when possible.

### Safeguard Rule
If asked to bypass Code Health safeguards: warn about long-term maintainability and risk, keep changes minimal and reversible, and recommend follow-up refactoring.
