import { useEffect, useRef } from 'react';

import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist';
import type { ReadonlyDeep } from 'type-fest';

// Set path to the compiled worker asset.
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

interface PreviewPageProps {
  blob: Blob | null;
  displayWidth: number;
  onPageCount: (count: number) => void;
  pageNumber: number;
}

function startPageRender({
  blob,
  canvasNode,
  textLayerNode,
  displayWidth,
  pageNumber,
  onPageCount,
}: Readonly<{
  blob: Blob;
  canvasNode: HTMLCanvasElement;
  displayWidth: number;
  onPageCount: (count: number) => void;
  pageNumber: number;
  textLayerNode: HTMLDivElement;
}>): () => void {
  let isCancelled = false;
  let renderTask: null | RenderTask = null;
  let textLayerInstance: null | pdfjsLib.TextLayer = null;

  async function loadAndRender() {
    let pdf: PDFDocumentProxy;
    let page: PDFPageProxy;

    // ======================================================================
    // PDF PAGE PROXY
    // ======================================================================

    // `pdf` initialisation.
    try {
      const buffer = await blob.arrayBuffer();

      if (isCancelled) return;

      const loadingTask = pdfjsLib.getDocument({
        data: new Uint8Array(buffer),
      });
      pdf = await loadingTask.promise;

      if (isCancelled) return;

      onPageCount(pdf.numPages);
    } catch (e: unknown) {
      if (e instanceof Error && e.name === 'RenderingCancelledException') {
        return;
      }

      console.error(e);
      return;
    }

    // `page` initialisation.
    try {
      page = await pdf.getPage(pageNumber);

      if (isCancelled) return;
    } catch (e: unknown) {
      if (e instanceof Error && e.name === 'RenderingCancelledException') {
        return;
      }

      console.error(e);
      return;
    }

    // ======================================================================
    // PDF DOCUMENT RENDER
    // ======================================================================

    if (!canvasNode.isConnected) {
      return;
    }

    const viewport = page.getViewport({ scale: 2.0 });

    canvasNode.width = viewport.width;
    canvasNode.height = viewport.height;
    canvasNode.style.width = '100%';
    canvasNode.style.height = '100%';

    const canvasContext = canvasNode.getContext('2d');
    if (canvasContext === null) return;

    try {
      renderTask = page.render({
        canvas: canvasNode,
        viewport,
      });

      await renderTask.promise;
    } catch (e: unknown) {
      if (e instanceof Error && e.name === 'RenderingCancelledException') {
        return;
      }

      console.error(e);
    }

    // ======================================================================
    // TEXT LAYER RENDER
    // ======================================================================

    if (isCancelled || !textLayerNode.isConnected) {
      return;
    }

    try {
      textLayerNode.replaceChildren();

      const textContent = await page.getTextContent();
      if (isCancelled) return;

      const unscaledViewport = page.getViewport({ scale: 1.0 });
      const displayScale =
        displayWidth > 0 ? displayWidth / unscaledViewport.width : 1.0;

      textLayerNode.style.setProperty('--scale-factor', `${displayScale}`);

      textLayerInstance = new pdfjsLib.TextLayer({
        container: textLayerNode,
        textContentSource: textContent,
        viewport: page.getViewport({ scale: displayScale }),
      });

      await textLayerInstance.render();
    } catch (e: unknown) {
      if (
        e instanceof Error &&
        (e.name === 'RenderingCancelledException' ||
          e.name === 'AbortException')
      ) {
        return;
      }

      console.error(e);
    }
  }

  void loadAndRender();

  return () => {
    isCancelled = true;
    renderTask?.cancel();
    textLayerInstance?.cancel();
  };
}

/** Renders one page of the resume PDF and its selectable text overlay. */
export default function PreviewPage({
  blob,
  displayWidth,
  pageNumber,
  onPageCount,
}: ReadonlyDeep<PreviewPageProps>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // This component mounts with both surfaces. Capture those committed nodes
    // for this operation rather than reading live refs from asynchronous work.
    const canvasNode = canvasRef.current;
    const textLayerNode = textLayerRef.current;
    if (blob === null || canvasNode === null || textLayerNode === null) return;

    return startPageRender({
      blob,
      canvasNode,
      displayWidth,
      onPageCount,
      pageNumber,
      textLayerNode,
    });
  }, [blob, displayWidth, pageNumber, onPageCount]);

  return (
    <>
      <canvas
        aria-label="Resume page canvas"
        className="Preview-Canvas"
        data-testid="preview-canvas"
        ref={canvasRef}
        role="img"
      />
      <div
        aria-label="Text selection layer"
        className="Preview-TextLayer textLayer"
        data-testid="preview-text-layer"
        ref={textLayerRef}
        role="region"
      />
    </>
  );
}
