// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { parsePageRangeGroups } from './ranges';
import { runPdfOperation } from './operations';
import type { PdfInput } from './types';

async function createPdf(name: string, labels: string[]): Promise<PdfInput> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (const [index, label] of labels.entries()) {
    const page = document.addPage([400 + index * 50, 600]);
    page.drawText(label, { x: 40, y: 540, size: 18, font });
  }
  const bytes = await document.save();
  return { name, kind: 'pdf', mimeType: 'application/pdf', bytes: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer };
}

async function pageCount(bytes: ArrayBuffer) {
  return (await PDFDocument.load(bytes)).getPageCount();
}

describe('PDF page range validation', () => {
  it('parses inclusive one-based ranges into zero-based page groups', () => {
    expect(parsePageRangeGroups('1, 3-5, 7', 8)).toEqual([[0], [2, 3, 4], [6]]);
  });

  it.each(['', '0', '4-2', '1-5', '1,,3', '1-2,2-3', 'one'])('rejects invalid or overlapping page range %j', (value) => {
    expect(() => parsePageRangeGroups(value, 4)).toThrow();
  });
});

describe('PDF page operations', () => {
  it('merges files in the requested order and preserves each source page sequence', async () => {
    const first = await createPdf('first.pdf', ['FIRST-ONE', 'FIRST-TWO']);
    const second = await createPdf('second.pdf', ['SECOND-ONE']);
    const outputs = await runPdfOperation({ kind: 'merge', inputs: [second, first], imageSizing: 'a4' });
    const bytes = new Uint8Array(outputs[0].bytes);
    expect(String.fromCharCode(...bytes.slice(0, 5))).toBe('%PDF-');
    expect(await pageCount(outputs[0].bytes)).toBe(3);
    expect((await PDFDocument.load(bytes)).getPages().map((page) => page.getWidth())).toEqual([400, 400, 450]);
  });

  it('splits each comma-separated range into a valid PDF with the selected pages', async () => {
    const input = await createPdf('source.pdf', ['PAGE-ONE', 'PAGE-TWO', 'PAGE-THREE', 'PAGE-FOUR']);
    const outputs = await runPdfOperation({ kind: 'split', input, pageGroups: [[0, 1], [3]] });
    expect(outputs.map((output) => output.name)).toEqual(['source-part-1.pdf', 'source-part-2.pdf']);
    expect(await Promise.all(outputs.map((output) => pageCount(output.bytes)))).toEqual([2, 1]);
    expect((await PDFDocument.load(outputs[0].bytes)).getPages().map((page) => page.getWidth())).toEqual([400, 450]);
    expect((await PDFDocument.load(outputs[1].bytes)).getPages().map((page) => page.getWidth())).toEqual([550]);
  });

  it('extracts selected pages in the order requested', async () => {
    const input = await createPdf('source.pdf', ['PAGE-ONE', 'PAGE-TWO', 'PAGE-THREE']);
    const [output] = await runPdfOperation({ kind: 'extract', input, pageGroups: [[2], [0]] });
    expect(await pageCount(output.bytes)).toBe(2);
    expect((await PDFDocument.load(output.bytes)).getPages().map((page) => page.getWidth())).toEqual([500, 400]);
  });

  it('rotates only the selected page by the requested angle', async () => {
    const input = await createPdf('source.pdf', ['PAGE-ONE', 'PAGE-TWO']);
    const [output] = await runPdfOperation({ kind: 'rotate', input, pageIndices: [1], degrees: 270 });
    const document = await PDFDocument.load(output.bytes);
    expect(document.getPages().map((page) => page.getRotation().angle)).toEqual([0, 270]);
  });

  it('rejects invalid PDF bytes instead of creating an output', async () => {
    const invalid: PdfInput = { name: 'broken.pdf', kind: 'pdf', mimeType: 'application/pdf', bytes: new TextEncoder().encode('not a pdf').buffer };
    await expect(runPdfOperation({ kind: 'merge', inputs: [invalid], imageSizing: 'a4' })).rejects.toThrow('not a valid PDF');
  });
});
