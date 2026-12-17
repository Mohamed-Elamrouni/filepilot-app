import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, PageSizes, rgb } from 'pdf-lib';
import type { PdfAdvancedOperation, PdfOutput } from './types';
import { getParagraphDirection, measureText, splitFontRuns, visualOrder, wrapText } from './text-layout';
import qpdfWasmUrl from '@arshad-shah/qpdf-wasm/qpdf.wasm?url';

type Progress = (value: number, message: string) => void;

function validSignature(bytes: Uint8Array) {
  return bytes.length > 8 && String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-';
}

function safeStem(filename: string) {
  return filename.replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^\.+/, '').slice(0, 90) || 'document';
}

async function checkedOutput(bytes: Uint8Array, name: string): Promise<PdfOutput> {
  if (!validSignature(bytes)) throw new Error('The generated file does not contain a valid PDF signature.');
  const checked = await PDFDocument.load(bytes, { updateMetadata: false });
  const pageCount = checked.getPageCount();
  if (!pageCount) throw new Error('The generated PDF contains no pages.');
  const copy = bytes.slice();
  return { name, bytes: copy.buffer.slice(copy.byteOffset, copy.byteOffset + copy.byteLength) as ArrayBuffer, pageCount };
}

function progress(onProgress: Progress | undefined, percent: number, message: string) {
  onProgress?.(Math.max(0, Math.min(100, Math.round(percent))), message);
}

async function compressPdf(operation: Extract<PdfAdvancedOperation, { kind: 'compress' }>, onProgress?: Progress) {
  const input = new Uint8Array(operation.input.bytes);
  if (!validSignature(input)) throw new Error('This file is not a valid PDF. Choose a PDF and try again.');
  progress(onProgress, 12, 'Loading the lossless optimizer…');
  const qpdf = await import('@arshad-shah/qpdf-wasm');
  qpdf.configure({ wasmUrl: qpdfWasmUrl });
  const options = operation.level === 'low'
    ? { objectStreams: 'preserve' as const, compressStreams: true, recompressFlate: false, removeUnreferenced: false, linearize: false }
    : operation.level === 'medium'
      ? { objectStreams: 'generate' as const, compressStreams: true, recompressFlate: false, removeUnreferenced: true, linearize: false }
      : { objectStreams: 'generate' as const, compressStreams: true, recompressFlate: true, removeUnreferenced: true, linearize: false };
  progress(onProgress, 35, 'Optimizing PDF structure without changing page images…');
  const optimized = await qpdf.optimize(input, options);
  progress(onProgress, 92, 'Checking the optimized PDF…');
  const output = await checkedOutput(optimized.bytes, `${safeStem(operation.input.name)}-optimized.pdf`);
  progress(onProgress, 100, 'Optimization complete; file sizes verified.');
  return { output, originalSize: input.byteLength, compressionLevel: operation.level };
}

async function resizePdf(operation: Extract<PdfAdvancedOperation, { kind: 'resize' }>, onProgress?: Progress) {
  const bytes = new Uint8Array(operation.input.bytes);
  if (!validSignature(bytes)) throw new Error('This file is not a valid PDF. Choose a PDF and try again.');
  const source = await PDFDocument.load(bytes, { updateMetadata: false });
  const destination = await PDFDocument.create();
  const embeddedPages = await destination.embedPdf(source, source.getPageIndices());
  const pageSizes: Record<typeof operation.pageSize, [number, number]> = {
    A4: PageSizes.A4,
    A3: PageSizes.A3,
    A5: PageSizes.A5,
    Letter: PageSizes.Letter,
    Legal: PageSizes.Legal,
  };
  let [pageWidth, pageHeight] = pageSizes[operation.pageSize];
  if (operation.orientation === 'landscape') [pageWidth, pageHeight] = [pageHeight, pageWidth];

  for (const [index, embedded] of embeddedPages.entries()) {
    const page = destination.addPage([pageWidth, pageHeight]);
    const scale = Math.min(pageWidth / embedded.width, pageHeight / embedded.height);
    const dimensions = embedded.scale(scale);
    page.drawPage(embedded, {
      x: (pageWidth - dimensions.width) / 2,
      y: (pageHeight - dimensions.height) / 2,
      ...dimensions,
    });
    progress(onProgress, (index + 1) / embeddedPages.length * 88, `Fitting page ${index + 1} of ${embeddedPages.length}`);
  }
  const saved = await destination.save({ useObjectStreams: true });
  const output = await checkedOutput(saved, `${safeStem(operation.input.name)}-resized.pdf`);
  progress(onProgress, 100, 'Checking resized pages…');
  return output;
}

async function loadFont(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('The built-in Unicode font could not be loaded. Check your connection and try again.');
  return new Uint8Array(await response.arrayBuffer());
}

function drawVisualLine(page: ReturnType<PDFDocument['addPage']>, text: string, x: number, y: number, size: number, arabicFont: Awaited<ReturnType<PDFDocument['embedFont']>>, latinFont: Awaited<ReturnType<PDFDocument['embedFont']>>) {
  const visual = visualOrder(text);
  const width = measureText(visual.text, arabicFont, latinFont, size);
  let cursor = visual.direction === 'rtl' ? page.getWidth() - 54 - width : x;
  for (const run of splitFontRuns(visual.text)) {
    const font = run.arabic ? arabicFont : latinFont;
    page.drawText(run.text, { x: cursor, y, size, font, color: rgb(0.1, 0.1, 0.12) });
    cursor += font.widthOfTextAtSize(run.text, size);
  }
}

async function textToPdf(operation: Extract<PdfAdvancedOperation, { kind: 'text-to-pdf' }>, onProgress?: Progress) {
  if (!operation.text.trim()) throw new Error('Type or paste some text before creating a PDF.');
  if (/[\u0600-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/u.test(operation.text)) {
    throw new Error('Text to PDF currently supports English only. Remove Arabic text and try again.');
  }
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const unicodeBytes = await loadFont('/fonts/Amiri-Regular.ttf');
  const unicodeFontData = fontkit.create(unicodeBytes);
  const unsupportedCharacters = [...new Set([...operation.text].filter((character) => !/[\r\n\f\t]/u.test(character) && !unicodeFontData.characterSet.includes(character.codePointAt(0)!)))];
  if (unsupportedCharacters.length) throw new Error(`The embedded font does not include these characters: ${unsupportedCharacters.slice(0, 8).join(' ')}. Remove them or use standard Arabic and Latin text.`);
  const unicodeFont = await document.embedFont(unicodeBytes, { subset: false });

  const [pageWidth, pageHeight] = operation.pageSize === 'A4' ? PageSizes.A4 : PageSizes.Letter;
  const margin = 54;
  const lineHeight = operation.fontSize * 1.55;
  const contentWidth = pageWidth - margin * 2;
  let page = document.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin - operation.fontSize;
  let completedLines = 0;
  const paragraphs = operation.text.replace(/\r\n?/g, '\n').split('\f');

  for (let section = 0; section < paragraphs.length; section += 1) {
    if (section > 0) {
      page = document.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin - operation.fontSize;
    }
    const lines = paragraphs[section].split('\n');
    for (const paragraph of lines) {
      const wrapped = wrapText(paragraph, contentWidth, unicodeFont, unicodeFont, operation.fontSize);
      if (!paragraph.trim()) {
        y -= lineHeight;
        continue;
      }
      for (const line of wrapped) {
        if (y < margin) {
          page = document.addPage([pageWidth, pageHeight]);
          y = pageHeight - margin - operation.fontSize;
        }
        drawVisualLine(page, line, margin, y, operation.fontSize, unicodeFont, unicodeFont);
        y -= lineHeight;
        completedLines += 1;
        if (completedLines % 20 === 0) progress(onProgress, Math.min(88, completedLines / Math.max(1, operation.text.length) * 500), `Placing text (${completedLines} lines)…`);
      }
      y -= lineHeight * 0.35;
    }
  }

  progress(onProgress, 92, 'Embedding fonts and checking pages…');
  const saved = await document.save({ useObjectStreams: true });
  const output = await checkedOutput(saved, 'text-document.pdf');
  progress(onProgress, 100, 'PDF is ready to download.');
  return output;
}

export async function runPdfAdvancedOperation(operation: PdfAdvancedOperation, onProgress?: Progress) {
  if (operation.kind === 'compress') return compressPdf(operation, onProgress);
  if (operation.kind === 'resize') return resizePdf(operation, onProgress);
  return textToPdf(operation, onProgress);
}
