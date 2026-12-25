export type ImageSeoInfo = {
  name: string;
  title: string;
  description: string;
  intro: string;
  steps: string[];
  faqs: { question: string; answer: string }[];
};

export const imageSeoContent: Record<string, ImageSeoInfo> = {
  compress: {
    name: 'Compress Image',
    title: 'Image Compressor: Compress Images Online Free',
    description: 'Compress JPG, PNG, WEBP, GIF and AVIF images online. Adjust WEBP quality and compare file sizes in your browser.',
    intro: 'Reduce image file sizes for websites, email and sharing. FilePilot converts supported JPG, PNG, WEBP, GIF and AVIF images to WEBP, lets you adjust output quality, and reports the actual result for each file. Compression results depend on image content and settings.',
    steps: ['Choose one or more JPG, PNG, WEBP, GIF or AVIF images.', 'Adjust the output quality to balance file size and image appearance.', 'Process the images in your browser.', 'Compare the original and output sizes, then download the WEBP files.'],
    faqs: [
      { question: 'Which image formats can I compress?', answer: 'The tool accepts JPG, PNG, WEBP, GIF and AVIF images and produces WEBP output.' },
      { question: 'Will every image become smaller?', answer: 'Not necessarily. Results depend on the source image and quality setting. FilePilot reports the actual output size and does not claim a reduction when the result is larger.' },
      { question: 'Are my images uploaded?', answer: 'No. Image processing takes place locally in your browser.' }
    ]
  },
  resize: {
    name: 'Resize Image',
    title: 'Free Image Resizer: Resize Images Online',
    description: 'Resize images online with custom pixel dimensions. Download PNG results processed privately in your browser.',
    intro: 'Change an image’s width and height to fit a website, document or project. Enter the dimensions in pixels and FilePilot creates a PNG output directly in your browser.',
    steps: ['Choose an image from your device.', 'Enter the output width and/or height in pixels.', 'Review the dimensions and process the image.', 'Download the resized PNG.'],
    faqs: [
      { question: 'Can I set custom image dimensions?', answer: 'Yes. Enter the width and height in pixels. Each dimension can be set independently.' },
      { question: 'Which output format does the resizer create?', answer: 'The current Resize Image tool saves the result as PNG.' },
      { question: 'Does resizing upload my photo?', answer: 'No. Your image is processed locally in your browser.' }
    ]
  },
  'jpg-to-png': {
    name: 'JPG to PNG',
    title: 'JPG to PNG Converter Online',
    description: 'Convert JPG to PNG online for free with this JPG to PNG converter. Create PNG images from JPEG files without installing software or uploading your images.',
    intro: 'Turn JPEG photos into PNG files when you need the PNG format for editing, documents or compatible applications. Select JPEG images and download the converted PNG results.',
    steps: ['Choose one or more JPG or JPEG images.', 'Start the conversion to PNG.', 'Wait for browser processing to finish.', 'Download your PNG images.'],
    faqs: [
      { question: 'Can I convert multiple JPG files to PNG?', answer: 'Yes. Select multiple supported JPEG images and process them together.' },
      { question: 'Does JPG to PNG improve image quality?', answer: 'PNG is a lossless output format, but converting a JPEG cannot restore detail already lost through JPEG compression.' },
      { question: 'Are my files uploaded to a server?', answer: 'No. Conversion runs locally in your browser.' }
    ]
  },
  'png-to-jpg': {
    name: 'PNG to JPG',
    title: 'PNG to JPG Converter Online',
    description: 'Convert PNG images to JPG online for free. Choose a JPEG quality setting, review the result and download JPG files in your browser.',
    intro: 'Convert PNG pictures to JPEG when a website, form or app requires a JPG file. FilePilot accepts PNG images, lets you choose the JPEG quality, and processes the conversion locally. Because JPG does not support transparency, transparent pixels are filled with white.',
    steps: ['Choose one or more PNG images from your device. The image tools support files up to 50 MB each.', 'Set the JPEG quality to balance file size and visible detail.', 'Convert the PNG images in your browser.', 'Check the output size and appearance, then download the JPG files.'],
    faqs: [
      { question: 'How do I convert a PNG to JPG?', answer: 'Open the PNG to JPG converter, choose your PNG image, set the quality if needed, start conversion and download the resulting JPEG file.' },
      { question: 'What happens to transparent PNG areas?', answer: 'JPG does not support transparency. FilePilot fills transparent areas with a white background, so keep the original PNG if you need transparency.' },
      { question: 'Will converting PNG to JPG make the file smaller?', answer: 'It can reduce file size, especially for photographs, but the result depends on the image and quality setting. Compare the actual output size before replacing the original.' },
      { question: 'Can I convert several PNG files at once?', answer: 'Yes. Select multiple PNG images and process them together in one session, subject to the browser and current file limits.' },
      { question: 'Does JPG keep the same image quality as PNG?', answer: 'JPG uses lossy compression and may discard detail. A higher quality setting can reduce visible artifacts, but it cannot make the JPEG identical to the original PNG.' },
      { question: 'Are images uploaded to FilePilot?', answer: 'No. Conversion happens locally in your browser; the normal tool workflow does not upload or store your source images.' }
    ]
  },
  'webp-to-jpg': {
    name: 'WEBP to JPG',
    title: 'WEBP to JPG Converter Online',
    description: 'Convert WEBP to JPG online for free with this WEBP to JPG converter. Create JPG images for websites, apps and devices; processing stays in your browser.',
    intro: 'Convert WEBP images into widely supported JPG files. Choose WEBP images from your device and download JPEG versions without installing a converter.',
    steps: ['Select one or more WEBP images.', 'Start the WEBP to JPG conversion.', 'Wait for processing to complete.', 'Download the JPG images.'],
    faqs: [
      { question: 'Why convert WEBP to JPG?', answer: 'JPG is widely supported by older applications, websites and devices that may not accept WEBP.' },
      { question: 'Can I convert multiple WEBP files?', answer: 'Yes. Select multiple WEBP images and convert them in one session.' },
      { question: 'Are my images uploaded?', answer: 'No. FilePilot converts them locally in your browser.' }
    ]
  },
  'jpg-to-webp': {
    name: 'JPG to WEBP',
    title: 'Convert JPG to WEBP online',
    description: 'Convert JPG and JPEG images to WEBP online. Adjust image quality and create modern web image files privately in your browser.',
    intro: 'Create WEBP versions of JPEG images for modern websites and faster page delivery. Choose JPEG files, adjust output quality, and download the converted WEBP images.',
    steps: ['Select JPG or JPEG images.', 'Choose an output quality setting.', 'Convert the images to WEBP.', 'Download the resulting WEBP files.'],
    faqs: [
      { question: 'Why convert JPG images to WEBP?', answer: 'WEBP can provide smaller files at comparable visual quality for many images, which can help reduce website page weight.' },
      { question: 'Can I control the WEBP quality?', answer: 'Yes. Adjust the quality control before processing.' },
      { question: 'Does conversion happen online on a server?', answer: 'No. FilePilot processes the images locally in your browser.' }
    ]
  },
  'png-to-webp': {
    name: 'PNG to WEBP',
    title: 'Convert PNG to WEBP online',
    description: 'Convert PNG images to WEBP online for free. Adjust output quality and create modern web images in your browser without uploading files.',
    intro: 'Convert PNG images to WEBP for use on modern websites. Choose your PNG files, set the output quality, and download WEBP versions processed locally on your device.',
    steps: ['Choose one or more PNG images.', 'Set the desired output quality.', 'Start conversion to WEBP.', 'Download the converted files.'],
    faqs: [
      { question: 'Can WEBP keep transparency?', answer: 'Yes. WEBP supports transparency, although output appearance and size depend on the image and conversion settings.' },
      { question: 'Can PNG to WEBP reduce file size?', answer: 'It often can, but results depend on the image and quality setting. Check the output size after conversion.' },
      { question: 'Are my PNG files uploaded?', answer: 'No. Conversion runs locally in your browser.' }
    ]
  },
  'webp-to-png': {
    name: 'WEBP to PNG',
    title: 'Convert WEBP to PNG online',
    description: 'Convert WEBP images to PNG online for free. Create PNG files for editing and compatibility while processing images privately in your browser.',
    intro: 'Turn WEBP images into PNG files for applications and workflows that require PNG. Select WEBP images and download the converted PNG results.',
    steps: ['Choose one or more WEBP images.', 'Start conversion to PNG.', 'Wait for browser processing to complete.', 'Download the PNG files.'],
    faqs: [
      { question: 'Does PNG support transparent WEBP images?', answer: 'Yes. PNG supports transparency, so transparent areas can be retained when present in the source.' },
      { question: 'Will the PNG file be larger?', answer: 'PNG files are often larger than WEBP files, but the actual size depends on image content.' },
      { question: 'Do I need to install software?', answer: 'No. Use the converter directly in your browser.' }
    ]
  },
  'avif-to-jpg': {
    name: 'AVIF to JPG',
    title: 'Convert AVIF to JPG online',
    description: 'Convert AVIF images to JPG online for free. Create widely compatible JPEG files in your browser without uploading your images to FilePilot.',
    intro: 'Convert AVIF images to JPG when a website, app or upload form does not accept the AVIF format. FilePilot processes the images locally in your browser and lets you adjust JPEG quality before downloading the results.',
    steps: ['Choose one or more AVIF images from your device.', 'Adjust the JPG quality to balance file size and appearance.', 'Convert the images in your browser.', 'Review and download the JPG files.'],
    faqs: [
      { question: 'Why convert AVIF to JPG?', answer: 'JPG is widely supported by older apps, websites and upload forms that may not accept AVIF.' },
      { question: 'Can I convert multiple AVIF images at once?', answer: 'Yes. Select multiple AVIF files and process them together, subject to the browser and current image limits.' },
      { question: 'Does JPG preserve AVIF transparency?', answer: 'No. JPG does not support transparency, so transparent areas are filled with a solid background.' },
      { question: 'Will the JPG file be smaller than AVIF?', answer: 'Not necessarily. AVIF is often efficient, and JPG output size depends on the image and quality setting. Compare the actual result.' }
    ]
  },
  rotate: {
    name: 'Rotate Image',
    title: 'Rotate images online',
    description: 'Rotate an image left or right in 90-degree steps and save it as PNG. Free online image rotator with local browser processing.',
    intro: 'Correct sideways or upside-down images by rotating them in 90-degree steps. Preview the chosen orientation and download the resulting PNG file.',
    steps: ['Choose an image from your device.', 'Rotate left or right by 90 degrees as needed.', 'Review the image orientation.', 'Process and download the PNG.'],
    faqs: [
      { question: 'Can I rotate an image by 90 degrees?', answer: 'Yes. Use the left and right rotation controls to rotate in 90-degree steps.' },
      { question: 'Which output format is created?', answer: 'The current Rotate Image tool saves the result as PNG.' },
      { question: 'Is the original image changed?', answer: 'No. FilePilot creates a new output file and leaves your original image unchanged.' }
    ]
  },
  crop: {
    name: 'Crop Image',
    title: 'Crop images online by pixel dimensions',
    description: 'Crop an image to custom width and height in pixels online. Free browser-based image cropper that processes files locally.',
    intro: 'Create a centered crop with the exact width and height you need. Enter the crop dimensions in pixels and FilePilot produces a PNG output on your device.',
    steps: ['Choose an image to crop.', 'Enter the required crop width and height in pixels.', 'Process the image to create the centered crop.', 'Download the cropped PNG.'],
    faqs: [
      { question: 'Can I choose the crop dimensions?', answer: 'Yes. Enter both the desired width and height in pixels.' },
      { question: 'Where does the crop come from?', answer: 'The current tool creates a centered crop using the dimensions you enter.' },
      { question: 'Are my images uploaded?', answer: 'No. Cropping is performed locally in your browser.' }
    ]
  },
  'image-converter': {
    name: 'Image Format Converter',
    title: 'Image Converter: JPG, PNG, WEBP & AVIF',
    description: 'Convert images online between JPG, PNG and WEBP, with JPG, PNG, WEBP, GIF and AVIF input. Choose an output format and process files privately in your browser.',
    intro: 'Convert common image formats for websites, documents and apps. FilePilot accepts JPG, PNG, WEBP, GIF and AVIF images and lets you choose JPG, PNG or WEBP as the output format.',
    steps: ['Select JPG, PNG, WEBP, GIF or AVIF images.', 'Choose JPG, PNG or WEBP as the output format.', 'Adjust quality when the selected format supports it.', 'Convert and download your images.'],
    faqs: [
      { question: 'Which input formats are supported?', answer: 'The converter accepts JPG, PNG, WEBP, GIF and AVIF images.' },
      { question: 'Which output formats can I choose?', answer: 'Choose JPG, PNG or WEBP.' },
      { question: 'Can I convert multiple images?', answer: 'Yes. Select multiple supported images and process them together.' }
    ]
  },
  'batch-converter': {
    name: 'Batch Image Converter',
    title: 'Batch Image Converter Online',
    description: 'Convert multiple images at once with a free batch image converter. Process up to 30 JPG, PNG, WEBP, GIF or AVIF files into JPG, PNG or WEBP in your browser.',
    intro: 'Convert a group of images in one session instead of processing files one by one. FilePilot supports up to 30 JPG, PNG, WEBP, GIF or AVIF images per batch and lets you choose the output format.',
    steps: ['Select up to 30 supported image files.', 'Choose JPG, PNG or WEBP as the output format.', 'Set quality if available for the chosen format.', 'Convert the batch and download each output file.'],
    faqs: [
      { question: 'How many images can I convert at once?', answer: 'The batch converter supports up to 30 images in one session.' },
      { question: 'Which formats can I batch convert?', answer: 'You can select JPG, PNG, WEBP, GIF and AVIF images and export them as JPG, PNG or WEBP.' },
      { question: 'Are batch files uploaded to a server?', answer: 'No. Batch conversion runs locally in your browser.' }
    ]
  }
};
