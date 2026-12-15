import { degrees, PDFDocument, PageSizes } from 'pdf-lib';
import type { PdfInput, PdfOperation, PdfOutput } from './types';

type Progress = (value: number, message: string) => void;

function hasPdfSignature(bytes: Uint8Array) {
  return String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-';
}

function safeStem(filename: string) {
  return (filename.replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^\.+/, '').slice(0, 90) || 'document');
}

async function loadPdf(input: PdfInput) {
  const bytes = new Uint8Array(input.bytes);
  if (!hasPdfSignature(bytes)) throw new Error(`${input.name} is not a valid PDF file.`);
  const document = await PDFDocument.load(bytes, { updateMetadata: false });
  if (!document.getPageCount()) throw new Error(`${input.name} has no pages.`);
  return document;
}

async function imageBytesForEmbedding(input: PdfInput) {
  const bytes = new Uint8Array(input.bytes);
  if (input.mimeType === 'image/jpeg') return { format: 'jpeg' as const, bytes };
  if (input.mimeType === 'image/png') return { format: 'png' as const, bytes };
  if (input.mimeType !== 'image/webp') throw new Error(`${input.name} is not a supported JPG, PNG, or WEBP image.`);
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas === 'undefined') {
    throw new Error(`${input.name}: this browser cannot convert WEBP images into PDF pages. Try a JPG or PNG image.`);
  }

  const bitmap = await createImageBitmap(new Blob([bytes], { type: input.mimeType }));
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext('2d');
    if (!context) throw new Error(`${input.name}: image decoding is unavailable in this browser.`);
    context.drawImage(bitmap, 0, 0);
    const png = await canvas.convertToBlob({ type: 'image/png' });
    return { format: 'png' as const, bytes: new Uint8Array(await png.arrayBuffer()) };
  } finally {
    bitmap.close();
  }
}

async function addImagePage(document: PDFDocument, input: PdfInput, sizing: 'a4' | 'fit') {
  const raster = await imageBytesForEmbedding(input);
  const image = raster.format === 'jpeg' ? await document.embedJpg(raster.bytes) : await document.embedPng(raster.bytes);
  let pageWidth: number;
  let pageHeight: number;
  if (sizing === 'fit') {
    pageWidth = image.width;
    pageHeight = image.height;
  } else {
    const [a4Width, a4Height] = PageSizes.A4;
    const landscape = image.width > image.height;
    pageWidth = landscape ? a4Height : a4Width;
    pageHeight = landscape ? a4Width : a4Height;
  }
  const page = document.addPage([pageWidth, pageHeight]);
  const scale = Math.min(pageWidth / image.width, pageHeight / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  page.drawImage(image, { x: (pageWidth - width) / 2, y: (pageHeight - height) / 2, width, height });
}

async function createOutput(document: PDFDocument, name: string, expectedPageCount: number): Promise<PdfOutput> {
  const saved = await document.save({ useObjectStreams: true });
  const bytes = saved.slice();
  if (!bytes.length || !hasPdfSignature(bytes)) throw new Error('The generated file is not a valid PDF.');
  const checked = await PDFDocument.load(bytes, { updateMetadata: false });
  const pageCount = checked.getPageCount();
  if (pageCount !== expectedPageCount) throw new Error(`The generated PDF has ${pageCount} pages, but ${expectedPageCount} were expected.`);
  const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return { name, bytes: arrayBuffer, pageCount };
}

function report(progress: Progress | undefined, value: number, message: string) {
  progress?.(Math.max(0, Math.min(100, Math.round(value))), message);
}

export async function runPdfOperation(operation: PdfOperation, onProgress?: Progress): Promise<PdfOutput[]> {
  if (operation.kind === 'merge' || operation.kind === 'images' || operation.kind === 'combine') {
    if (!operation.inputs.length) throw new Error('Add at least one file before processing.');
    if (operation.kind === 'merge' && operation.inputs.some((input) => input.kind !== 'pdf')) throw new Error('Merge PDF accepts PDF documents only.');
    if (operation.kind === 'images' && operation.inputs.some((input) => input.kind !== 'image')) throw new Error('Images to PDF accepts JPG, PNG, or WEBP images only.');
    const document = await PDFDocument.create();
    let completedPages = 0;
    let totalPages = 0;
    const pageCounts = await Promise.all(operation.inputs.map(async (input) => input.kind === 'pdf' ? (await loadPdf(input)).getPageCount() : 1));
    totalPages = pageCounts.reduce((sum, count) => sum + count, 0);

    for (let index = 0; index < operation.inputs.length; index += 1) {
      const input = operation.inputs[index];
      if (input.kind === 'pdf') {
        const source = await loadPdf(input);
        const pages = await document.copyPages(source, source.getPageIndices());
        for (const page of pages) {
          document.addPage(page);
          completedPages += 1;
          report(onProgress, completedPages / totalPages * 90, `Adding page ${completedPages} of ${totalPages}`);
        }
      } else {
        report(onProgress, completedPages / totalPages * 90, `Adding ${input.name}`);
        await addImagePage(document, input, operation.imageSizing);
        completedPages += 1;
      }
    }
    const name = operation.kind === 'merge' ? 'merged.pdf' : operation.kind === 'images' ? 'images.pdf' : 'combined.pdf';
    const output = await createOutput(document, name, totalPages);
    report(onProgress, 100, 'Validating generated PDF');
    return [output];
  }

  const source = await loadPdf(operation.input);
  const pages = source.getPages();

  if (operation.kind === 'rotate') {
    const indices = operation.pageIndices ?? source.getPageIndices();
    if (!indices.length) throw new Error('Choose at least one page to rotate.');
    for (const [step, index] of indices.entries()) {
      if (index < 0 || index >= pages.length) throw new Error(`Page ${index + 1} is outside this PDF.`);
      const page = pages[index];
      page.setRotation(degrees((page.getRotation().angle + operation.degrees) % 360));
      report(onProgress, (step + 1) / indices.length * 85, `Rotating page ${index + 1} of ${indices.length}`);
    }
    const output = await createOutput(source, `${safeStem(operation.input.name)}-rotated.pdf`, pages.length);
    report(onProgress, 100, 'Validating generated PDF');
    return [output];
  }

  if (!operation.pageGroups.length) throw new Error('Choose at least one page range.');
  if (operation.kind === 'extract') {
    const indices = operation.pageGroups.flat();
    if (indices.some((index) => index < 0 || index >= pages.length)) throw new Error('A selected page is outside this PDF.');
    const document = await PDFDocument.create();
    const copied = await document.copyPages(source, indices);
    copied.forEach((page, index) => {
      document.addPage(page);
      report(onProgress, (index + 1) / copied.length * 85, `Extracting page ${index + 1} of ${copied.length}`);
    });
    const output = await createOutput(document, `${safeStem(operation.input.name)}-extracted.pdf`, indices.length);
    report(onProgress, 100, 'Validating generated PDF');
    return [output];
  }

  const outputs: PdfOutput[] = [];
  for (let groupIndex = 0; groupIndex < operation.pageGroups.length; groupIndex += 1) {
    const indices = operation.pageGroups[groupIndex];
    if (!indices.length || indices.some((index) => index < 0 || index >= pages.length)) {
      throw new Error(`Page range ${groupIndex + 1} is empty or outside this PDF.`);
    }
    const document = await PDFDocument.create();
    const copied = await document.copyPages(source, indices);
    copied.forEach((page) => document.addPage(page));
    outputs.push(await createOutput(document, `${safeStem(operation.input.name)}-part-${groupIndex + 1}.pdf`, indices.length));
    report(onProgress, (groupIndex + 1) / operation.pageGroups.length * 95, `Created part ${groupIndex + 1} of ${operation.pageGroups.length}`);
  }
  report(onProgress, 100, 'Validating generated PDF files');
  return outputs;
}
