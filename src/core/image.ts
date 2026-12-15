export type ImageMime = 'image/jpeg' | 'image/png' | 'image/webp';
export type ImageOptions = {
  format: ImageMime;
  quality: number;
  width?: number;
  height?: number;
  rotation: number;
  crop?: boolean;
};

export type Dimensions = { width: number; height: number };

export function validateImage(
  file: File,
  maxBytes = 50 * 1024 * 1024,
  allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'],
) {
  if (!allowedTypes.includes(file.type)) {
    const supported = allowedTypes.map((type) => type.replace('image/', '').toUpperCase()).join(', ');
    throw new Error(`Choose a ${supported} image for this tool.`);
  }
  if (file.size === 0) throw new Error('This file is empty.');
  if (file.size > maxBytes) throw new Error('Images must be 50 MB or smaller.');
}

export function outputDimensions(inputWidth: number, inputHeight: number, options: ImageOptions): Dimensions {
  let width = options.width ?? inputWidth;
  let height = options.height ?? inputHeight;
  if (options.width !== undefined && options.height === undefined) height = Math.round(width * inputHeight / inputWidth);
  if (options.height !== undefined && options.width === undefined) width = Math.round(height * inputWidth / inputHeight);
  width = Math.max(1, Math.round(width));
  height = Math.max(1, Math.round(height));

  if (width > 12_000 || height > 12_000 || width * height > 40_000_000) {
    throw new Error('Output dimensions are too large. Choose dimensions below 12,000 pixels and 40 megapixels.');
  }

  const rotation = ((options.rotation % 360) + 360) % 360;
  return rotation === 90 || rotation === 270
    ? { width: height, height: width }
    : { width, height };
}

function hasExpectedSignature(bytes: Uint8Array, mime: ImageMime) {
  if (mime === 'image/png') return [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte);
  if (mime === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
}

export async function verifyOutput(blob: Blob, options: ImageOptions, dimensions: Dimensions) {
  if (blob.size === 0) throw new Error('The browser could not create an output image.');
  if (blob.type !== options.format) {
    throw new Error(`The browser returned ${blob.type || 'an unknown format'} instead of ${options.format.replace('image/', '').toUpperCase()}.`);
  }
  const signature = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  if (!hasExpectedSignature(signature, options.format)) {
    throw new Error('The browser created an invalid image file. Please try another format or browser.');
  }

  try {
    if (typeof createImageBitmap === 'function') {
      const decoded = await createImageBitmap(blob);
      const actual = { width: decoded.width, height: decoded.height };
      decoded.close();
      if (actual.width !== dimensions.width || actual.height !== dimensions.height) {
        throw new Error(`The browser returned ${actual.width} × ${actual.height} pixels instead of ${dimensions.width} × ${dimensions.height}.`);
      }
    } else {
      const image = await loadImage(new File([blob], 'output', { type: blob.type }));
      if (image.naturalWidth !== dimensions.width || image.naturalHeight !== dimensions.height) {
        throw new Error(`The browser returned ${image.naturalWidth} × ${image.naturalHeight} pixels instead of ${dimensions.width} × ${dimensions.height}.`);
      }
    }
  } catch (reason) {
    if (reason instanceof Error && /instead of/.test(reason.message)) throw reason;
    throw new Error('The browser could not decode the generated image. Please try again.');
  }
}

export const loadImage = (file: File) => new Promise<HTMLImageElement>((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
  image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This image could not be decoded.')); };
  image.src = url;
});

async function encodeFallback(file: File, options: ImageOptions, onProgress?: (value: number) => void) {
  onProgress?.(10);
  const image = await loadImage(file);
  if (image.naturalWidth * image.naturalHeight > 40_000_000) {
    throw new Error('This image is too large to process safely (over 40 megapixels).');
  }
  const dimensions = outputDimensions(image.naturalWidth, image.naturalHeight, options);
  const rotation = ((options.rotation % 360) + 360) % 360;
  const swapsDimensions = rotation === 90 || rotation === 270;
  const renderWidth = swapsDimensions ? dimensions.height : dimensions.width;
  const renderHeight = swapsDimensions ? dimensions.width : dimensions.height;
  const canvas = document.createElement('canvas');
  canvas.width = dimensions.width;
  canvas.height = dimensions.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is unavailable in this browser.');

  try {
    if (options.format === 'image/jpeg') {
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate(rotation * Math.PI / 180);
    if (options.crop) {
      const sourceWidth = Math.min(renderWidth, image.naturalWidth);
      const sourceHeight = Math.min(renderHeight, image.naturalHeight);
      const sourceX = (image.naturalWidth - sourceWidth) / 2;
      const sourceY = (image.naturalHeight - sourceHeight) / 2;
      context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, -renderWidth / 2, -renderHeight / 2, renderWidth, renderHeight);
    } else {
      context.drawImage(image, -renderWidth / 2, -renderHeight / 2, renderWidth, renderHeight);
    }
    onProgress?.(70);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
      (value) => value ? resolve(value) : reject(new Error('The browser could not create an output image.')),
      options.format,
      options.quality,
    ));
    await verifyOutput(blob, options, dimensions);
    onProgress?.(100);
    return blob;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function processImage(file: File, options: ImageOptions, onProgress?: (value: number) => void): Promise<Blob> {
  validateImage(file);
  onProgress?.(5);
  if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
    const worker = new Worker(new URL('./image.worker.ts', import.meta.url), { type: 'module' });
    try {
      return await new Promise<Blob>((resolve, reject) => {
        worker.onmessage = (event: MessageEvent<{ progress?: number; error?: string; blob?: Blob }>) => {
          if (event.data.progress !== undefined) onProgress?.(event.data.progress);
          if (event.data.error) reject(new Error(event.data.error));
          if (event.data.blob) resolve(event.data.blob);
        };
        worker.onerror = () => reject(new Error('Image processing failed. Please try again.'));
        worker.postMessage({ file, options });
      });
    } finally {
      worker.terminate();
    }
  }
  return encodeFallback(file, options, onProgress);
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(bytes < 1024 * 1024 ? 0 : 1)} ${bytes < 1024 * 1024 ? 'KB' : 'MB'}`;
}

export function outputName(name: string, mime: string) {
  const stem = (name.replace(/\.[^.]*$/, '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^\.+/, '').slice(0, 100)) || 'image';
  const extension = mime === 'image/jpeg' ? 'jpg' : mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'img';
  return `${stem}.${extension}`;
}
