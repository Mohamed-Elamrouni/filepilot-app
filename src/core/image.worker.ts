import { outputDimensions, verifyOutput } from './image';
import type { ImageOptions } from './image';

self.onmessage = async (event: MessageEvent<{ file: File; options: ImageOptions }>) => {
  let bitmap: ImageBitmap | undefined;
  let canvas: OffscreenCanvas | undefined;
  try {
    const { file, options } = event.data;
    bitmap = await createImageBitmap(file);
    if (bitmap.width * bitmap.height > 40_000_000) {
      throw new Error('This image is too large to process safely (over 40 megapixels).');
    }

    const dimensions = outputDimensions(bitmap.width, bitmap.height, options);
    const rotation = ((options.rotation % 360) + 360) % 360;
    const swapsDimensions = rotation === 90 || rotation === 270;
    const renderWidth = swapsDimensions ? dimensions.height : dimensions.width;
    const renderHeight = swapsDimensions ? dimensions.width : dimensions.height;
    canvas = new OffscreenCanvas(
      dimensions.width,
      dimensions.height,
    );
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable in this browser.');

    if (options.format === 'image/jpeg') {
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate(rotation * Math.PI / 180);
    if (options.crop) {
      const sourceWidth = Math.min(renderWidth, bitmap.width);
      const sourceHeight = Math.min(renderHeight, bitmap.height);
      context.drawImage(
        bitmap,
        (bitmap.width - sourceWidth) / 2,
        (bitmap.height - sourceHeight) / 2,
        sourceWidth,
        sourceHeight,
        -renderWidth / 2,
        -renderHeight / 2,
        renderWidth,
        renderHeight,
      );
    } else {
      context.drawImage(bitmap, -renderWidth / 2, -renderHeight / 2, renderWidth, renderHeight);
    }

    self.postMessage({ progress: 70 });
    const blob = await canvas.convertToBlob({ type: options.format, quality: options.quality });
    await verifyOutput(blob, options, dimensions);
    self.postMessage({ progress: 100, blob });
  } catch (reason) {
    self.postMessage({ error: reason instanceof Error ? reason.message : 'Image processing failed.' });
  } finally {
    bitmap?.close();
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
};
