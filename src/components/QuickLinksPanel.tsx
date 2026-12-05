import { useState } from "react";
import { ArrowUpRight, Plus, Trash2 } from "lucide-react";
import type { QuickLink } from "@/lib/types";

interface QuickLinksPanelProps {
  quickLinks: QuickLink[];
  variant: "sidebar" | "card";
  onOpenWeb: (url: string) => void;
  onAdd: (link: Omit<QuickLink, "id">) => void;
  onRemove: (id: string) => void;
}

export function QuickLinksPanel({
  quickLinks,
  variant,
  onOpenWeb,
  onAdd,
  onRemove,
}: QuickLinksPanelProps) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !url.trim()) return;
    const normalized = url.trim().startsWith("http")
      ? url.trim()
      : `https://${url.trim()}`;
    onAdd({ title: title.trim(), url: normalized, type: "url" });
    setTitle("");
    setUrl("");
    setAdding(false);
  }

  const formEl = adding && (
    <form
      onSubmit={handleSubmit}
      className="mb-2 space-y-1.5 rounded border border-[#b4bcc8] bg-white p-2 shadow-xs"
    >
      <input
        type="text"
        placeholder="Nama (mis. SIAKAD ITK)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="w-full rounded border border-[#c6cedb] px-2 py-1 text-xs outline-none focus:border-[#3b5998]"
        required
      />
      <input
        type="text"
        placeholder="https://..."
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        className="w-full rounded border border-[#c6cedb] px-2 py-1 text-xs outline-none focus:border-[#3b5998]"
        required
      />
      <div className="flex justify-end gap-1.5">
        <button
          type="button"
          onClick={() => setAdding(false)}
          className="fb-silver-btn px-2 py-0.5 text-[11px]"
        >
          Batal
        </button>
        <button type="submit" className="fb-blue-btn px-2 py-0.5 text-[11px]">
          Simpan
        </button>
      </div>
    </form>
  );

  if (variant === "sidebar") {
    return (
      <div className="mt-auto border-t border-[#c5cedd] px-2.5 py-3">
        <div className="mb-1.5 flex items-center justify-between px-2">
          <p className="text-[10px] font-extrabold tracking-wider text-[#5b6b86] uppercase">
            Quick Links
          </p>
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="fb-link inline-flex items-center gap-0.5 text-[11px] font-bold hover:underline"
          >
            <Plus className="h-3 w-3" />
            Tambah
          </button>
        </div>
        {formEl}
        {quickLinks.length === 0 ? (
          <p className="px-2 text-[11px] text-[#475569]">
            Simpan link SIAKAD, Drive, atau forum favoritmu.
          </p>
        ) : (
          <div className="space-y-0.5">
            {quickLinks.map((ql) => (
              <div
                key={ql.id}
                className="group flex items-center justify-between rounded px-2 py-1 text-xs hover:bg-white/70"
              >
                <button
                  type="button"
                  onClick={() => ql.url && onOpenWeb(ql.url)}
                  className="fb-link flex min-w-0 items-center gap-1 truncate font-bold hover:underline"
                >
                  <span className="truncate">{ql.title}</span>
                  <ArrowUpRight className="h-3 w-3 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(ql.id)}
                  className="text-[#5a677d] opacity-0 group-hover:opacity-100 hover:text-red-600"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <section className="fb-panel overflow-hidden">
      <div className="fb-section-header flex items-center justify-between px-3.5 py-2 text-xs">
        <span>Quick Links</span>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="fb-header-chip-btn inline-flex items-center gap-0.5 px-2 py-0.5 text-[11px]"
        >
          <Plus className="h-3 w-3" />
          Tambah
        </button>
      </div>
      <div className="p-3">
        {formEl}
        {quickLinks.length === 0 ? (
          <p className="text-xs text-[#475569]">
            Belum ada Quick Link. Tambahkan link SIAKAD atau folder tugasmu.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {quickLinks.map((ql) => (
              <div
                key={ql.id}
                className="flex items-center gap-1 rounded border border-[#cfd7e6] bg-[#edeff4] px-2.5 py-1 text-xs"
              >
                <button
                  type="button"
                  onClick={() => ql.url && onOpenWeb(ql.url)}
                  className="fb-link inline-flex items-center gap-1 font-bold"
                >
                  {ql.title}
                  <ArrowUpRight className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(ql.id)}
                  className="ml-1 text-[#5a677d] hover:text-red-600"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
