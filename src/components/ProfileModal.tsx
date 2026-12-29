// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import {
  Building2,
  Camera,
  Clock,
  ExternalLink,
  Loader2,
  Mail,
  MapPin,
  User,
  X,
} from "lucide-react";
import { MoodleHtml } from "@/components/MoodleHtml";
import { ModalShell } from "@/components/MotionPrimitives";
import { uploadDraftFile } from "@/lib/moodle";
import {
  getUserProfile,
  resolveMoodleAvatarUrl,
  updateUserProfilePicture,
} from "@/lib/moodleEcosystem";
import type { Session, UserProfile } from "@/lib/types";
import { cn, formatDateTime, stripHtml } from "@/lib/utils";

const AVATAR_SIZE_CLASSES = {
  sm: "h-8 w-8 text-xs",
  md: "h-11 w-11 text-sm",
  lg: "h-16 w-16 text-lg",
} as const;

function getUserInitials(fullname: string): string {
  const parts = fullname.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "M";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function UserAvatar({
  url,
  fullname,
  size = "md",
  className,
}: {
  url?: string;
  fullname: string;
  size?: keyof typeof AVATAR_SIZE_CLASSES;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  const showImg = Boolean(url) && !failed;
  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#2f477a] bg-gradient-to-b from-[#6d84b4] to-[#3b5998] font-extrabold text-white shadow-xs",
        AVATAR_SIZE_CLASSES[size],
        className
      )}
    >
      {showImg ? (
        <img
          src={url}
          alt={fullname}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{getUserInitials(fullname)}</span>
      )}
    </div>
  );
}

interface ProfileDetailItem {
  label: string;
  value: string;
  Icon: typeof Mail;
}

function formatOptionalTimestamp(ts?: number): string {
  return ts && ts > 0 ? formatDateTime(ts) : "";
}

function joinNonEmpty(parts: Array<string | undefined>, sep: string): string {
  return parts.filter(Boolean).join(sep);
}

function buildProfileDetails(profile: UserProfile | null): ProfileDetailItem[] {
  if (!profile) return [];
  const candidates: ProfileDetailItem[] = [
    { label: "Email", value: profile.email ?? "", Icon: Mail },
    { label: "Program Studi", value: profile.department ?? "", Icon: Building2 },
    {
      label: "Lokasi",
      value: joinNonEmpty([profile.city, profile.country], ", "),
      Icon: MapPin,
    },
    { label: "Akses Pertama", value: formatOptionalTimestamp(profile.firstaccess), Icon: Clock },
    { label: "Akses Terakhir", value: formatOptionalTimestamp(profile.lastaccess), Icon: Clock },
  ];
  return candidates.filter((item) => Boolean(item.value));
}

function ProfileHeroCard({
  avatarUrl,
  fullname,
  username,
  institution,
  uploadingAvatar,
  onChangeAvatar,
}: {
  avatarUrl?: string;
  fullname: string;
  username: string;
  institution?: string;
  uploadingAvatar: boolean;
  onChangeAvatar: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#c3cde0] bg-white p-3.5">
      <div className="flex min-w-0 items-center gap-3">
        <UserAvatar url={avatarUrl} fullname={fullname} size="lg" />
        <div className="min-w-0">
          <p className="truncate text-base font-extrabold text-[#1d3566]">{fullname}</p>
          <p className="text-xs font-medium text-[#475569]">NIM {username}</p>
          {institution && (
            <p className="mt-0.5 truncate text-xs text-[#475569]">{institution}</p>
          )}
        </div>
      </div>

      <button
        type="button"
        disabled={uploadingAvatar}
        onClick={onChangeAvatar}
        className="fb-silver-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-60"
      >
        {uploadingAvatar ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
        ) : (
          <Camera className="h-3.5 w-3.5 shrink-0 text-[#3b5998]" />
        )}
        {uploadingAvatar ? "Mengunggah..." : "Ganti Foto"}
      </button>
    </div>
  );
}

function ProfileDetailsGrid({ items }: { items: ProfileDetailItem[] }) {
  if (items.length === 0) return null;
  return (
    <div className="grid gap-2.5 sm:grid-cols-2">
      {items.map(({ label, value, Icon }) => (
        <div key={label} className="rounded border border-[#d8dfea] bg-white px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-[0.6875rem] font-bold text-[#475569]">
            <Icon className="h-3.5 w-3.5 shrink-0 text-[#3b5998]" />
            {label}
          </p>
          <p className="mt-0.5 break-words text-xs font-bold text-[#1c1e21]">{value}</p>
        </div>
      ))}
    </div>
  );
}

function ProfileBioSection({
  html,
  session,
  onOpenWeb,
}: {
  html?: string;
  session: Session;
  onOpenWeb: (url: string) => void;
}) {
  if (!html || !stripHtml(html)) return null;
  return (
    <div className="rounded border border-[#d8dfea] bg-white p-3 text-xs">
      <p className="mb-1.5 text-[0.6875rem] font-extrabold tracking-wide text-[#3b5998] uppercase">
        Deskripsi
      </p>
      <MoodleHtml
        html={html}
        baseUrl={session.baseUrl}
        token={session.token}
        onOpenWeb={onOpenWeb}
      />
    </div>
  );
}

function ProfileCustomFields({
  fields,
}: {
  fields?: UserProfile["customfields"];
}) {
  const populated = (fields ?? []).filter((f) => Boolean(stripHtml(f.value)));
  if (populated.length === 0) return null;

  return (
    <div className="rounded border border-[#d8dfea] bg-white p-3">
      <p className="mb-2 text-[0.6875rem] font-extrabold tracking-wide text-[#3b5998] uppercase">
        Informasi Tambahan
      </p>
      <div className="space-y-1.5 text-xs">
        {populated.map((f) => (
          <div key={f.shortname} className="flex flex-wrap justify-between gap-2">
            <span className="text-[#475569]">{f.name}</span>
            <span className="font-bold text-[#1c1e21]">{stripHtml(f.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function useLoadedProfile(session: Session) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getUserProfile(session)
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch(() => {
        if (active) setProfile(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session]);

  return { profile, setProfile, loading };
}

interface ProfileModalProps {
  session: Session;
  onClose: () => void;
  onOpenWeb: (url: string, title?: string) => void;
  onAvatarUpdated: (update: { url?: string }) => void;
  onToast: (msg: string) => void;
}

export function ProfileModal({
  session,
  onClose,
  onOpenWeb,
  onAvatarUpdated,
  onToast,
}: ProfileModalProps) {
  const { profile, setProfile, loading } = useLoadedProfile(session);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  async function handleChangeAvatar() {
    try {
      const picked = await open({
        multiple: false,
        title: "Pilih Foto Profil Baru",
        filters: [{ name: "Gambar", extensions: ["png", "jpg", "jpeg", "webp"] }],
      });
      if (!picked || Array.isArray(picked)) return;
      setUploadingAvatar(true);
      const uploaded = await uploadDraftFile(session, picked);
      const updated = await updateUserProfilePicture(session, {
        draftItemId: uploaded.itemid,
      });
      if (!updated.success) throw new Error("Server tidak memperbarui foto profil.");

      const nextUrl = updated.profileimageurl;
      setProfile((prev) =>
        prev ? { ...prev, profileimageurl: nextUrl ?? prev.profileimageurl } : prev
      );
      onAvatarUpdated({ url: nextUrl });
      onToast("Foto profil berhasil diperbarui.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      onToast(`Gagal mengubah foto profil: ${msg}`);
    } finally {
      setUploadingAvatar(false);
    }
  }

  const avatarUrl = resolveMoodleAvatarUrl({
    rawUrl: profile?.profileimageurl || session.userpictureurl,
    session,
  });
  const fullname = profile?.fullname || session.fullname;
  const username = profile?.username || session.username;

  return (
    <ModalShell
      onClose={onClose}
      backdropClassName="safe-top fixed inset-0 z-50 flex items-end justify-center bg-[#1a253b]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      panelClassName="safe-bottom flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-lg border border-[#1d315c] bg-white text-[#1c1e21] shadow-2xl sm:rounded-lg"
    >
      <div className="fb-navbar flex items-center justify-between gap-2 px-4 py-2.5 text-white">
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 shrink-0" />
          <h2 className="text-sm font-bold">Profil Mahasiswa</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Tutup"
          aria-label="Tutup profil"
          className="fb-nav-btn inline-flex shrink-0 items-center justify-center p-1"
        >
          <X className="h-3.5 w-3.5 shrink-0" />
        </button>
      </div>

      <div
        data-ptr-ignore="true"
        className="flex-1 space-y-3.5 overflow-y-auto overscroll-y-contain bg-[#f7f9fc] p-4"
      >
        <ProfileHeroCard
          avatarUrl={avatarUrl}
          fullname={fullname}
          username={username}
          institution={profile?.institution}
          uploadingAvatar={uploadingAvatar}
          onChangeAvatar={() => void handleChangeAvatar()}
        />

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#475569]">
            <Loader2 className="h-4 w-4 animate-spin text-[#3b5998]" />
            Memuat detail profil...
          </div>
        ) : (
          <>
            <ProfileDetailsGrid items={buildProfileDetails(profile)} />
            <ProfileBioSection
              html={profile?.description}
              session={session}
              onOpenWeb={(url) => onOpenWeb(url)}
            />
            <ProfileCustomFields fields={profile?.customfields} />
          </>
        )}
      </div>

      <div className="fb-silver-bar flex flex-wrap items-center justify-between gap-2 border-t border-[#c5cedd] px-4 py-2.5">
        <button
          type="button"
          onClick={onClose}
          className="fb-silver-btn px-3 py-1.5 text-xs"
        >
          Tutup
        </button>
        <button
          type="button"
          onClick={() => onOpenWeb(`${session.baseUrl}/user/edit.php`, "Edit Profil")}
          className="fb-blue-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
        >
          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
          Edit Profil di Web
        </button>
      </div>
    </ModalShell>
  );
}
