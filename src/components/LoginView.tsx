import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { BrandMascot } from "@/components/BrandMascot";
import { EASE_ORGANIC, SmoothCollapse, SPRING_FLUID } from "@/components/MotionPrimitives";
import { DEFAULT_BASE_URL, getSiteInfo, moodleLogin } from "@/lib/moodle";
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

function LoginModeTabs({
  mode,
  modeTabs,
  onSelect,
}: {
  mode: LoginMode;
  modeTabs: Array<{ id: LoginMode; label: string }>;
  onSelect: (mode: LoginMode) => void;
}) {
  return (
    <div className="mb-4 grid grid-cols-3 overflow-hidden rounded-md border border-[#1d315c] shadow-xs">
      {modeTabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onSelect(t.id)}
          className={cn(
            "fb-seg-tab py-2 text-xs",
            mode === t.id && "fb-seg-tab-active"
          )}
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
        1. Klik tombol di bawah untuk login Google SSO ITK di browser.
        <br />
        2. Setelah berhasil, salin link callback{" "}
        <code className="font-mono text-[0.6875rem]">betterlms://token=...</code> atau token ke kolom berikut.
      </p>
      <button
        type="button"
        onClick={onLaunch}
        className="fb-silver-btn inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs font-bold text-[#1a305e]"
      >
        <ExternalLink className="h-3.5 w-3.5" />
        Buka Login Google SSO ITK
      </button>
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
  const [baseUrl, setBaseUrl] = useState(DEFAULT_BASE_URL);
  const [username, setUsername] = useState(initialUsername);
  const [password, setPassword] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [showServer, setShowServer] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLaunchSso() {
    setError(null);
    const cleanBase = baseUrl.trim().replace(/\/+$/, "");
    const passport = String(Math.floor(Math.random() * 1000000));
    const launchUrl = `${cleanBase}/admin/tool/mobile/launch.php?service=moodle_mobile_app&passport=${passport}&urlscheme=betterlms`;
    try {
      await openUrl(launchUrl);
    } catch (err) {
      setError(`Gagal membuka browser SSO: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      let token = "";
      let privatetoken: string | undefined;

      if (mode === "credentials") {
        if (!username.trim() || !password) {
          throw new Error("Masukkan NIM dan password E-Learning ITK.");
        }
        const res = await moodleLogin(baseUrl, username.trim(), password);
        token = res.token;
        privatetoken = res.privatetoken;
      } else {
        const parsed = parseTokenPayload(tokenInput);
        token = parsed.token;
        privatetoken = parsed.privatetoken;
      }

      const info = await getSiteInfo(baseUrl, token);
      onSuccess({
        baseUrl: baseUrl.trim().replace(/\/+$/, ""),
        token,
        privatetoken,
        userid: info.userid,
        username: info.username,
        fullname: info.fullname,
        userpictureurl: info.userpictureurl,
        sitename: info.sitename,
        usermaxuploadfilesize: info.usermaxuploadfilesize ?? 268435456,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  const modeTabs: Array<{ id: LoginMode; label: string }> = [
    { id: "credentials", label: "NIM & Password" },
    { id: "sso", label: "Google SSO" },
    { id: "token", label: "Token" },
  ];

  return (
    <div
      className="safe-top safe-bottom flex h-dvh flex-col items-center justify-center overflow-y-auto overscroll-y-contain px-4"
      style={{
        background:
          "linear-gradient(180deg, #5c76ab 0%, #3b5998 42%, #294174 100%)",
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={SPRING_FLUID}
        className="w-full max-w-sm py-8"
      >
        <div className="mb-6 text-center">
          <BrandMascot
            variant="character"
            className="mx-auto mb-2 h-16 w-16"
            label="Better LMS ITK"
          />
          <h1 className="fb-wordmark text-4xl tracking-tight">betterlms</h1>
          <p className="mt-1 text-xs font-medium text-blue-100/90 drop-shadow-xs">
            E-Learning Institut Teknologi Kalimantan
          </p>
        </div>

        {reasonBanner && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASE_ORGANIC }}
            className="mb-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900"
          >
            {reasonBanner}
          </motion.div>
        )}

        <LoginModeTabs
          mode={mode}
          modeTabs={modeTabs}
          onSelect={(next) => {
            setMode(next);
            setError(null);
          }}
        />

        <form onSubmit={handleSubmit} className="space-y-3">
          <SmoothCollapse isOpen={mode === "sso"}>
            <SsoInstructionsBox onLaunch={() => void handleLaunchSso()} />
          </SmoothCollapse>

          <div className="overflow-hidden rounded-lg border border-[#1d315c] bg-white shadow-[inset_0_1px_2px_rgba(0,0,0,0.22),0_1px_0_rgba(255,255,255,0.22)]">
            <AnimatePresence mode="wait" initial={false}>
              {mode === "credentials" ? (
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
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="NIM / Username (mis. 10241050)"
                    autoComplete="username"
                    required
                    className="w-full border-b border-[#d8dfea] px-3.5 py-3 text-sm text-[#1c1e21] placeholder-[#8b96a8] outline-none transition-colors focus:bg-[#f8faff]"
                  />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    autoComplete="current-password"
                    required
                    className="w-full px-3.5 py-3 text-sm text-[#1c1e21] placeholder-[#8b96a8] outline-none transition-colors focus:bg-[#f8faff]"
                  />
                </motion.div>
              ) : (
                <motion.div
                  key={mode}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: EASE_ORGANIC }}
                >
                  <textarea
                    rows={4}
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder={
                      mode === "sso"
                        ? "Tempel link betterlms://token=... atau token hasil login SSO"
                        : 'Tempel token atau JSON {"token":"...","privatetoken":"..."}'
                    }
                    required
                    className="w-full resize-none p-3 font-mono text-xs text-[#1c1e21] placeholder-[#8b96a8] outline-none transition-colors focus:bg-[#f8faff]"
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <SmoothCollapse isOpen={showServer}>
            <div className="overflow-hidden rounded-lg border border-[#1d315c] bg-white shadow-inner">
              <input
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-xs text-[#1c1e21] outline-none"
              />
            </div>
          </SmoothCollapse>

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

          <button
            type="submit"
            disabled={loading}
            className="fb-blue-btn w-full py-2.5 text-sm disabled:opacity-60"
          >
            {loading ? "Menghubungkan..." : "Log In"}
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
        </form>

        <div className="mt-4 flex items-center justify-between text-[0.6875rem] text-blue-100/85">
          <button
            type="button"
            onClick={() => setShowServer((v) => !v)}
            className="underline decoration-blue-200/50 underline-offset-2 hover:text-white"
          >
            {showServer ? "Sembunyikan Server" : "Ubah URL Server"}
          </button>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
            Langsung ke kuliah.itk.ac.id
          </span>
        </div>
      </motion.div>
    </div>
  );
}
