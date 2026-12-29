// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useRef, useState } from "react";
import { GlobalWorkerOptions, getDocument, type PDFDocumentProxy, type PDFPageProxy } from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const PDF_MIN_ZOOM = 0.6;
const PDF_MAX_ZOOM = 2.4;
const PDF_ZOOM_STEP = 0.2;

function clampPdfZoom(next: number): number {
  const rounded = Math.round(next * 10) / 10;
  return Math.min(PDF_MAX_ZOOM, Math.max(PDF_MIN_ZOOM, rounded));
}

function PdfToolbar({
  pageNum,
  numPages,
  zoom,
  onPrevPage,
  onNextPage,
  onZoomOut,
  onZoomReset,
  onZoomIn,
}: {
  pageNum: number;
  numPages: number;
  zoom: number;
  onPrevPage: () => void;
  onNextPage: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onZoomIn: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#cfd7e6] bg-[#f4f6fa] px-3 py-1.5 text-xs">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={pageNum <= 1}
          onClick={onPrevPage}
          title="Halaman sebelumnya"
          aria-label="Halaman sebelumnya"
          className="fb-silver-btn inline-flex shrink-0 items-center justify-center p-1 disabled:opacity-45"
        >
          <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
        </button>
        <span className="min-w-[5.25rem] text-center font-bold tabular-nums text-[#1d3566]">
          Hal {pageNum} / {numPages}
        </span>
        <button
          type="button"
          disabled={pageNum >= numPages}
          onClick={onNextPage}
          title="Halaman berikutnya"
          aria-label="Halaman berikutnya"
          className="fb-silver-btn inline-flex shrink-0 items-center justify-center p-1 disabled:opacity-45"
        >
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={zoom <= PDF_MIN_ZOOM}
          onClick={onZoomOut}
          title="Perkecil"
          aria-label="Perkecil PDF"
          className="fb-silver-btn inline-flex shrink-0 items-center justify-center p-1 disabled:opacity-45"
        >
          <ZoomOut className="h-3.5 w-3.5 shrink-0" />
        </button>
        <button
          type="button"
          onClick={onZoomReset}
          title="Reset zoom ke 100%"
          className="fb-silver-btn min-w-[3.25rem] px-2 py-1 text-center text-[0.6875rem] font-bold tabular-nums"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          disabled={zoom >= PDF_MAX_ZOOM}
          onClick={onZoomIn}
          title="Perbesar"
          aria-label="Perbesar PDF"
          className="fb-silver-btn inline-flex shrink-0 items-center justify-center p-1 disabled:opacity-45"
        >
          <ZoomIn className="h-3.5 w-3.5 shrink-0" />
        </button>
      </div>
    </div>
  );
}

function startPageCanvasRender(opts: {
  page: PDFPageProxy;
  canvas: HTMLCanvasElement;
  containerWidth: number;
  zoom: number;
}) {
  const { page, canvas, containerWidth, zoom } = opts;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const baseViewport = page.getViewport({ scale: 1 });
  const availWidth = Math.max(280, containerWidth - 24);
  const fitScale = Math.min(1.6, availWidth / baseViewport.width);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const viewport = page.getViewport({ scale: fitScale * zoom });

  canvas.width = Math.floor(viewport.width * dpr);
  canvas.height = Math.floor(viewport.height * dpr);
  canvas.style.width = `${Math.floor(viewport.width)}px`;
  canvas.style.height = `${Math.floor(viewport.height)}px`;

  return page.render({
    canvas,
    canvasContext: ctx,
    viewport,
    transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
  });
}

function usePdfDocument(bytes: Uint8Array) {
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setError(null);
    setPdfDoc(null);
    setNumPages(0);

    const task = getDocument({ data: bytes.slice() });
    task.promise
      .then((doc) => {
        if (!active) return;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : String(err));
      });

    return () => {
      active = false;
      void task.destroy();
    };
  }, [bytes]);

  return { pdfDoc, numPages, error };
}

function usePdfPageRender(opts: {
  pdfDoc: PDFDocumentProxy | null;
  pageNum: number;
  zoom: number;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  containerRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { pdfDoc, pageNum, zoom, canvasRef, containerRef } = opts;
  const [rendering, setRendering] = useState(true);

  useEffect(() => {
    if (!pdfDoc) return;
    let cancelled = false;
    let activeRender: { cancel: () => void; promise: Promise<void> } | null = null;
    setRendering(true);

    void pdfDoc.getPage(pageNum).then((page) => {
      if (cancelled || !canvasRef.current) return;
      const task = startPageCanvasRender({
        page,
        canvas: canvasRef.current,
        containerWidth: containerRef.current?.clientWidth ?? 680,
        zoom,
      });
      if (!task) return;
      activeRender = task;
      void task.promise.finally(() => {
        if (!cancelled) setRendering(false);
      });
    });

    return () => {
      cancelled = true;
      activeRender?.cancel();
    };
  }, [pdfDoc, pageNum, zoom, canvasRef, containerRef]);

  return rendering;
}

export function PdfPreviewPane({ bytes }: { bytes: Uint8Array }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { pdfDoc, numPages, error } = usePdfDocument(bytes);
  const [pageNum, setPageNum] = useState(1);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    setPageNum(1);
    setZoom(1);
  }, [bytes]);

  const rendering = usePdfPageRender({
    pdfDoc,
    pageNum,
    zoom,
    canvasRef,
    containerRef,
  });

  if (error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-xs text-[#475569]">
        <AlertCircle className="h-6 w-6 text-red-600" />
        <p className="font-bold text-[#1d3566]">Preview PDF gagal dimuat</p>
        <p className="max-w-md break-words">{error}</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {numPages > 0 && (
        <PdfToolbar
          pageNum={pageNum}
          numPages={numPages}
          zoom={zoom}
          onPrevPage={() => setPageNum((p) => Math.max(1, p - 1))}
          onNextPage={() => setPageNum((p) => Math.min(numPages, p + 1))}
          onZoomOut={() => setZoom((z) => clampPdfZoom(z - PDF_ZOOM_STEP))}
          onZoomReset={() => setZoom(1)}
          onZoomIn={() => setZoom((z) => clampPdfZoom(z + PDF_ZOOM_STEP))}
        />
      )}
      <div
        ref={containerRef}
        data-ptr-ignore="true"
        className="relative flex-1 overflow-auto overscroll-contain bg-[#dce2ec] p-3"
      >
        {rendering && (
          <div className="mb-2 flex items-center justify-center gap-1.5 text-xs font-medium text-[#475569]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#3b5998]" />
            Merender halaman...
          </div>
        )}
        <canvas
          ref={canvasRef}
          className="mx-auto block rounded-xs bg-white shadow-md"
        />
      </div>
    </div>
  );
}
