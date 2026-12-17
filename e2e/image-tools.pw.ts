import { expect, test, type Download, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

type ImageFile = { name: string; mimeType: string; buffer: Buffer };
type Pattern = 'quadrants' | 'photo' | 'noise' | 'solid' | 'transparent';
type FixtureOptions = { mimeType?: string; width?: number; height?: number; pattern?: Pattern; quality?: number; name?: string };

async function makeFixture(page: Page, options: FixtureOptions = {}): Promise<ImageFile> {
  const mimeType = options.mimeType ?? 'image/png';
  const width = options.width ?? 80;
  const height = options.height ?? 40;
  const pattern = options.pattern ?? 'quadrants';
  const quality = options.quality ?? 0.92;
  const dataUrl = await page.evaluate(async ({ mimeType, width, height, pattern, quality }) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    if (pattern === 'quadrants') {
      context.fillStyle = '#ef2020'; context.fillRect(0, 0, width / 2, height / 2);
      context.fillStyle = '#16bf48'; context.fillRect(width / 2, 0, width / 2, height / 2);
      context.fillStyle = '#2368ef'; context.fillRect(0, height / 2, width / 2, height / 2);
      context.fillStyle = '#f2d525'; context.fillRect(width / 2, height / 2, width / 2, height / 2);
    } else if (pattern === 'solid') {
      context.fillStyle = '#db46a4'; context.fillRect(0, 0, width, height);
    } else if (pattern === 'transparent') {
      context.fillStyle = 'rgba(255, 0, 0, 0.5)'; context.fillRect(0, 0, Math.floor(width / 2), height);
    } else {
      const pixels = context.createImageData(width, height);
      let seed = 8675309;
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const index = (y * width + x) * 4;
          if (pattern === 'noise') {
            seed = (seed * 1664525 + 1013904223) >>> 0;
            pixels.data[index] = seed & 255;
            seed = (seed * 1664525 + 1013904223) >>> 0;
            pixels.data[index + 1] = seed & 255;
            seed = (seed * 1664525 + 1013904223) >>> 0;
            pixels.data[index + 2] = seed & 255;
          } else {
            const wave = Math.sin(x / 19) * 34 + Math.cos(y / 13) * 28;
            pixels.data[index] = Math.max(0, Math.min(255, 38 + x * 0.36 + wave));
            pixels.data[index + 1] = Math.max(0, Math.min(255, 85 + y * 0.22 - wave / 2));
            pixels.data[index + 2] = Math.max(0, Math.min(255, 160 - x * 0.18 + wave / 3));
          }
          pixels.data[index + 3] = 255;
        }
      }
      context.putImageData(pixels, 0, 0);
    }
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
      (value) => value ? resolve(value) : reject(new Error(`Could not generate ${mimeType} test fixture`)),
      mimeType,
      quality,
    ));
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
  }, { mimeType, width, height, pattern, quality });
  const ext = mimeType === 'image/jpeg' ? 'jpg' : mimeType.split('/')[1];
  return { name: options.name ?? `fixture.${ext}`, mimeType, buffer: Buffer.from(dataUrl.split(',')[1], 'base64') };
}

function hasSignature(bytes: Buffer, mimeType: string) {
  if (mimeType === 'image/avif') return bytes.toString('ascii', 4, 8) === 'ftyp' && ['avif', 'avis'].includes(bytes.toString('ascii', 8, 12));
  if (mimeType === 'image/png') return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mimeType === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
}

async function openTool(page: Page, name: string) {
  await page.goto('/');
  await page.locator('.toolCard').filter({ has: page.getByRole('heading', { name, exact: true }) }).click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
}

async function startProcessing(page: Page, files: ImageFile[]) {
  await page.locator('input[type=file]').setInputFiles(files);
  await expect(page.getByRole('button', { name: 'Process images' })).toBeEnabled();
  await page.getByRole('button', { name: 'Process images' }).click();
}

async function uploadAndProcess(page: Page, files: ImageFile[]) {
  await startProcessing(page, files);
  await expect(page.locator('.visuallyHidden[role="status"]')).toContainText(/verified|Processing complete/, { timeout: 30_000 });
}

async function inspectOutput(page: Page, index = -1) {
  const stored = await page.evaluate(async (index) => {
    const blobs = (window as unknown as { __filePilotBlobs: Blob[] }).__filePilotBlobs;
    const outputs = blobs.filter((blob) => ['image/png', 'image/jpeg', 'image/webp'].includes(blob.type));
    const blob = outputs.at(index);
    if (!blob) return null;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(bitmap, 0, 0);
    const sample = (x: number, y: number) => Array.from(context.getImageData(x, y, 1, 1).data);
    const result = {
      type: blob.type,
      size: blob.size,
      width: bitmap.width,
      height: bitmap.height,
      bytes: Array.from(bytes),
      samples: [sample(Math.floor(bitmap.width * 0.25), Math.floor(bitmap.height * 0.25)), sample(Math.floor(bitmap.width * 0.75), Math.floor(bitmap.height * 0.25)), sample(Math.floor(bitmap.width * 0.25), Math.floor(bitmap.height * 0.75)), sample(Math.floor(bitmap.width * 0.75), Math.floor(bitmap.height * 0.75))],
    };
    bitmap.close();
    return result;
  }, index);
  expect(stored, 'the application should create a browser output blob').not.toBeNull();
  const result = stored!;
  const bytes = Buffer.from(result.bytes);
  expect(result.size).toBeGreaterThan(0);
  expect(hasSignature(bytes, result.type)).toBe(true);
  return { ...result, bytes };
}

async function sampledPixelError(page: Page, source: ImageFile, output: Buffer) {
  return page.evaluate(async ({ sourceBase64, sourceType, outputBase64 }) => {
    const decode = async (base64: string, type: string) => {
      const raw = atob(base64);
      const bytes = Uint8Array.from(raw, (character) => character.charCodeAt(0));
      return createImageBitmap(new Blob([bytes], { type }));
    };
    const [original, encoded] = await Promise.all([
      decode(sourceBase64, sourceType),
      decode(outputBase64, 'image/webp'),
    ]);
    const canvas = document.createElement('canvas');
    canvas.width = original.width;
    canvas.height = original.height;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(original, 0, 0);
    const originalPixels = context.getImageData(0, 0, canvas.width, canvas.height);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(encoded, 0, 0, canvas.width, canvas.height);
    const encodedPixels = context.getImageData(0, 0, canvas.width, canvas.height);
    let error = 0;
    let samples = 0;
    for (let row = 0; row < 24; row += 1) {
      for (let column = 0; column < 24; column += 1) {
        const pixel = (Math.floor((row + 0.5) * canvas.height / 24) * canvas.width + Math.floor((column + 0.5) * canvas.width / 24)) * 4;
        for (let channel = 0; channel < 3; channel += 1) error += Math.abs(originalPixels.data[pixel + channel] - encodedPixels.data[pixel + channel]);
        samples += 3;
      }
    }
    original.close();
    encoded.close();
    return error / samples;
  }, { sourceBase64: source.buffer.toString('base64'), sourceType: source.mimeType, outputBase64: output.toString('base64') });
}

async function readDownload(download: Download) {
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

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
  await page.addInitScript(() => {
    const original = URL.createObjectURL.bind(URL);
    (window as unknown as { __filePilotBlobs: Blob[] }).__filePilotBlobs = [];
    URL.createObjectURL = (object) => {
      if (object instanceof Blob) (window as unknown as { __filePilotBlobs: Blob[] }).__filePilotBlobs.push(object);
      return original(object);
    };
  });
});

test.afterEach(async ({ page }) => {
  expect(browserProblems.get(page), 'browser console, page errors, and failed requests').toEqual([]);
});

const conversions = [
  ['JPG to PNG', 'image/jpeg', 'image/png', 'fixture.png'],
  ['PNG to JPG', 'image/png', 'image/jpeg', 'fixture.jpg'],
  ['WEBP to JPG', 'image/webp', 'image/jpeg', 'fixture.jpg'],
  ['JPG to WEBP', 'image/jpeg', 'image/webp', 'fixture.webp'],
  ['PNG to WEBP', 'image/png', 'image/webp', 'fixture.webp'],
  ['WEBP to PNG', 'image/webp', 'image/png', 'fixture.png'],
] as const;

for (const [tool, inputType, outputType, outputName] of conversions) {
  test(`${tool} generates a correctly signed, decodable output and a valid download`, async ({ page }) => {
    await openTool(page, tool);
    await uploadAndProcess(page, [await makeFixture(page, { mimeType: inputType, width: 320, height: 180, pattern: 'photo' })]);
    const output = await inspectOutput(page);
    expect(output.type).toBe(outputType);
    expect(output.width).toBe(320);
    expect(output.height).toBe(180);
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: `Download ${outputName}` }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(outputName);
    const downloadedBytes = await readDownload(download);
    expect(hasSignature(downloadedBytes, outputType)).toBe(true);
    expect(downloadedBytes.equals(output.bytes)).toBe(true);
  });
}

test('image selection accepts the 50 MB boundary and rejects files above it', async ({ page }) => {
  await openTool(page, 'Compress image');
  const fixture = await makeFixture(page);
  const setSizedImage = async (size: number, name: string) => page.locator('input[type=file]').evaluate((input: HTMLInputElement, payload: { bytes: number[]; size: number; name: string }) => {
    const file = new File([Uint8Array.from(payload.bytes)], payload.name, { type: 'image/png' });
    Object.defineProperty(file, 'size', { value: payload.size });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, { bytes: Array.from(fixture.buffer), size, name });
  await setSizedImage(50 * 1024 * 1024, 'at-limit.png');
  await expect(page.locator('.fileList .fileRow')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Process images' })).toBeEnabled();
  await page.reload();
  await openTool(page, 'Compress image');
  await setSizedImage(50 * 1024 * 1024 + 1, 'over-limit.png');
  await expect(page.locator('.error')).toContainText('over-limit.png');
  await expect(page.locator('.error')).toContainText('50 MB or smaller');
  await expect(page.locator('.fileList .fileRow')).toHaveCount(0);
}); 

test('image selection enforces the 30-file batch limit and reports extra files', async ({ page }) => {
  await openTool(page, 'Compress image');
  const fixture = await makeFixture(page);
  const files = Array.from({ length: 31 }, (_, index) => ({ ...fixture, name: `image-${index + 1}.png` }));
  await page.locator('input[type=file]').setInputFiles(files);
  await expect(page.locator('.fileList .fileRow')).toHaveCount(30);
  await expect(page.locator('.error')).toContainText('image-31.png');
  await expect(page.locator('.error')).toContainText('up to 30 images per batch');
});

test('image selection enforces a 100 MB combined size limit', async ({ page }) => {
  await openTool(page, 'Compress image');
  const fixture = await makeFixture(page);
  await page.locator('input[type=file]').evaluate((input: HTMLInputElement, bytes: number[]) => {
    const transfer = new DataTransfer();
    for (const [name, size] of [['first.png', 40], ['second.png', 40], ['third.png', 30]] as const) {
      const file = new File([Uint8Array.from(bytes)], name, { type: 'image/png' });
      Object.defineProperty(file, 'size', { value: size * 1024 * 1024 });
      transfer.items.add(file);
    }
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, Array.from(fixture.buffer));
  await expect(page.locator('.fileList .fileRow')).toHaveCount(2);
  await expect(page.locator('.error')).toContainText('third.png');
  await expect(page.locator('.error')).toContainText('combined image selection must be 100 MB or smaller');
});

test('compression compares actual bytes at different qualities on a detailed large source', async ({ page }) => {
  await openTool(page, 'Compress image');
  await expect(page.locator('#quality-help')).toContainText('100% means maximum image quality, not maximum compression');
  await expect(page.locator('#quality')).toHaveAttribute('aria-describedby', 'quality-help');
  const source = await makeFixture(page, { mimeType: 'image/png', width: 2048, height: 1536, pattern: 'photo' });
  await page.locator('input[type=file]').setInputFiles(source);
  await page.locator('#quality').focus();
  await page.locator('#quality').press('Home');
  await expect(page.getByText('10%', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Process images' }).click();
  await expect(page.locator('.visuallyHidden[role="status"]')).toContainText('verified', { timeout: 30_000 });
  const low = await inspectOutput(page);
  expect(low.type).toBe('image/webp');
  expect(low.size).toBeLessThan(source.buffer.byteLength);
  const lowError = await sampledPixelError(page, source, low.bytes);
  await expect(page.locator('.sizeComparison')).toContainText(`Original: ${source.buffer.byteLength.toLocaleString()} bytes`);
  await expect(page.locator('.sizeComparison')).toContainText(`Output: ${low.size.toLocaleString()} bytes`);
  await expect(page.locator('.sizeComparison')).toContainText(`Reduced by ${(source.buffer.byteLength - low.size).toLocaleString()} bytes`);
  const compressedDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download fixture.webp' }).click();
  const compressedDownload = await compressedDownloadPromise;
  const compressedBytes = await readDownload(compressedDownload);
  expect(hasSignature(compressedBytes, 'image/webp')).toBe(true);
  expect(compressedBytes.equals(low.bytes)).toBe(true);

  const startOver = page.getByRole('button', { name: 'Start over' });
  await expect(startOver).toBeVisible();
  expect(await startOver.evaluate((button) => button.getBoundingClientRect().height)).toBeGreaterThanOrEqual(40);
  await startOver.click();
  await page.locator('input[type=file]').setInputFiles(source);
  await page.locator('#quality').focus();
  await page.locator('#quality').press('End');
  await expect(page.getByText('100%', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Process images' }).click();
  await expect(page.locator('.visuallyHidden[role="status"]')).toContainText('verified', { timeout: 30_000 });
  const high = await inspectOutput(page);
  expect(high.type).toBe('image/webp');
  expect(high.size).not.toBe(low.size);
  expect(await sampledPixelError(page, source, high.bytes)).toBeLessThan(lowError);
});

test('compression keeps the original available and states the exact increase when re-encoding grows a file', async ({ page }) => {
  await openTool(page, 'Compress image');
  const alreadyCompressed = await makeFixture(page, { mimeType: 'image/webp', width: 320, height: 240, pattern: 'noise', quality: 0.05, name: 'already-compressed.webp' });
  await uploadAndProcess(page, [alreadyCompressed]);
  const output = await inspectOutput(page);
  const delta = output.size - alreadyCompressed.buffer.byteLength;
  expect(delta, 'the low-quality already-compressed WebP fixture should exercise the larger-output case').toBeGreaterThan(0);
  await expect(page.locator('.visuallyHidden[role="status"]')).toContainText('did not reduce file size');
  await expect(page.locator('.sizeComparison')).toContainText(`Original: ${alreadyCompressed.buffer.byteLength.toLocaleString()} bytes`);
  await expect(page.locator('.sizeComparison')).toContainText(`Output: ${output.size.toLocaleString()} bytes`);
  await expect(page.locator('.sizeComparison')).toContainText(`Output is ${delta.toLocaleString()} bytes larger`);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download original already-compressed.webp' }).click();
  const originalDownload = await downloadPromise;
  expect(originalDownload.suggestedFilename()).toBe('already-compressed.webp');
  expect((await readDownload(originalDownload)).equals(alreadyCompressed.buffer)).toBe(true);
});

test('resizing preserves aspect ratio with one dimension and uses exact dimensions when both are set', async ({ page }) => {
  await openTool(page, 'Resize image');
  await page.locator('input[type=file]').setInputFiles(await makeFixture(page, { width: 320, height: 180, pattern: 'photo' }));
  await page.getByLabel('Output width in pixels').fill('12001');
  await page.getByRole('button', { name: 'Process images' }).click();
  await expect(page.getByRole('alert')).toContainText('Width must be between 1 and 12,000 pixels');
  await expect(page.getByLabel('Output width in pixels')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Output height in pixels')).toHaveAttribute('aria-invalid', 'false');
  await page.getByLabel('Output width in pixels').fill('120');
  await expect(page.getByText('Dimension values are valid.')).toBeVisible();
  await page.getByRole('button', { name: 'Process images' }).click();
  await expect(page.locator('.visuallyHidden[role="status"]')).toContainText('Processing complete', { timeout: 30_000 });
  const proportional = await inspectOutput(page);
  expect([proportional.width, proportional.height]).toEqual([120, 68]);

  await page.getByRole('button', { name: 'Start over' }).click();
  await page.locator('input[type=file]').setInputFiles(await makeFixture(page, { width: 320, height: 180, pattern: 'photo' }));
  await page.getByLabel('Output width in pixels').fill('100');
  await page.getByLabel('Output height in pixels').fill('90');
  await page.getByRole('button', { name: 'Process images' }).click();
  await expect(page.locator('.visuallyHidden[role="status"]')).toContainText('Processing complete', { timeout: 30_000 });
  const exact = await inspectOutput(page);
  expect([exact.width, exact.height]).toEqual([100, 90]);
});

test('crop keeps the centered source region and emits the requested size', async ({ page }) => {
  await openTool(page, 'Crop image');
  await page.locator('input[type=file]').setInputFiles(await makeFixture(page, { width: 80, height: 40, pattern: 'quadrants' }));
  await page.getByLabel('Output width in pixels').fill('40');
  await page.getByLabel('Output height in pixels').fill('20');
  await page.getByRole('button', { name: 'Process images' }).click();
  await expect(page.locator('.visuallyHidden[role="status"]')).toContainText('Processing complete', { timeout: 30_000 });
  const output = await inspectOutput(page);
  expect([output.width, output.height]).toEqual([40, 20]);
  expect(output.samples.map((sample) => sample.slice(0, 3))).toEqual([[239, 32, 32], [22, 191, 72], [35, 104, 239], [242, 213, 37]]);
});

test('crop requires valid dimensions and leaves empty fields neutral beforehand', async ({ page }) => {
  await openTool(page, 'Crop image');
  await page.locator('input[type=file]').setInputFiles(await makeFixture(page));
  await expect(page.getByLabel('Output width in pixels')).not.toHaveClass(/invalid|valid/);
  await page.getByRole('button', { name: 'Process images' }).click();
  await expect(page.getByRole('alert')).toContainText('Enter both crop width and height');
  await expect(page.getByLabel('Output width in pixels')).toHaveAttribute('aria-invalid', 'true');
});

test('rotation changes pixel orientation as well as dimensions', async ({ page }) => {
  await openTool(page, 'Rotate image');
  await page.locator('input[type=file]').setInputFiles(await makeFixture(page, { width: 80, height: 40, pattern: 'quadrants' }));
  await page.getByRole('button', { name: 'Rotate right 90 degrees' }).click();
  await page.getByRole('button', { name: 'Process images' }).click();
  await expect(page.locator('.visuallyHidden[role="status"]')).toContainText('Processing complete', { timeout: 30_000 });
  const output = await inspectOutput(page);
  expect([output.width, output.height]).toEqual([40, 80]);
  expect(output.samples.map((sample) => sample.slice(0, 3))).toEqual([[35, 104, 239], [239, 32, 32], [242, 213, 37], [22, 191, 72]]);
});

test('general converter rejects invalid files and emits the chosen format signature', async ({ page }) => {
  await openTool(page, 'Image format converter');
  await page.locator('input[type=file]').setInputFiles({ name: 'bad.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not an image') });
  await expect(page.getByRole('alert')).toContainText(/Choose a JPEG, PNG, WEBP, GIF, AVIF image/);
  await page.getByLabel('Output format').selectOption('image/jpeg');
  await uploadAndProcess(page, [await makeFixture(page, { width: 320, height: 180, pattern: 'photo' })]);
  const output = await inspectOutput(page);
  expect(output.type).toBe('image/jpeg');
  expect(hasSignature(output.bytes, 'image/jpeg')).toBe(true);
});

test('batch converter preserves valid outputs and names each failed file', async ({ page }) => {
  await openTool(page, 'Batch image converter');
  await page.getByLabel('Output format').selectOption('image/png');
  const first = await makeFixture(page, { mimeType: 'image/jpeg', width: 320, height: 180, pattern: 'photo', name: 'first.jpg' });
  const invalid = { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not png bytes') };
  const third = await makeFixture(page, { mimeType: 'image/webp', width: 640, height: 480, pattern: 'noise', name: 'third.webp' });
  await uploadAndProcess(page, [first, invalid, third]);
  await expect(page.getByRole('button', { name: 'Download first.png' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download third.png' })).toBeVisible();
  await expect(page.getByRole('alert', { name: 'Files that could not be processed' })).toContainText('broken.png');
  const outputs = await page.evaluate(() => (window as unknown as { __filePilotBlobs: Blob[] }).__filePilotBlobs.filter((blob) => blob.type === 'image/png').length);
  expect(outputs).toBe(2);
  expect((await inspectOutput(page, 0)).width).toBe(320);
  expect((await inspectOutput(page, 1)).height).toBe(480);
  const downloads: Download[] = [];
  let resolveDownloads!: () => void;
  const allDownloads = new Promise<void>((resolve) => { resolveDownloads = resolve; });
  const collectDownload = (download: Download) => {
    downloads.push(download);
    if (downloads.length === 2) {
      page.off('download', collectDownload);
      resolveDownloads();
    }
  };
  page.on('download', collectDownload);
  await page.getByRole('button', { name: 'Download all files' }).click();
  await allDownloads;
  expect(downloads.map((download) => download.suggestedFilename()).sort()).toEqual(['first.png', 'third.png']);
  expect(hasSignature(await readDownload(downloads[0]), 'image/png')).toBe(true);
  expect(hasSignature(await readDownload(downloads[1]), 'image/png')).toBe(true);
});

test('general converter decodes an animated GIF input as its advertised still image', async ({ page }) => {
  await openTool(page, 'Image format converter');
  await page.getByLabel('Output format').selectOption('image/png');
  const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
  await uploadAndProcess(page, [{ name: 'one-pixel.gif', mimeType: 'image/gif', buffer: gif }]);
  const output = await inspectOutput(page);
  expect(output.type).toBe('image/png');
  expect([output.width, output.height]).toEqual([1, 1]);
});

test('general converter accepts a valid AVIF fixture, decodes it, and downloads a matching PNG', async ({ page }) => {
  const avif = await readFile(new URL('./fixtures/red.avif', import.meta.url));
  expect(hasSignature(avif, 'image/avif')).toBe(true);
  await openTool(page, 'Image format converter');
  await page.getByLabel('Output format').selectOption('image/png');
  const dimensions = await page.evaluate(async (bytes) => {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(bytes)], { type: 'image/avif' }));
    const result = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return result;
  }, Array.from(avif));
  await uploadAndProcess(page, [{ name: 'red.avif', mimeType: 'image/avif', buffer: avif }]);
  const output = await inspectOutput(page);
  expect(output.type).toBe('image/png');
  expect([output.width, output.height]).toEqual([dimensions.width, dimensions.height]);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download red.png' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('red.png');
  const bytes = await readDownload(download);
  expect(hasSignature(bytes, 'image/png')).toBe(true);
  expect(bytes.equals(output.bytes)).toBe(true);
});

test('dedicated AVIF to JPG tool decodes AVIF and creates a valid JPEG', async ({ page }) => {
  const avif = await readFile(new URL('./fixtures/red.avif', import.meta.url));
  await openTool(page, 'AVIF to JPG');
  await uploadAndProcess(page, [{ name: 'red.avif', mimeType: 'image/avif', buffer: avif }]);
  const output = await inspectOutput(page);
  expect(output.type).toBe('image/jpeg');
  expect(hasSignature(output.bytes, 'image/jpeg')).toBe(true);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download red.jpg' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('red.jpg');
  expect(hasSignature(await readDownload(download), 'image/jpeg')).toBe(true);
});

test('PNG to JPG flattens transparent pixels onto the advertised white background', async ({ page }) => {
  await openTool(page, 'PNG to JPG');
  await uploadAndProcess(page, [await makeFixture(page, { width: 80, height: 40, pattern: 'transparent' })]);
  const output = await inspectOutput(page);
  expect(output.type).toBe('image/jpeg');
  expect(output.samples[1].slice(0, 3)).toEqual([255, 255, 255]);
});

test('corrupt single image reports a processing error and does not show success', async ({ page }) => {
  await openTool(page, 'Image format converter');
  await startProcessing(page, [{ name: 'corrupt.png', mimeType: 'image/png', buffer: Buffer.from('not an image') }]);
  await expect(page.getByRole('alert')).toContainText('corrupt.png');
  await expect(page.locator('.visuallyHidden[role="status"]')).toContainText('1 file failed');
});

test('workspace has no horizontal overflow on desktop and mobile', async ({ page }) => {
  await openTool(page, 'Batch image converter');
  const dimensions = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.client);
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
});

test('Go back to tools returns directly to the Image Tools section from every tool', async ({ page }) => {
  const toolNames = [
    'Compress image', 'Resize image', 'JPG to PNG', 'PNG to JPG', 'WEBP to JPG', 'JPG to WEBP',
    'PNG to WEBP', 'WEBP to PNG', 'Rotate image', 'Crop image', 'AVIF to JPG', 'Image format converter', 'Batch image converter',
  ];
  await page.goto('/');

  for (const name of toolNames) {
    await page.locator('.toolCard').filter({ has: page.getByRole('heading', { name, exact: true }) }).click();
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
    await page.getByRole('button', { name: '← Go back to tools' }).click();
    await page.waitForFunction(() => {
      const section = document.getElementById('tools');
      return Boolean(section && Math.abs(section.getBoundingClientRect().top) < 30);
    });
    await expect(page.locator('#tools').getByRole('heading', { name: 'Image tools' })).toBeVisible();
  }
});
