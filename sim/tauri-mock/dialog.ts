// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { emitSimNativeEvent } from "../simConfig";

interface DialogOpenOptions {
  directory?: boolean;
  multiple?: boolean;
  title?: string;
}

export async function open(
  options?: DialogOpenOptions
): Promise<string | string[] | null> {
  if (options?.directory) {
    const mockDir = "C:\\Simulasi\\BetterLMS\\Downloads";
    emitSimNativeEvent({
      kind: "dialog",
      title: options.title ?? "Pilih Folder (Simulasi)",
      detail: `Folder dipilih: ${mockDir}`,
    });
    return mockDir;
  }

  const singleFile = "C:\\Simulasi\\Berkas\\Laporan_Tugas_ITK_Simulasi.pdf";
  const multiFiles = [
    singleFile,
    "C:\\Simulasi\\Berkas\\Screenshot_Responsive_UI.png",
  ];
  const result = options?.multiple ? multiFiles : singleFile;
  emitSimNativeEvent({
    kind: "dialog",
    title: options?.title ?? "Pilih Berkas (Simulasi)",
    detail: Array.isArray(result) ? `${result.length} berkas simulasi dipilih` : singleFile,
  });
  return result;
}
