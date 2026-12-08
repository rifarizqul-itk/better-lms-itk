import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { DEFAULT_BASE_URL, getSiteInfo, moodleLogin } from "@/lib/moodle";
import type { Session } from "@/lib/types";
import { cn } from "@/lib/utils";

interface LoginViewProps {
  onSuccess: (session: Session) => void;
}

export function LoginView({ onSuccess }: LoginViewProps) {
  const [mode, setMode] = useState<"credentials" | "token">("credentials");
  const [baseUrl, setBaseUrl] = useState(DEFAULT_BASE_URL);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [showServer, setShowServer] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        const raw = tokenInput.trim();
        if (!raw) throw new Error("Tempel token atau JSON dari /login/token.php.");
        if (raw.startsWith("{")) {
          const parsed = JSON.parse(raw) as { token?: string; privatetoken?: string };
          if (!parsed.token) throw new Error("Field 'token' tidak ditemukan di JSON.");
          token = parsed.token.trim();
          privatetoken = parsed.privatetoken?.trim() || undefined;
        } else {
          token = raw;
        }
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

  return (
    <div
      className="safe-top safe-bottom flex min-h-screen flex-col items-center justify-center px-4"
      style={{
        background:
          "linear-gradient(180deg, #5c76ab 0%, #3b5998 42%, #294174 100%)",
      }}
    >
      <div className="w-full max-w-sm py-8">
        {/* Classic Wordmark */}
        <div className="mb-7 text-center">
          <h1 className="fb-wordmark text-4xl tracking-tight">betterlms</h1>
          <p className="mt-1 text-xs font-medium text-blue-100/90 drop-shadow-xs">
            E-Learning Institut Teknologi Kalimantan
          </p>
        </div>

        {/* Mode Segmented Switcher */}
        <div className="mb-4 grid grid-cols-2 overflow-hidden rounded-md border border-[#1d315c] shadow-xs">
          <button
            type="button"
            onClick={() => {
              setMode("credentials");
              setError(null);
            }}
            className={cn(
              "fb-seg-tab py-2 text-xs",
              mode === "credentials" && "fb-seg-tab-active"
            )}
          >
            NIM & Password
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("token");
              setError(null);
            }}
            className={cn(
              "fb-seg-tab py-2 text-xs",
              mode === "token" && "fb-seg-tab-active"
            )}
          >
            Token Manual
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Classic iOS 4 Grouped White Input Box */}
          <div className="overflow-hidden rounded-lg border border-[#1d315c] bg-white shadow-[inset_0_1px_2px_rgba(0,0,0,0.22),0_1px_0_rgba(255,255,255,0.22)]">
            {mode === "credentials" ? (
              <>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="NIM / Username (mis. 10241050)"
                  autoComplete="username"
                  required
                  className="w-full border-b border-[#d8dfea] px-3.5 py-3 text-sm text-[#1c1e21] placeholder-[#8b96a8] outline-none"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  autoComplete="current-password"
                  required
                  className="w-full px-3.5 py-3 text-sm text-[#1c1e21] placeholder-[#8b96a8] outline-none"
                />
              </>
            ) : (
              <textarea
                rows={4}
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder='Tempel token atau JSON {"token":"...","privatetoken":"..."}'
                required
                className="w-full resize-none p-3 font-mono text-xs text-[#1c1e21] placeholder-[#8b96a8] outline-none"
              />
            )}
          </div>

          {showServer && (
            <div className="overflow-hidden rounded-lg border border-[#1d315c] bg-white shadow-inner">
              <input
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-xs text-[#1c1e21] outline-none"
              />
            </div>
          )}

          {error && (
            <div className="rounded-md border border-red-900/60 bg-red-600/90 px-3 py-2 text-xs font-medium text-white shadow-xs">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="fb-blue-btn w-full py-2.5 text-sm disabled:opacity-60"
          >
            {loading ? "Menghubungkan..." : "Log In"}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between text-[11px] text-blue-100/85">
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
      </div>
    </div>
  );
}
