// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useState } from "react";
import { ArrowUpRight, Plus, Trash2 } from "lucide-react";
import { SmoothCollapse } from "@/components/MotionPrimitives";
import type { QuickLink } from "@/lib/types";

interface QuickLinksPanelProps {
  quickLinks: QuickLink[];
  variant: "sidebar" | "card";
  onOpenWeb: (url: string) => void;
  onAdd: (link: Omit<QuickLink, "id">) => void;
  onRemove: (id: string) => void;
}

interface QuickLinkDraft {
  title: string;
  url: string;
}

interface QuickLinkViewProps {
  quickLinks: QuickLink[];
  formEl: React.ReactNode;
  onToggleAdd: () => void;
  onOpenLink: (ql: QuickLink) => void;
  onDeleteLink: (ql: QuickLink) => void;
}

const ITEM_STYLES = {
  sidebar: {
    row: "group flex items-center justify-between rounded px-2 py-1 text-xs transition-colors hover:bg-white/70",
    link: "fb-link flex min-w-0 items-center gap-1 truncate font-bold hover:underline",
    label: "truncate",
    remove: "text-[#5a677d] opacity-0 transition-opacity group-hover:opacity-100 hover:text-red-600",
  },
  card: {
    row: "flex items-center gap-1 rounded border border-[#cfd7e6] bg-[#edeff4] px-2.5 py-1 text-xs",
    link: "fb-link inline-flex items-center gap-1 font-bold",
    label: "",
    remove: "ml-1 text-[#5a677d] hover:text-red-600",
  },
} as const;

function AddQuickLinkForm({
  isOpen,
  draft,
  onChangeDraft,
  onCancel,
  onSubmit,
}: {
  isOpen: boolean;
  draft: QuickLinkDraft;
  onChangeDraft: (next: QuickLinkDraft) => void;
  onCancel: () => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  return (
    <SmoothCollapse isOpen={isOpen}>
      <form
        onSubmit={onSubmit}
        className="mb-2 space-y-1.5 rounded border border-[#b4bcc8] bg-white p-2 shadow-xs"
      >
        <input
          type="text"
          placeholder="Nama (mis. SIAKAD ITK)"
          value={draft.title}
          onChange={(e) => onChangeDraft({ ...draft, title: e.target.value })}
          className="w-full rounded border border-[#c6cedb] px-2 py-1 text-xs outline-none transition-colors focus:border-[#3b5998]"
          required
        />
        <input
          type="text"
          placeholder="https://..."
          value={draft.url}
          onChange={(e) => onChangeDraft({ ...draft, url: e.target.value })}
          className="w-full rounded border border-[#c6cedb] px-2 py-1 text-xs outline-none transition-colors focus:border-[#3b5998]"
          required
        />
        <div className="flex justify-end gap-1.5">
          <button type="button" onClick={onCancel} className="fb-silver-btn px-2 py-0.5 text-[0.6875rem]">
            Batal
          </button>
          <button type="submit" className="fb-blue-btn px-2 py-0.5 text-[0.6875rem]">
            Simpan
          </button>
        </div>
      </form>
    </SmoothCollapse>
  );
}

function QuickLinkItem({
  ql,
  variant,
  onOpenLink,
  onDeleteLink,
}: {
  ql: QuickLink;
  variant: "sidebar" | "card";
  onOpenLink: (ql: QuickLink) => void;
  onDeleteLink: (ql: QuickLink) => void;
}) {
  const styles = ITEM_STYLES[variant];
  return (
    <div className={styles.row}>
      <button type="button" onClick={() => onOpenLink(ql)} className={styles.link}>
        <span className={styles.label}>{ql.title}</span>
        <ArrowUpRight className="h-3 w-3 shrink-0" />
      </button>
      <button type="button" onClick={() => onDeleteLink(ql)} className={styles.remove}>
        <Trash2 className="h-3 w-3" />
      </button>
    </div>
  );
}

function SidebarQuickLinks({
  quickLinks,
  formEl,
  onToggleAdd,
  onOpenLink,
  onDeleteLink,
}: QuickLinkViewProps) {
  return (
    <div className="mt-auto border-t border-[#c5cedd] px-2.5 py-3">
      <div className="mb-1.5 flex items-center justify-between px-2">
        <p className="text-[0.625rem] font-extrabold tracking-wider text-[#5b6b86] uppercase">
          Tautan Cepat
        </p>
        <button
          type="button"
          onClick={onToggleAdd}
          className="fb-link inline-flex items-center gap-0.5 text-[0.6875rem] font-bold hover:underline"
        >
          <Plus className="h-3 w-3" />
          Tambah
        </button>
      </div>
      {formEl}
      {quickLinks.length === 0 ? (
        <p className="px-2 text-[0.6875rem] text-[#475569]">Belum ada tautan.</p>
      ) : (
        <div className="space-y-0.5">
          {quickLinks.map((ql) => (
            <QuickLinkItem
              key={ql.id}
              ql={ql}
              variant="sidebar"
              onOpenLink={onOpenLink}
              onDeleteLink={onDeleteLink}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function CardQuickLinks({
  quickLinks,
  formEl,
  onToggleAdd,
  onOpenLink,
  onDeleteLink,
}: QuickLinkViewProps) {
  return (
    <section className="fb-panel overflow-hidden">
      <div className="fb-section-header flex items-center justify-between px-3.5 py-2 text-xs">
        <span>Tautan Cepat</span>
        <button
          type="button"
          onClick={onToggleAdd}
          className="fb-header-chip-btn inline-flex items-center gap-0.5 px-2 py-0.5 text-[0.6875rem]"
        >
          <Plus className="h-3 w-3" />
          Tambah
        </button>
      </div>
      <div className="p-3">
        {formEl}
        {quickLinks.length === 0 ? (
          <p className="text-xs text-[#475569]">Belum ada tautan.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {quickLinks.map((ql) => (
              <QuickLinkItem
                key={ql.id}
                ql={ql}
                variant="card"
                onOpenLink={onOpenLink}
                onDeleteLink={onDeleteLink}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function QuickLinksPanel({
  quickLinks,
  variant,
  onOpenWeb,
  onAdd,
  onRemove,
}: QuickLinksPanelProps) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<QuickLinkDraft>({ title: "", url: "" });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const title = draft.title.trim();
    const rawUrl = draft.url.trim();
    if (!title || !rawUrl) return;
    const url = rawUrl.startsWith("http") ? rawUrl : `https://${rawUrl}`;
    onAdd({ title, url, type: "url" });
    setDraft({ title: "", url: "" });
    setAdding(false);
  }

  const viewProps: QuickLinkViewProps = {
    quickLinks,
    onToggleAdd: () => setAdding((v) => !v),
    onOpenLink: (ql) => {
      if (ql.url) onOpenWeb(ql.url);
    },
    onDeleteLink: (ql) => onRemove(ql.id),
    formEl: (
      <AddQuickLinkForm
        isOpen={adding}
        draft={draft}
        onChangeDraft={setDraft}
        onCancel={() => setAdding(false)}
        onSubmit={handleSubmit}
      />
    ),
  };

  return variant === "sidebar" ? (
    <SidebarQuickLinks {...viewProps} />
  ) : (
    <CardQuickLinks {...viewProps} />
  );
}
