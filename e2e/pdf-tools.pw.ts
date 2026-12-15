import { expect, test, type Download, type Page } from '@playwright/test';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';

const browserProblems = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  const problems: string[] = [];
  browserProblems.set(page, problems);
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  page.on('requestfailed', (request) => problems.push(`request failed: ${request.url()} (${request.failure()?.errorText ?? 'unknown'})`));
  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`HTTP ${response.status()}: ${response.url()}`);
  });
});

test.afterEach(async ({ page }) => {
  expect(browserProblems.get(page), 'browser console, page errors, and failed requests').toEqual([]);
});

async function pdfFixture(name: string, widths: number[]) {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (const [index, width] of widths.entries()) {
    const page = document.addPage([width, 600]);
    page.drawText(`PDF_PAGE_${index + 1}_WIDTH_${width}`, { x: 24, y: 540, size: 16, font });
  }
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(await document.save()) };
}

async function imageFixture(page: Page, name: string, width: number, height: number, mimeType = 'image/png') {
  const data = await page.evaluate(async ({ width, height, mimeType }) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#168b78';
    context.fillRect(0, 0, width, height);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('Image fixture encode failed')), mimeType));
    return { type: blob.type, bytes: Array.from(new Uint8Array(await blob.arrayBuffer())) };
  }, { width, height, mimeType });
  return { name, mimeType: data.type, buffer: Buffer.from(data.bytes) };
}

async function openTool(page: Page, name: string) {
  await page.goto('/');
  await page.locator('.toolCard').filter({ has: page.getByRole('heading', { name, exact: true }) }).click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
}

async function waitReady(page: Page) {
  await expect(page.locator('button.process')).toBeEnabled({ timeout: 30_000 });
}

async function readDownload(download: Download) {
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

async function inspectPdf(bytes: Buffer) {
  expect(bytes.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  const document = await PDFDocument.load(bytes);
  const pages: Array<{ width: number; height: number; rotation: number; viewportWidth?: number; viewportHeight?: number; text?: string; hasImage?: boolean }> = document.getPages().map((page) => ({ width: page.getWidth(), height: page.getHeight(), rotation: page.getRotation().angle }));
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes), disableWorker: true, isEvalSupported: false });
  const decoded = await task.promise;
  try {
    for (let index = 0; index < decoded.numPages; index += 1) {
      const page = await decoded.getPage(index + 1);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const operators = await page.getOperatorList();
      pages[index].viewportWidth = viewport.width;
      pages[index].viewportHeight = viewport.height;
      pages[index].text = content.items.map((item) => ('str' in item ? item.str : '')).join(' ').replace(/\s+/g, ' ').trim();
      pages[index].hasImage = operators.fnArray.some((operator) => operator === pdfjs.OPS.paintImageXObject || operator === pdfjs.OPS.paintInlineImageXObject);
      page.cleanup();
    }
  } finally {
    await decoded.destroy();
  }
  return pages;
}

async function downloadMainOutput(page: Page) {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const download = await downloadPromise;
  const bytes = await readDownload(download);
  return { name: download.suggestedFilename(), bytes, pages: await inspectPdf(bytes) };
}

test('Merge PDF reorders files and preserves every source page in sequence', async ({ page }) => {
  await openTool(page, 'Merge PDF');
  await page.locator('input[type=file]').setInputFiles([
    await pdfFixture('alpha.pdf', [500]),
    await pdfFixture('beta.pdf', [800, 850]),
  ]);
  await waitReady(page);
  await page.getByRole('button', { name: 'Move beta.pdf up' }).click();
  await page.getByRole('button', { name: 'Merge PDFs' }).click();
  await expect(page.getByText(/Verified PDF/)).toBeVisible({ timeout: 30_000 });
  const result = await downloadMainOutput(page);
  expect(result.name).toBe('merged.pdf');
  expect(result.pages.map(({ width }) => width)).toEqual([800, 850, 500]);
  expect(result.pages.map(({ text }) => text)).toEqual([
    'PDF_PAGE_1_WIDTH_800', 'PDF_PAGE_2_WIDTH_850', 'PDF_PAGE_1_WIDTH_500',
  ]);
});

test('Images to PDF downloads valid pages in chosen image order with fit-to-image sizing', async ({ page }) => {
  await openTool(page, 'Images to PDF');
  await page.locator('input[type=file]').setInputFiles([
    await imageFixture(page, 'small.png', 31, 21),
    await imageFixture(page, 'wide.png', 73, 29),
  ]);
  await page.getByLabel('Image page size').selectOption('fit');
  await waitReady(page);
  await page.getByRole('button', { name: 'Move wide.png up' }).click();
  await page.getByRole('button', { name: 'Create PDF' }).click();
  await expect(page.getByText(/Verified PDF/)).toBeVisible({ timeout: 30_000 });
  const result = await downloadMainOutput(page);
  expect(result.name).toBe('images.pdf');
  expect(result.pages.map(({ width, height }) => [width, height])).toEqual([[73, 29], [31, 21]]);
  expect(result.pages.map(({ hasImage }) => hasImage)).toEqual([true, true]);
});

test('Images to PDF decodes WEBP and removes an individual queued image', async ({ page }) => {
  await openTool(page, 'Images to PDF');
  await page.locator('input[type=file]').setInputFiles([
    await imageFixture(page, 'remove.png', 27, 19),
    await imageFixture(page, 'keep.webp', 61, 37, 'image/webp'),
  ]);
  await page.getByLabel('Image page size').selectOption('fit');
  await waitReady(page);
  await page.getByRole('button', { name: 'Remove remove.png' }).click();
  await page.getByRole('button', { name: 'Create PDF' }).click();
  await expect(page.getByText(/Verified PDF/)).toBeVisible({ timeout: 30_000 });
  const result = await downloadMainOutput(page);
  expect(result.pages.map(({ width, height }) => [width, height])).toEqual([[61, 37]]);
  expect(result.pages[0].hasImage).toBe(true);
});

test('Images to PDF places portrait and landscape inputs on correctly oriented A4 pages', async ({ page }) => {
  await openTool(page, 'Images to PDF');
  await page.locator('input[type=file]').setInputFiles([
    await imageFixture(page, 'portrait.png', 27, 51),
    await imageFixture(page, 'landscape.png', 53, 29),
  ]);
  await waitReady(page);
  await page.getByRole('button', { name: 'Create PDF' }).click();
  await expect(page.getByText(/Verified PDF/)).toBeVisible({ timeout: 30_000 });
  const result = await downloadMainOutput(page);
  expect(result.pages.map(({ width, height }) => [width, height])).toEqual([[595.28, 841.89], [841.89, 595.28]]);
  expect(result.pages.map(({ hasImage }) => hasImage)).toEqual([true, true]);
});

test('Combine Images & PDFs drag-reorders an exact image, PDF, image, PDF sequence', async ({ page }) => {
  await openTool(page, 'Combine Images & PDFs');
  await page.locator('input[type=file]').setInputFiles([
    await pdfFixture('first.pdf', [610, 660]),
    await imageFixture(page, 'image-one.png', 33, 25),
    await pdfFixture('second.pdf', [810, 860]),
    await imageFixture(page, 'image-two.png', 45, 35),
  ]);
  await page.getByLabel('Image page size').selectOption('fit');
  await waitReady(page);
  const rows = page.locator('.pdfFileRow');
  await rows.nth(3).scrollIntoViewIfNeeded();
  await rows.nth(0).dragTo(rows.nth(3));
  await expect(page.locator('.pdfFileRow .fileName b')).toHaveText(['image-one.png', 'second.pdf', 'image-two.png', 'first.pdf']);
  await page.getByRole('button', { name: 'Create PDF' }).click();
  await expect(page.getByText(/Verified PDF/)).toBeVisible({ timeout: 30_000 });
  const result = await downloadMainOutput(page);
  expect(result.name).toBe('combined.pdf');
  expect(result.pages.map(({ width, height }) => [width, height])).toEqual([[33, 25], [810, 600], [860, 600], [45, 35], [610, 600], [660, 600]]);
  expect(result.pages.map(({ hasImage }) => hasImage)).toEqual([true, false, false, true, false, false]);
  expect(result.pages.map(({ text }) => text)).toEqual([
    '', 'PDF_PAGE_1_WIDTH_810', 'PDF_PAGE_2_WIDTH_860', '', 'PDF_PAGE_1_WIDTH_610', 'PDF_PAGE_2_WIDTH_660',
  ]);
});

test('mixed valid and unsupported input keeps the named error visible after processing', async ({ page }) => {
  await openTool(page, 'Combine Images & PDFs');
  await page.locator('input[type=file]').setInputFiles([
    await pdfFixture('accepted.pdf', [440]),
    { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a PDF or image') },
  ]);
  await waitReady(page);
  await expect(page.getByRole('alert', { name: 'PDF processing errors' })).toContainText('notes.txt');
  await expect(page.getByRole('alert', { name: 'PDF processing errors' })).toContainText('Unsupported file');
  await page.getByRole('button', { name: 'Create PDF' }).click();
  await expect(page.getByText(/Verified PDF/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('alert', { name: 'PDF processing errors' })).toContainText('notes.txt');
  const result = await downloadMainOutput(page);
  expect(result.pages.map(({ text }) => text)).toEqual(['PDF_PAGE_1_WIDTH_440']);
});

test('Split PDF creates valid range downloads with the requested pages', async ({ page }) => {
  await openTool(page, 'Split PDF');
  await page.locator('input[type=file]').setInputFiles(await pdfFixture('source.pdf', [400, 450, 500, 550]));
  await page.getByLabel(/Page ranges/).fill('1-2, 4');
  await waitReady(page);
  await page.getByRole('button', { name: 'Split PDF' }).click();
  await expect(page.getByText('source-part-1.pdf')).toBeVisible({ timeout: 30_000 });
  const partOneDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download source-part-1.pdf' }).click();
  const partOne = await readDownload(await partOneDownload);
  const inspectedOne = await inspectPdf(partOne);
  expect(inspectedOne.map(({ width }) => width)).toEqual([400, 450]);
  expect(inspectedOne.map(({ text }) => text)).toEqual(['PDF_PAGE_1_WIDTH_400', 'PDF_PAGE_2_WIDTH_450']);
  const partTwoDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download source-part-2.pdf' }).click();
  const partTwo = await readDownload(await partTwoDownload);
  const inspectedTwo = await inspectPdf(partTwo);
  expect(inspectedTwo.map(({ width }) => width)).toEqual([550]);
  expect(inspectedTwo.map(({ text }) => text)).toEqual(['PDF_PAGE_4_WIDTH_550']);
});

test('Extract PDF Pages preserves the selected page order in a valid download', async ({ page }) => {
  await openTool(page, 'Extract PDF Pages');
  await page.locator('input[type=file]').setInputFiles(await pdfFixture('extract.pdf', [400, 450, 500]));
  await page.getByLabel(/Page ranges/).fill('3, 1');
  await waitReady(page);
  await page.getByRole('button', { name: 'Extract pages' }).click();
  await expect(page.getByText(/Verified PDF/)).toBeVisible({ timeout: 30_000 });
  const result = await downloadMainOutput(page);
  expect(result.name).toBe('extract-extracted.pdf');
  expect(result.pages.map(({ width }) => width)).toEqual([500, 400]);
  expect(result.pages.map(({ text }) => text)).toEqual(['PDF_PAGE_3_WIDTH_500', 'PDF_PAGE_1_WIDTH_400']);
});

test('Rotate PDF applies the chosen angle to selected pages only', async ({ page }) => {
  await openTool(page, 'Rotate PDF');
  await page.locator('input[type=file]').setInputFiles(await pdfFixture('rotate.pdf', [400, 450, 500]));
  await page.getByLabel(/Pages to rotate/).fill('2');
  await page.getByLabel('Rotation').selectOption('270');
  await waitReady(page);
  await page.getByRole('button', { name: 'Rotate PDF' }).click();
  await expect(page.getByText(/Verified PDF/)).toBeVisible({ timeout: 30_000 });
  const result = await downloadMainOutput(page);
  expect(result.name).toBe('rotate-rotated.pdf');
  expect(result.pages.map(({ width, rotation }) => [width, rotation])).toEqual([[400, 0], [450, 270], [500, 0]]);
  expect(result.pages.map(({ viewportWidth, viewportHeight }) => [viewportWidth, viewportHeight])).toEqual([[400, 600], [600, 450], [500, 600]]);
  expect(result.pages.map(({ text }) => text)).toEqual(['PDF_PAGE_1_WIDTH_400', 'PDF_PAGE_2_WIDTH_450', 'PDF_PAGE_3_WIDTH_500']);
});

test('page range validation reports malformed, repeated, reversed, zero, and out-of-range input', async ({ page }) => {
  await openTool(page, 'Extract PDF Pages');
  await page.locator('input[type=file]').setInputFiles(await pdfFixture('range.pdf', [400, 450, 500]));
  const invalidCases = [
    ['1-4', 'beyond this PDF'],
    ['3-1', 'must start at or before'],
    ['0', 'Page numbers start at 1'],
    ['1-2,2', 'overlap'],
    ['page one', 'not a valid page'],
  ];
  for (const [value, message] of invalidCases) {
    await page.getByLabel(/Page ranges/).fill(value);
    await page.getByRole('button', { name: 'Extract pages' }).click();
    await expect(page.getByRole('alert')).toContainText(message);
  }
  await expect(page.getByText(/Verified PDF/)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Add your files' })).toBeVisible();
});

test('empty PDF page selection stays neutral until processing and then shows a required-range error', async ({ page }) => {
  await openTool(page, 'Split PDF');
  await page.locator('input[type=file]').setInputFiles(await pdfFixture('empty-range.pdf', [400]));
  await waitReady(page);
  await page.getByRole('button', { name: 'Split PDF' }).click();
  await expect(page.getByRole('alert')).toContainText('Enter one or more pages or ranges');
  await expect(page.getByText(/Verified PDF/)).toHaveCount(0);
});

test('empty tool selection keeps the processing action disabled', async ({ page }) => {
  await openTool(page, 'Merge PDF');
  await expect(page.locator('.pdfFileRow')).toHaveCount(0);
  await expect(page.locator('button.process')).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'Add your files' })).toBeVisible();
});

test('corrupted PDF with a PDF signature is rejected before processing', async ({ page }) => {
  await openTool(page, 'Merge PDF');
  await page.locator('input[type=file]').setInputFiles({ name: 'broken.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7\nthis is not a document') });
  await expect(page.getByRole('alert', { name: 'PDF processing errors' })).toContainText('broken.pdf');
  await expect(page.locator('.pdfFileRow')).toHaveCount(0);
  await expect(page.locator('button.process')).toBeDisabled();
});

test('enforces the 20-file selection limit and names the extra files', async ({ page }) => {
  await openTool(page, 'Merge PDF');
  const fixture = await pdfFixture('source.pdf', [400]);
  const files = Array.from({ length: 21 }, (_, index) => ({ ...fixture, name: `source-${index + 1}.pdf` }));
  await page.locator('input[type=file]').setInputFiles(files);
  await expect(page.locator('.pdfFileRow')).toHaveCount(20, { timeout: 30_000 });
  await expect(page.getByRole('alert', { name: 'PDF processing errors' })).toContainText('Additional files');
  await expect(page.getByRole('alert', { name: 'PDF processing errors' })).toContainText('up to 20 files');
});

test('rejects a file one byte above the 50 MB per-file limit', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Run the single 50 MB boundary fixture once to limit memory use.');
  await openTool(page, 'Merge PDF');
  await page.locator('input[type=file]').evaluate((input: HTMLInputElement) => {
    const file = new File([new Uint8Array(50 * 1024 * 1024 + 1)], 'over-limit.pdf', { type: 'application/pdf' });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.getByRole('alert', { name: 'PDF processing errors' })).toContainText('over-limit.pdf', { timeout: 30_000 });
  await expect(page.getByRole('alert', { name: 'PDF processing errors' })).toContainText('50 MB or smaller');
  await expect(page.locator('.pdfFileRow')).toHaveCount(0);
});

test('enforces the 100 MB combined selection limit using bounded-size fixtures', async ({ page }) => {
  await openTool(page, 'Merge PDF');
  const fixture = await pdfFixture('small.pdf', [400]);
  await page.locator('input[type=file]').evaluate((input: HTMLInputElement, fileBytes: number[]) => {
    const transfer = new DataTransfer();
    for (const [name, declaredSize] of [['first.pdf', 49], ['second.pdf', 49], ['third.pdf', 3]] as const) {
      const file = new File([Uint8Array.from(fileBytes)], name, { type: 'application/pdf' });
      Object.defineProperty(file, 'size', { value: declaredSize * 1024 * 1024 });
      transfer.items.add(file);
    }
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, Array.from(fixture.buffer));
  await expect(page.locator('.pdfFileRow')).toHaveCount(2, { timeout: 30_000 });
  await expect(page.getByRole('alert', { name: 'PDF processing errors' })).toContainText('third.pdf');
  await expect(page.getByRole('alert', { name: 'PDF processing errors' })).toContainText('100 MB');
});
