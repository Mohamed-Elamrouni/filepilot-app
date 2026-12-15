import { expect, test, type Download, type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';

const browserIssues = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  const issues: string[] = [];
  browserIssues.set(page, issues);
  page.on('console', (message) => { if (message.type() === 'error') issues.push(`console: ${message.text()}`); });
  page.on('pageerror', (error) => issues.push(`page error: ${error.message}`));
  page.on('requestfailed', (request) => issues.push(`request failed: ${request.url()}`));
  page.on('response', (response) => { if (response.status() >= 400) issues.push(`HTTP ${response.status()}: ${response.url()}`); });
});

test.afterEach(async ({ page }) => {
  expect(browserIssues.get(page), 'browser console errors and failed network requests').toEqual([]);
});

async function makePdf(labels: string[], pageSize: [number, number] = [360, 500]) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const label of labels) {
    const page = doc.addPage(pageSize);
    page.drawText(label, { x: 36, y: pageSize[1] - 50, size: 16, font });
  }
  return Buffer.from(await doc.save());
}

async function makeImageOnlyPdf(page: Page) {
  const pixels = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 40;
    canvas.height = 30;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#333';
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const doc = await PDFDocument.create();
  const image = await doc.embedPng(Buffer.from(pixels, 'base64'));
  doc.addPage([360, 500]).drawImage(image, { x: 40, y: 400, width: 120, height: 90 });
  return Buffer.from(await doc.save());
}

async function getDownload(page: Page, action: () => Promise<void>) {
  const event = page.waitForEvent('download');
  await action();
  const download: Download = await event;
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  return { name: download.suggestedFilename(), bytes: Buffer.concat(chunks) };
}

async function inspect(bytes: Buffer) {
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
  const pdf = await PDFDocument.load(bytes);
  const dimensions = pdf.getPages().map((page) => [page.getWidth(), page.getHeight()]);
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes), disableWorker: true, isEvalSupported: false });
  const document = await task.promise;
  const pages: string[] = [];
  try {
    for (let i = 1; i <= document.numPages; i += 1) {
      const page = await document.getPage(i);
      const content = await page.getTextContent();
      pages.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' ').replace(/\s+/g, ' ').trim());
    }
  } finally { await document.destroy(); }
  return { dimensions, pages };
}

async function renderInk(page: Page, bytes: Buffer) {
  return page.evaluate(async (base64) => {
    const pdfjs = await import('/node_modules/pdfjs-dist/build/pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = '/node_modules/pdfjs-dist/build/pdf.worker.mjs';
    const binary = atob(base64);
    const data = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const pdfDocument = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
    const counts: number[] = [];
    for (let index = 1; index <= pdfDocument.numPages; index += 1) {
      const pdfPage = await pdfDocument.getPage(index);
      const viewport = pdfPage.getViewport({ scale: 0.6 });
      const canvas = window.document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      await pdfPage.render({ canvasContext: context, viewport }).promise;
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let ink = 0;
      for (let pixel = 0; pixel < pixels.length; pixel += 4) if (pixels[pixel] < 180 && pixels[pixel + 1] < 180 && pixels[pixel + 2] < 180) ink += 1;
      counts.push(ink);
    }
    await pdfDocument.destroy();
    return counts;
  }, bytes.toString('base64'));
}

async function open(page: Page, tool: string) {
  await page.goto(`/pdf/${tool}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

test('Compress PDF creates a valid reparsable output and reports measured byte difference honestly', async ({ page }) => {
  await open(page, 'compress');
  const source = await makePdf(Array.from({ length: 8 }, (_, i) => `COMPRESSION-PAGE-${i + 1}-` + 'repeated content '.repeat(120)));
  await page.locator('input[type=file]').setInputFiles({ name: 'source.pdf', mimeType: 'application/pdf', buffer: source });
  await expect(page.locator('.pdfFileRow')).toBeVisible({ timeout: 30_000 });
  await page.getByLabel('Compression level').selectOption('high');
  await page.getByRole('button', { name: 'Compress PDF' }).click();
  await expect(page.getByText(/Valid PDF/)).toBeVisible({ timeout: 30_000 });
  const { bytes } = await getDownload(page, () => page.getByRole('button', { name: 'Download PDF' }).click());
  const result = await inspect(bytes);
  expect(result.pages).toHaveLength(8);
  expect(result.pages[0]).toContain('COMPRESSION-PAGE-1');
  const inputSize = Number((await page.locator('.compressionResult').innerText()).match(/Original: ([\d,]+) bytes/)?.[1].replaceAll(',', ''));
  const outputSize = Number((await page.locator('.compressionResult').innerText()).match(/Result: ([\d,]+) bytes/)?.[1].replaceAll(',', ''));
  expect(inputSize).toBe(source.length);
  expect(outputSize).toBe(bytes.length);
  if (outputSize >= inputSize) {
    await expect(page.locator('.compressionResult')).toContainText(/larger|unchanged|No size reduction/);
    const original = await getDownload(page, () => page.getByRole('button', { name: 'Download original PDF' }).click());
    expect(original.bytes).toEqual(source);
  } else {
    await expect(page.locator('.compressionResult')).toContainText('Saved');
  }
});

test('Compress PDF reports growth and offers the unchanged original for a tiny already-efficient document', async ({ page }) => {
  await open(page, 'compress');
  const source = await makePdf(['Tiny PDF']);
  await page.locator('input[type=file]').setInputFiles({ name: 'tiny.pdf', mimeType: 'application/pdf', buffer: source });
  await expect(page.locator('.pdfFileRow')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Compress PDF' }).click();
  await expect(page.locator('.compressionResult')).toContainText('The optimized PDF is larger.', { timeout: 30_000 });
  const outputSize = Number((await page.locator('.compressionResult').innerText()).match(/Result: ([\d,]+) bytes/)?.[1].replaceAll(',', ''));
  expect(outputSize).toBeGreaterThan(source.length);
  await expect(page.locator('.compressionResult')).toContainText(`${source.length.toLocaleString()} bytes`);
  const original = await getDownload(page, () => page.getByRole('button', { name: 'Download original PDF' }).click());
  expect(original.bytes).toEqual(source);
  const optimized = await getDownload(page, () => page.getByRole('button', { name: 'Download PDF' }).click());
  expect((await PDFDocument.load(optimized.bytes)).getPageCount()).toBe(1);
});

test('Resize PDF applies requested standard dimensions to every page and preserves text', async ({ page }) => {
  await open(page, 'resize');
  await page.locator('input[type=file]').setInputFiles({ name: 'mixed-pages.pdf', mimeType: 'application/pdf', buffer: await makePdf(['RESIZE-FIRST', 'RESIZE-SECOND'], [900, 350]) });
  await expect(page.locator('.pdfFileRow')).toBeVisible({ timeout: 30_000 });
  await page.getByLabel('Paper size').selectOption('A5');
  await page.getByLabel('Orientation').selectOption('landscape');
  await page.getByRole('button', { name: 'Resize PDF' }).click();
  await expect(page.getByText(/Valid PDF/)).toBeVisible({ timeout: 30_000 });
  const { bytes } = await getDownload(page, () => page.getByRole('button', { name: 'Download PDF' }).click());
  const result = await inspect(bytes);
  expect(result.dimensions).toEqual([[595.28, 419.53], [595.28, 419.53]]);
  const renderedPages = await renderInk(page, bytes);
  expect(renderedPages).toHaveLength(2);
  expect(renderedPages.every((pixels) => pixels > 20)).toBe(true);
});

test('Resize PDF validates all five paper sizes and both orientations in its output dimensions', async ({ page }) => {
  await open(page, 'resize');
  await page.locator('input[type=file]').setInputFiles({ name: 'one.pdf', mimeType: 'application/pdf', buffer: await makePdf(['SIZE-CHECK']) });
  await expect(page.locator('.pdfFileRow')).toBeVisible({ timeout: 30_000 });
  const dimensions: Record<string, [number, number]> = { A4: [595.28, 841.89], A3: [841.89, 1190.55], A5: [419.53, 595.28], Letter: [612, 792], Legal: [612, 1008] };
  for (const [size, [width, height]] of Object.entries(dimensions)) {
    await page.getByLabel('Paper size').selectOption(size);
    for (const orientation of ['portrait', 'landscape']) {
      await page.getByLabel('Orientation').selectOption(orientation);
      await page.getByRole('button', { name: 'Resize PDF' }).click();
      await expect(page.getByText(/Valid PDF/)).toBeVisible({ timeout: 30_000 });
      const { bytes } = await getDownload(page, () => page.getByRole('button', { name: 'Download PDF' }).click());
      const [actual] = (await inspect(bytes)).dimensions;
      expect(actual[0]).toBeCloseTo(orientation === 'portrait' ? width : height, 0);
      expect(actual[1]).toBeCloseTo(orientation === 'portrait' ? height : width, 0);
      await page.getByRole('button', { name: 'Start over' }).click();
      await page.locator('input[type=file]').setInputFiles({ name: 'one.pdf', mimeType: 'application/pdf', buffer: await makePdf(['SIZE-CHECK']) });
      await expect(page.locator('.pdfFileRow')).toBeVisible({ timeout: 30_000 });
    }
  }
});

test('PDF to Text keeps page boundaries, explains image-only PDFs, and downloads UTF-8 TXT bytes', async ({ page }) => {
  await open(page, 'to-text');
  await page.locator('input[type=file]').setInputFiles({ name: 'two-pages.pdf', mimeType: 'application/pdf', buffer: await makePdf(['TEXT-PAGE-ONE', 'TEXT-PAGE-TWO']) });
  await expect(page.locator('.pdfFileRow')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Extract text' }).click();
  await expect(page.getByLabel('Extracted text from page 1')).toContainText('TEXT-PAGE-ONE');
  await expect(page.getByLabel('Extracted text from page 2')).toContainText('TEXT-PAGE-TWO');
  const result = await getDownload(page, () => page.locator('.textResultActions').getByRole('button', { name: 'Download TXT' }).click());
  expect(result.name).toBe('two-pages.txt');
  expect(result.bytes.toString('utf8')).toContain('--- Page 1 ---\nTEXT-PAGE-ONE');
  expect(result.bytes.toString('utf8')).toContain('--- Page 2 ---\nTEXT-PAGE-TWO');
});

test('PDF to Text rejects invalid bytes and explains an image-only PDF has no selectable text', async ({ page }) => {
  await open(page, 'to-text');
  await expect(page.getByRole('button', { name: 'Extract text' })).toBeDisabled();
  await page.locator('input[type=file]').setInputFiles({ name: 'bad.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7 broken') });
  await expect(page.getByRole('alert')).toBeVisible();
  await page.locator('input[type=file]').setInputFiles({ name: 'scan.pdf', mimeType: 'application/pdf', buffer: await makeImageOnlyPdf(page) });
  await expect(page.locator('.pdfFileRow')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Extract text' }).click();
  await expect(page.getByRole('status')).toContainText('No selectable text was found');
  await expect(page.getByText(/scanned PDF; OCR is not included/)).toBeVisible();
});

test('PDF to Text notices that an empty selectable-text document also needs OCR', async ({ page }) => {
  await open(page, 'to-text');
  await page.locator('input[type=file]').setInputFiles({ name: 'empty-text.pdf', mimeType: 'application/pdf', buffer: await makePdf(['']) });
  await expect(page.locator('.pdfFileRow')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Extract text' }).click();
  await expect(page.getByRole('status')).toContainText('No selectable text was found');
  await expect(page.getByText(/scanned PDF; OCR is not included/)).toBeVisible();
});

test('Text to PDF paginates long English text and keeps Unicode extractable', async ({ page }) => {
  await open(page, 'to-pdf');
  await expect(page.getByRole('button', { name: 'Create PDF' })).toBeDisabled();
  const source = Array.from({ length: 240 }, (_, i) => `Paragraph ${i + 1}: readable Unicode café € — text wraps naturally across the page.`).join('\n');
  await page.getByRole('textbox', { name: 'Your text' }).fill(source);
  await page.getByRole('button', { name: 'Create PDF' }).click();
  await expect(page.getByText(/Valid PDF/)).toBeVisible({ timeout: 30_000 });
  const { bytes } = await getDownload(page, () => page.getByRole('button', { name: 'Download PDF' }).click());
  const result = await inspect(bytes);
  expect(result.pages.length).toBeGreaterThan(1);
  expect(result.pages[0]).toContain('Paragraph 1');
  expect(result.pages.at(-1)).toContain('Paragraph 240');
  expect(result.pages.join(' ')).toContain('café');
});

test('Text to PDF embeds and visually renders mixed Arabic and English glyphs in browser canvas', async ({ page }) => {
  await open(page, 'to-pdf');
  await page.getByRole('textbox', { name: 'Your text' }).fill('مرحبا بالعالم — FilePilot 123\nهذا اختبار عربي واتجاه القراءة صحيح.');
  await page.getByRole('button', { name: 'Create PDF' }).click();
  await expect(page.getByText(/Valid PDF/)).toBeVisible({ timeout: 30_000 });
  const { bytes } = await getDownload(page, () => page.getByRole('button', { name: 'Download PDF' }).click());
  const encoded = bytes.toString('base64');
  const visual = await page.evaluate(async (base64) => {
    const pdfjs = await import('/node_modules/pdfjs-dist/build/pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = '/node_modules/pdfjs-dist/build/pdf.worker.mjs';
    const binary = atob(base64);
    const data = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const pdfDocument = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
    const pdfPage = await pdfDocument.getPage(1);
    const viewport = pdfPage.getViewport({ scale: 3 });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    await pdfPage.render({ canvasContext: context, viewport }).promise;
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let left = canvas.width, right = -1, ink = 0;
    for (let y = 0; y < canvas.height; y += 1) for (let x = 0; x < canvas.width; x += 1) {
      const offset = (y * canvas.width + x) * 4;
      if (pixels[offset] < 180 && pixels[offset + 1] < 180 && pixels[offset + 2] < 180) { left = Math.min(left, x); right = Math.max(right, x); ink += 1; }
    }
    await pdfDocument.destroy();
    return { ink, left, right, width: canvas.width, image: canvas.toDataURL('image/png') };
  }, encoded);
  expect(visual.ink).toBeGreaterThan(200);
  expect(visual.left).toBeGreaterThan(visual.width * 0.2);
  expect(visual.right).toBeGreaterThan(visual.width * 0.55);
  await writeFile(test.info().outputPath('arabic-render.png'), Buffer.from(visual.image.split(',')[1], 'base64'));
});

test('new PDF tool route returns to the PDF section and remains usable at a narrow viewport', async ({ page, isMobile }) => {
  await open(page, 'compress');
  if (isMobile) expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('button', { name: /Back to PDF tools/ }).click();
  await expect(page.getByRole('heading', { name: 'PDF tools' })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/');
});
