// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { ExternalLink, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { BrandMascot } from "@/components/BrandMascot";
import { EASE_ORGANIC, SmoothCollapse, SPRING_FLUID } from "@/components/MotionPrimitives";
import { DEFAULT_BASE_URL, getSiteInfo, moodleLogin, takePendingDeepLink } from "@/lib/moodle";
import type { Session } from "@/lib/types";
import { cn } from "@/lib/utils";

interface LoginViewProps {
  initialUsername?: string;
  reasonBanner?: string;
  onSuccess: (session: Session) => void;
  onCancel?: () => void;
}

type LoginMode = "credentials" | "sso" | "token";
type ParsedToken = { token: string; privatetoken?: string };

const MODE_TABS: Array<{ id: LoginMode; label: string }> = [
  { id: "credentials", label: "NIM & Password" },
  { id: "sso", label: "Google SSO" },
  { id: "token", label: "Token" },
];

function tryDecodeSsoCallback(raw: string): ParsedToken | null {
  if (!raw.includes("://")) return null;
  const ssoMatch = raw.match(/token=([A-Za-z0-9+/=_-]+)/);
  if (!ssoMatch?.[1]) return null;
  try {
    const decoded = atob(ssoMatch[1].replace(/-/g, "+").replace(/_/g, "/"));
    const [, token, privatetoken] = decoded.split(":::");
    if (!token) return null;
    return { token: token.trim(), privatetoken: privatetoken?.trim() || undefined };
  } catch {
    return null;
  }
}

function parseJsonToken(raw: string): ParsedToken {
  const parsed = JSON.parse(raw) as { token?: string; privatetoken?: string };
  if (!parsed.token) throw new Error("Field 'token' tidak ditemukan di JSON.");
  return {
    token: parsed.token.trim(),
    privatetoken: parsed.privatetoken?.trim() || undefined,
  };
}

function parseTokenPayload(rawInput: string): ParsedToken {
  const raw = rawInput.trim();
  if (!raw) throw new Error("Tempel token, link callback SSO, atau JSON terlebih dahulu.");
  const sso = tryDecodeSsoCallback(raw);
  if (sso) return sso;
  if (raw.startsWith("{")) return parseJsonToken(raw);
  return { token: raw };
}

function LoginBrandHeader() {
  return (
    <div className="fb-login-brand mb-6 text-center">
      <BrandMascot
        variant="character"
        className="fb-login-mascot mx-auto mb-2 h-16 w-16"
        label="BetterLMS"
      />
      <h1 className="fb-wordmark fb-login-title text-4xl tracking-tight">betterlms</h1>
      <p className="mt-1 text-xs font-medium text-blue-100/90 drop-shadow-xs">
        E-Learning Institut Teknologi Kalimantan
      </p>
    </div>
  );
}

function LoginModeTabs({
  mode,
  onSelect,
}: {
  mode: LoginMode;
  onSelect: (mode: LoginMode) => void;
}) {
  return (
    <div className="mb-4 grid grid-cols-3 overflow-hidden rounded-md border border-[#1d315c] shadow-xs">
      {MODE_TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onSelect(t.id)}
          className={cn("fb-seg-tab py-2 text-xs", mode === t.id && "fb-seg-tab-active")}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

function SsoInstructionsBox({ onLaunch }: { onLaunch: () => void }) {
  return (
    <div className="space-y-2 rounded-lg border border-[#1d315c] bg-white/95 p-3 text-xs text-[#1c1e21]">
      <p className="leading-relaxed text-[#475569]">
        Masuk lewat Google SSO ITK di browser, lalu kembali ke aplikasi.
      </p>
      <button
        type="button"
        onClick={onLaunch}
        className="fb-silver-btn inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs font-bold text-[#1a305e]"
      >
        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
        Buka Login Google SSO ITK
      </button>
    </div>
  );
}

function CredentialsFields({
  username,
  password,
  showPassword,
  onChangeUsername,
  onChangePassword,
  onTogglePassword,
}: {
  username: string;
  password: string;
  showPassword: boolean;
  onChangeUsername: (v: string) => void;
  onChangePassword: (v: string) => void;
  onTogglePassword: () => void;
}) {
  const toggleLabel = showPassword ? "Sembunyikan password" : "Tampilkan password";
  return (
    <motion.div
      key="credentials"
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.16, ease: EASE_ORGANIC }}
    >
      <input
        type="text"
        value={username}
        onChange={(e) => onChangeUsername(e.target.value)}
        placeholder="NIM / Username (mis. 10241050)"
        autoComplete="username"
        required
        className="w-full border-b border-[#d8dfea] px-3.5 py-3 text-sm text-[#1c1e21] placeholder-[#8b96a8] outline-none transition-colors focus:bg-[#f8faff]"
      />
      <div className="relative flex items-center">
        <input
          type={showPassword ? "text" : "password"}
          value={password}
          onChange={(e) => onChangePassword(e.target.value)}
          placeholder="Password"
          autoComplete="current-password"
          required
          className="w-full py-3 pr-11 pl-3.5 text-sm text-[#1c1e21] placeholder-[#8b96a8] outline-none transition-colors focus:bg-[#f8faff]"
        />
        <button
          type="button"
          onClick={onTogglePassword}
          title={toggleLabel}
          aria-label={toggleLabel}
          className="absolute right-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-[#475569] transition-colors hover:bg-[#edf2fa] hover:text-[#1d3566]"
        >
          {showPassword ? (
            <EyeOff className="h-4 w-4 shrink-0" />
          ) : (
            <Eye className="h-4 w-4 shrink-0" />
          )}
        </button>
      </div>
    </motion.div>
  );
}

function TokenTextareaField({
  mode,
  value,
  onChange,
}: {
  mode: Exclude<LoginMode, "credentials">;
  value: string;
  onChange: (v: string) => void;
}) {
  const placeholder =
    mode === "sso"
      ? "Tempel link betterlms://token=... atau token SSO"
      : "Tempel token Moodle atau respons JSON";
  return (
    <motion.div
      key={mode}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.16, ease: EASE_ORGANIC }}
    >
      <textarea
        rows={4}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required
        className="w-full resize-none p-3 font-mono text-xs text-[#1c1e21] placeholder-[#8b96a8] outline-none transition-colors focus:bg-[#f8faff]"
      />
    </motion.div>
  );
}

function useSsoDeepLinkCallback(onCallbackUrl: (url: string) => void) {
  useEffect(() => {
    const checkPending = () => {
      void takePendingDeepLink().then((url) => {
        if (url) onCallbackUrl(url);
      });
    };
    const onVisChange = () => {
      if (document.visibilityState === "visible") checkPending();
    };
    checkPending();
    window.addEventListener("focus", checkPending);
    document.addEventListener("visibilitychange", onVisChange);
    return () => {
      window.removeEventListener("focus", checkPending);
      document.removeEventListener("visibilitychange", onVisChange);
    };
  }, [onCallbackUrl]);
}

async function resolveSubmittedToken(spec: {
  mode: LoginMode;
  baseUrl: string;
  username: string;
  password: string;
  tokenInput: string;
}): Promise<ParsedToken> {
  if (spec.mode !== "credentials") {
    return parseTokenPayload(spec.tokenInput);
  }
  if (!spec.username.trim() || !spec.password) {
    throw new Error("Masukkan NIM dan password E-Learning ITK.");
  }
  return moodleLogin(spec.baseUrl, spec.username.trim(), spec.password);
}

function LoginReasonBanner({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: EASE_ORGANIC }}
      className="mb-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900"
    >
      {text}
    </motion.div>
  );
}

function LoginErrorBanner({ error }: { error: string | null }) {
  return (
    <SmoothCollapse isOpen={Boolean(error)}>
      <motion.div
        key={error}
        initial={{ x: -5 }}
        animate={{ x: [0, -4, 4, -2, 0] }}
        transition={{ duration: 0.3, ease: EASE_ORGANIC }}
        className="rounded-md border border-red-900/60 bg-red-600/90 px-3 py-2 text-xs font-medium text-white shadow-xs"
      >
        {error}
      </motion.div>
    </SmoothCollapse>
  );
}

function buildSsoLaunchUrl(baseUrl: string): string {
  const cleanBase = baseUrl.trim().replace(/\/+$/, "");
  const passport = String(Math.floor(Math.random() * 1000000));
  return `${cleanBase}/admin/tool/mobile/launch.php?service=moodle_mobile_app&passport=${passport}&urlscheme=betterlms`;
}

async function fetchSessionForToken(spec: {
  baseUrl: string;
  parsed: ParsedToken;
}): Promise<Session> {
  const info = await getSiteInfo(spec.baseUrl, spec.parsed.token);
  return {
    baseUrl: spec.baseUrl.trim().replace(/\/+$/, ""),
    token: spec.parsed.token,
    privatetoken: spec.parsed.privatetoken,
    userid: info.userid,
    username: info.username,
    fullname: info.fullname,
    userpictureurl: info.userpictureurl,
    sitename: info.sitename,
    usermaxuploadfilesize: info.usermaxuploadfilesize ?? 268435456,
  };
}

function LoginFormFooter({
  loading,
  onCancel,
}: {
  loading: boolean;
  onCancel?: () => void;
}) {
  return (
    <>
      <button
        type="submit"
        disabled={loading}
        className="fb-blue-btn w-full py-2.5 text-sm disabled:opacity-60"
      >
        {loading ? "Menghubungkan..." : "Masuk"}
      </button>

      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="fb-silver-btn w-full py-2 text-xs"
        >
          Batal
        </button>
      )}
    </>
  );
}

function scrollFocusedFieldIntoView(e: React.FocusEvent<HTMLFormElement>): void {
  const target = e.target;
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
    return;
  }
  window.setTimeout(() => {
    target.scrollIntoView({ behavior: "smooth", block: "center" });
  }, 180);
}

function LoginServerTrustBadge() {
  return (
    <div className="mt-4 flex items-center justify-center text-[0.6875rem] text-blue-100/90">
      <span className="inline-flex items-center gap-1">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
        Terhubung langsung ke kuliah.itk.ac.id
      </span>
    </div>
  );
}

export function LoginView({
  initialUsername = "",
  reasonBanner,
  onSuccess,
  onCancel,
}: LoginViewProps) {
  const [mode, setMode] = useState<LoginMode>("credentials");
  const baseUrl = DEFAULT_BASE_URL;
  const [username, setUsername] = useState(initialUsername);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [tokenInput, setTokenInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const completeTokenLogin = useCallback(
    async (parsed: ParsedToken) => {
      setError(null);
      setLoading(true);
      try {
        onSuccess(await fetchSessionForToken({ baseUrl, parsed }));
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    },
    [baseUrl, onSuccess]
  );

  const handleDeepLinkUrl = useCallback(
    (url: string) => {
      const parsed = tryDecodeSsoCallback(url);
      if (!parsed) return;
      setMode("sso");
      setTokenInput(url);
      void completeTokenLogin(parsed);
    },
    [completeTokenLogin]
  );

  useSsoDeepLinkCallback(handleDeepLinkUrl);

  async function handleLaunchSso() {
    setError(null);
    try {
      await openUrl(buildSsoLaunchUrl(baseUrl));
    } catch (err) {
      setError(`Gagal membuka browser SSO: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const parsed = await resolveSubmittedToken({
        mode,
        baseUrl,
        username,
        password,
        tokenInput,
      });
      await completeTokenLogin(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setLoading(false);
    }
  }

  return (
    <div
      className="safe-top safe-bottom flex h-dvh flex-col items-center overflow-y-auto overscroll-y-contain px-4"
      style={{
        background: "linear-gradient(180deg, #5c76ab 0%, #3b5998 42%, #294174 100%)",
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={SPRING_FLUID}
        className="fb-login-card my-auto w-full max-w-sm py-6 sm:py-8"
      >
        <LoginBrandHeader />
        <LoginReasonBanner text={reasonBanner} />

        <LoginModeTabs
          mode={mode}
          onSelect={(next) => {
            setMode(next);
            setError(null);
          }}
        />

        <form
          onSubmit={handleSubmit}
          onFocusCapture={scrollFocusedFieldIntoView}
          className="space-y-3"
        >
          <SmoothCollapse isOpen={mode === "sso"}>
            <SsoInstructionsBox onLaunch={() => void handleLaunchSso()} />
          </SmoothCollapse>

          <div className="overflow-hidden rounded-lg border border-[#1d315c] bg-white shadow-[inset_0_1px_2px_rgba(0,0,0,0.22),0_1px_0_rgba(255,255,255,0.22)]">
            <AnimatePresence mode="wait" initial={false}>
              {mode === "credentials" ? (
                <CredentialsFields
                  username={username}
                  password={password}
                  showPassword={showPassword}
                  onChangeUsername={setUsername}
                  onChangePassword={setPassword}
                  onTogglePassword={() => setShowPassword((v) => !v)}
                />
              ) : (
                <TokenTextareaField mode={mode} value={tokenInput} onChange={setTokenInput} />
              )}
            </AnimatePresence>
          </div>

          <LoginErrorBanner error={error} />
          <LoginFormFooter loading={loading} onCancel={onCancel} />
        </form>

        <LoginServerTrustBadge />
      </motion.div>
    </div>
  );
}
