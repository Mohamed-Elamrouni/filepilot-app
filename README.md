# FilePilot

FilePilot is a browser-first file utility app for image and PDF tasks. Files are processed locally; the app makes no upload requests and does not retain user files.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Development

```sh
npm install
npm run dev
```

## Production build

```sh
npm run build
npm run preview
```

The generated static site in `dist/` can be deployed to Cloudflare Pages or another static host. No server, credentials, or environment variables are required. Update the canonical URL, Open Graph URLs, sitemap, and robots sitemap reference in `index.html` and `public/` if deploying to a different domain.

## Current functionality and limits

- Up to 30 selected images, 50 MB each. Supported inputs are JPG, PNG, WEBP, GIF and AVIF, subject to browser decoder support. Conversion outputs are JPG, PNG, or WEBP. GIF/AVIF inputs are rendered as a still image.
- Resizing preserves the source aspect ratio when only one dimension is set. Setting both dimensions scales to the exact requested width and height. Crop takes a centered crop at the requested dimensions; it does not offer a draggable selection yet. Rotation is available in 90 degree increments.
- Supported images are limited to 40 megapixels and output dimensions to 12,000 pixels per side. Browser worker and OffscreenCanvas support keeps rendering off the main thread; older browsers use the canvas fallback.
- Image processing uses the browser canvas. Extremely large decoded dimensions can exceed device memory; failed operations produce an error and can be retried. Files are never sent to a server.
- PDF tools include merging PDFs, converting images to PDF, combining mixed image/PDF files, splitting page ranges into separate PDFs, rotating pages, and extracting selected pages. PDF inputs are limited to 50 MB each, 100 MB per selection, and 20 files for multi-file operations. Page ranges use one-based page numbers. JPG, PNG, and WEBP images are supported; WEBP decoding depends on browser support. PDF.js validates PDF inputs and reports page counts; pdf-lib performs transformations in a web worker and generated outputs are reopened and checked before download.
- Compress PDF uses qpdf compiled to WebAssembly for lossless structural optimization. It reports exact input/output byte sizes and may produce a larger file when no reduction is possible; it does not recompress image quality.
- Resize PDF supports A4, A3, A5, Letter, and Legal in portrait or landscape. It embeds each original page in the destination document, scales it proportionally, and centers it without cropping or stretching. Resulting pages are visual forms rather than editable text layers.
- PDF to Text extracts selectable text page by page and preserves page boundaries in its preview and TXT download. It does not include OCR, so scanned image pages need an OCR tool.
- Text to PDF wraps and paginates text locally. It embeds Amiri (Arabic/Latin, SIL Open Font License 1.1) and applies Arabic shaping and bidirectional ordering. Characters outside the bundled font are rejected with a clear message. Output is intended for readable text documents, not complex typesetting.
- PDF inputs for single-file tools are limited to 50 MB to reduce browser memory pressure. Large PDFs and long text can still exceed available device memory. PDF-to-Word and Word-to-PDF are not included.
- The current tools do not require user accounts or payments. Google Analytics 4 is used for aggregate website usage measurement. The site has been submitted to Google AdSense for review; ads are not considered active until Google approves the site and advertising is enabled. The public Privacy Policy describes the third-party data practices that may apply when ads are displayed.

## Architecture

- `src/core/image.ts` — shared image validation, conversion, and filename utilities.
- `src/core/pdf/operations.ts` — shared PDF operations and output validation using pdf-lib.
- `src/core/pdf/pdfjs.ts` — lazy-loaded PDF.js input inspection.
- `src/ui/PdfWorkspace.tsx` — reusable PDF upload, ordering, settings, progress, and download workflow.
- `src/ui/App.tsx` — tool catalog and reusable processing workflow.
- `src/ui/styles.css` — responsive dark design system.

The tool catalog can grow by adding a module for format-specific processing logic, registering the tool, and reusing upload/result workflows. PDF tools are loaded on demand so their libraries do not block the initial image-tool page load.

## Privacy and security

- Source files are processed locally in the browser and are not uploaded to FilePilot servers for the normal tool workflow. Hosting and network providers may still process technical request data needed to deliver and secure the website.
- Google Analytics 4 is configured in the website shell. See the public Privacy Policy for a summary of analytics and any future advertising technologies.

The advanced PDF workflows use `src/core/pdf/advanced.operations.ts` and `src/core/pdf/advanced.worker.ts` for compression, resizing, and text-to-PDF work. `src/core/pdf/text-layout.ts` applies Arabic shaping and bidirectional ordering. The Amiri font and its SIL Open Font License are in `public/fonts/`.

Files are validated by MIME type, size, and non-zero content before decoding. Output names strip path separators and unsafe characters. Object URLs are revoked when the user clears or leaves a result set. No content is uploaded or stored. Hosting should enable HTTPS and standard security headers.

## SEO

The current release provides a semantic homepage, title/description, canonical and Open Graph tags, plus `robots.txt` and `sitemap.xml`. Tool-specific routes and structured data should be introduced alongside the corresponding released tools rather than indexing unavailable operations.
