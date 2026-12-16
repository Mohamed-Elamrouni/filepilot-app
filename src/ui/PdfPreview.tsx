import { useEffect, useRef, useState } from 'react';
import * as pdfjs from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type Props = { bytes: ArrayBuffer };

export default function PdfPreview({ bytes }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const documentRef = useRef<pdfjs.PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setPage(1);
    const task = pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)), isEvalSupported: false });
    task.promise.then((document) => {
      if (!active) { void document.destroy(); return; }
      documentRef.current = document;
      setPageCount(document.numPages);
      setLoading(false);
    }).catch((reason: unknown) => {
      if (!active) return;
      setError(reason instanceof Error ? reason.message : 'The PDF preview could not be opened.');
      setLoading(false);
    });
    return () => {
      active = false;
      documentRef.current = null;
      void task.destroy();
    };
  }, [bytes]);

  useEffect(() => {
    let active = true;
    let renderTask: pdfjs.RenderTask | null = null;
    const render = async () => {
      const document = documentRef.current;
      const canvas = canvasRef.current;
      if (!document || !canvas || !pageCount) return;
      try {
        const pdfPage = await document.getPage(page);
        if (!active) return;
        const base = pdfPage.getViewport({ scale: 1 });
        const availableWidth = Math.max(260, Math.min(760, canvas.parentElement?.clientWidth ?? 560));
        const viewport = pdfPage.getViewport({ scale: Math.min(1.6, availableWidth / base.width) });
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas preview is unavailable in this browser.');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        renderTask = pdfPage.render({ canvas, canvasContext: context, viewport });
        await renderTask.promise;
      } catch (reason) {
        if (active && !(reason instanceof Error && reason.name === 'RenderingCancelledException')) {
          setError(reason instanceof Error ? reason.message : 'The PDF page could not be rendered.');
        }
      }
    };
    void render();
    return () => {
      active = false;
      renderTask?.cancel();
    };
  }, [page, pageCount, bytes]);

  return (
    <section className="pdfPreview" aria-label="PDF preview">
      <div className="pdfPreviewHeader">
        <strong>Preview</strong>
        <span>{pageCount ? `Page ${page} of ${pageCount}` : 'Preparing preview…'}</span>
      </div>
      {loading && <p className="pdfPreviewMessage" role="status">Loading your PDF preview…</p>}
      {error && <p className="pdfPreviewError" role="alert">{error}</p>}
      <div className="pdfPreviewCanvasWrap">
        <canvas ref={canvasRef} aria-label={`PDF page ${page}`} />
      </div>
      {pageCount > 1 && (
        <div className="pdfPreviewControls">
          <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1}>Previous</button>
          <span>{page} / {pageCount}</span>
          <button type="button" onClick={() => setPage((current) => Math.min(pageCount, current + 1))} disabled={page >= pageCount}>Next</button>
        </div>
      )}
    </section>
  );
}
