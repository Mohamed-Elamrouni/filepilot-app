import * as pdfjs from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type PdfPageInfo = { width: number; height: number };

export async function inspectPdf(file: File) {
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false });
  const document = await task.promise;
  try {
    const firstPage = await document.getPage(1);
    const viewport = firstPage.getViewport({ scale: 1 });
    return { pageCount: document.numPages, firstPage: { width: viewport.width, height: viewport.height } satisfies PdfPageInfo };
  } finally {
    await document.destroy();
  }
}

export async function decodePdfText(bytes: Uint8Array, onProgress?: (completed: number, total: number) => void) {
  const task = pdfjs.getDocument({ data: bytes, isEvalSupported: false });
  const document = await task.promise;
  try {
    const pages: string[] = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' ').replace(/\s+/g, ' ').trim());
      onProgress?.(pageNumber, document.numPages);
    }
    return pages;
  } finally {
    await document.destroy();
  }
}
