// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useCallback, useEffect, useState } from "react";
import { checkForAppUpdate, type AvailableUpdate } from "@/lib/updater";

export interface AppUpdaterState {
  availableUpdate: AvailableUpdate | null;
  modalOpen: boolean;
  isAutoPrompt: boolean;
  checking: boolean;
  checkNow: () => Promise<void>;
  openUpdateModal: () => void;
  closeUpdateModal: () => void;
}

function useAutoUpdateCheck(
  enabled: boolean,
  onFound: (found: AvailableUpdate) => void
) {
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void checkForAppUpdate({ auto: true })
        .then((found) => {
          if (!cancelled && found) onFound(found);
        })
        .catch(() => {
          // Silent on automatic background check errors (e.g. offline)
        });
    }, 2500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [enabled, onFound]);
}

export function useAppUpdater(opts: {
  enabled: boolean;
  onToast: (msg: string) => void;
}): AppUpdaterState {
  const { enabled, onToast } = opts;
  const [availableUpdate, setAvailableUpdate] = useState<AvailableUpdate | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [isAutoPrompt, setIsAutoPrompt] = useState(false);
  const [checking, setChecking] = useState(false);

  const handleAutoFound = useCallback((found: AvailableUpdate) => {
    setAvailableUpdate(found);
    setIsAutoPrompt(true);
    setModalOpen(true);
  }, []);

  useAutoUpdateCheck(enabled, handleAutoFound);

  const checkNow = useCallback(async () => {
    if (checking) return;
    setChecking(true);
    try {
      const found = await checkForAppUpdate({ auto: false });
      if (found) {
        setAvailableUpdate(found);
        setIsAutoPrompt(false);
        setModalOpen(true);
      } else {
        setAvailableUpdate(null);
        onToast("Aplikasi sudah menggunakan versi terbaru.");
      }
    } catch (err) {
      onToast(
        `Gagal memeriksa pembaruan: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setChecking(false);
    }
  }, [checking, onToast]);

  const openUpdateModal = useCallback(() => {
    if (!availableUpdate) return;
    setIsAutoPrompt(false);
    setModalOpen(true);
  }, [availableUpdate]);

  const closeUpdateModal = useCallback(() => {
    setModalOpen(false);
  }, []);

  return {
    availableUpdate,
    modalOpen,
    isAutoPrompt,
    checking,
    checkNow,
    openUpdateModal,
    closeUpdateModal,
  };
}
