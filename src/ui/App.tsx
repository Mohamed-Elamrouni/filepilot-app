import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { ChangeEvent, DragEvent } from 'react';
import { formatBytes, outputName, processImage, validateImage } from '../core/image';
import type { ImageOptions } from '../core/image';
import { pdfTools } from '../core/pdf/types';
import type { PdfTool } from '../core/pdf/types';

const PdfWorkspace = lazy(() => import('./PdfWorkspace'));
const PdfAdvancedWorkspace = lazy(() => import('./PdfAdvancedWorkspace'));

function pdfToolFromPath(pathname: string) {
  const match = /^\/pdf\/([^/]+)\/?$/.exec(pathname);
  if (!match) return null;
  return pdfTools.find((tool) => tool.id === match[1]) ?? null;
}

type ImageFormat = ImageOptions['format'];
type Tool = {
  name: string;
  desc: string;
  icon: string;
  tag: string;
  format: ImageFormat;
  acceptedTypes?: string[];
  chooseOutputFormat?: boolean;
  resize?: boolean;
  rotate?: boolean;
  crop?: boolean;
  compress?: boolean;
};

const imageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
const outputFormats: { value: ImageFormat; label: string }[] = [
  { value: 'image/jpeg', label: 'JPG' },
  { value: 'image/png', label: 'PNG' },
  { value: 'image/webp', label: 'WEBP' },
];
const tools: Tool[] = [
  { name: 'Compress image', desc: 'Compress JPG, PNG, WEBP, GIF, or AVIF images to WEBP.', icon: '◉', tag: 'Popular', format: 'image/webp', compress: true },
  { name: 'Resize image', desc: 'Resize an image and save it as PNG.', icon: '↗', tag: 'Image', format: 'image/png', resize: true },
  { name: 'JPG to PNG', desc: 'Convert JPG images to PNG.', icon: '▧', tag: 'Convert', format: 'image/png', acceptedTypes: ['image/jpeg'] },
  { name: 'PNG to JPG', desc: 'Convert PNG images to JPG with a white background.', icon: '▣', tag: 'Convert', format: 'image/jpeg', acceptedTypes: ['image/png'] },
  { name: 'WEBP to JPG', desc: 'Convert WEBP images to JPG.', icon: '◉', tag: 'Convert', format: 'image/jpeg', acceptedTypes: ['image/webp'] },
  { name: 'JPG to WEBP', desc: 'Convert JPG images to WEBP.', icon: '◈', tag: 'Convert', format: 'image/webp', acceptedTypes: ['image/jpeg'] },
  { name: 'PNG to WEBP', desc: 'Convert PNG images to WEBP.', icon: '◈', tag: 'Convert', format: 'image/webp', acceptedTypes: ['image/png'] },
  { name: 'WEBP to PNG', desc: 'Convert WEBP images to PNG.', icon: '▧', tag: 'Convert', format: 'image/png', acceptedTypes: ['image/webp'] },
  { name: 'Rotate image', desc: 'Rotate an image in 90° steps and save it as PNG.', icon: '⟳', tag: 'Image', format: 'image/png', rotate: true },
  { name: 'Crop image', desc: 'Center-crop an image to the dimensions you set and save it as PNG.', icon: '⌗', tag: 'Image', format: 'image/png', crop: true, resize: true },
  { name: 'Image format converter', desc: 'Convert JPG, PNG, WEBP, GIF, or AVIF to your chosen format.', icon: '⇄', tag: 'Convert', format: 'image/webp', chooseOutputFormat: true },
  { name: 'Batch image converter', desc: 'Convert up to 30 JPG, PNG, WEBP, GIF, or AVIF images to your chosen format.', icon: '▦', tag: 'Batch', format: 'image/webp', chooseOutputFormat: true },
];

type Result = { name: string; blob: Blob; inputFile: File; url: string };
type ProcessingFailure = { name: string; message: string };

function dimensionFieldError(tool: Tool, width: string, height: string, field: 'width' | 'height') {
  if (!tool.resize) return '';
  const value = field === 'width' ? width : height;
  if (!value.trim()) return tool.crop ? `Enter a crop ${field}.` : '';
  const number = Number(value);
  const label = field === 'width' ? 'Width' : 'Height';
  if (!Number.isInteger(number)) return `${label} must be a whole number of pixels.`;
  if (number < 1 || number > 12_000) return `${label} must be between 1 and 12,000 pixels.`;
  if (width.trim() && height.trim() && Number(width) * Number(height) > 40_000_000) {
    return 'The output would exceed 40 megapixels. Choose smaller dimensions.';
  }
  return '';
}

function dimensionsError(tool: Tool, width: string, height: string) {
  if (tool.crop && !width.trim() && !height.trim()) return 'Enter both crop width and height to choose the area to keep.';
  return dimensionFieldError(tool, width, height, 'width') || dimensionFieldError(tool, width, height, 'height');
}


type PdfSeoInfo = {
  title: string; description: string; intro: string;
  steps: string[]; faqs: { question: string; answer: string }[];
};
const pdfSeoContent: Record<string, PdfSeoInfo> = {
  merge: {
    title: 'Merge PDF files online for free',
    description: 'Combine multiple PDF files into one document in the order you choose. Free, private PDF merger that processes files in your browser.',
    intro: 'Use FilePilot to merge PDF files online without installing software. Select multiple PDF documents, arrange them in the order you need, and download one combined PDF. Processing happens locally in your browser.',
    steps: ['Choose the PDF files you want to combine.', 'Arrange the files in the order they should appear.', 'Select the merge option and wait for processing to finish.', 'Download your combined PDF.'],
    faqs: [
      { question: 'Can I merge multiple PDF files into one?', answer: 'Yes. Select multiple PDF documents, arrange their order, and create one combined PDF.' },
      { question: 'Are my PDF files uploaded?', answer: 'No. FilePilot processes selected files locally in your browser; files are not sent to a FilePilot server.' },
      { question: 'Can I change the order before merging?', answer: 'Yes. Arrange the selected documents before starting the merge so the final PDF follows your preferred order.' }
    ]
  },
  images: {
    title: 'Convert images to PDF online',
    description: 'Turn JPG, PNG and WEBP images into a PDF online. Arrange images, choose page fitting, and download a PDF privately in your browser.',
    intro: 'Create a PDF from pictures with FilePilot. Add JPG, PNG, or WEBP images, arrange them in the order you want, and export them as a single PDF document without uploading your images.',
    steps: ['Select JPG, PNG, or WEBP images from your device.', 'Arrange the images in the correct order.', 'Choose whether images fit an A4 page or keep their own proportions.', 'Create and download your PDF.'],
    faqs: [
      { question: 'Which image formats can I convert to PDF?', answer: 'The Images to PDF tool accepts JPG, PNG, and WEBP images.' },
      { question: 'Can I turn several pictures into one PDF?', answer: 'Yes. Add multiple images, arrange them, and combine them into one PDF document.' },
      { question: 'Do the images leave my device?', answer: 'No. Conversion is performed in your browser and the selected files are not uploaded to FilePilot.' }
    ]
  },
  combine: {
    title: 'Combine images and PDF files online',
    description: 'Combine PDF documents and JPG, PNG or WEBP images into one PDF. Arrange mixed files and create a single document in your browser.',
    intro: 'Need to put pictures and PDF documents together? FilePilot lets you select supported images and PDF files, arrange them in the desired order, and export one combined PDF.',
    steps: ['Select the PDF documents and supported images you need.', 'Arrange all items in the order you want them to appear.', 'Choose the image page-fitting option.', 'Create and download the combined PDF.'],
    faqs: [
      { question: 'Can I combine pictures and PDF documents together?', answer: 'Yes. This tool accepts PDF files and JPG, PNG, or WEBP images in the same selection.' },
      { question: 'Can I choose the order of the files?', answer: 'Yes. Arrange the selected items before creating the final PDF.' },
      { question: 'Are files uploaded to a server?', answer: 'No. File processing takes place locally in your browser.' }
    ]
  },
  split: {
    title: 'Split PDF pages online for free',
    description: 'Split a PDF into separate files using page numbers and ranges. Free online PDF splitter with local browser processing.',
    intro: 'Extract page groups from a PDF by entering page numbers or ranges. FilePilot creates separate PDF files for the groups you specify, making it easier to organize long documents.',
    steps: ['Choose the PDF you want to split.', 'Enter page numbers or ranges, such as 1, 3-5.', 'Review the page groups and start processing.', 'Download the resulting PDF files.'],
    faqs: [
      { question: 'Can I split a PDF by page ranges?', answer: 'Yes. Enter individual page numbers or ranges to define the groups you want to create.' },
      { question: 'Can one PDF produce multiple files?', answer: 'Yes. Each selected page group is saved as a separate PDF output.' },
      { question: 'Is there a file size limit?', answer: 'The current tool accepts one PDF up to 50 MB.' }
    ]
  },
  rotate: {
    title: 'Rotate PDF pages online',
    description: 'Rotate PDF pages by 90, 180 or 270 degrees. Adjust all pages or selected pages and download the updated PDF in your browser.',
    intro: 'Correct pages that appear sideways or upside down. FilePilot can rotate all pages in a PDF or only the page numbers you specify, then create a new downloadable document.',
    steps: ['Select a PDF document.', 'Choose 90, 180, or 270 degrees of rotation.', 'Optionally enter page numbers or ranges to rotate only selected pages.', 'Process and download the updated PDF.'],
    faqs: [
      { question: 'Can I rotate only selected PDF pages?', answer: 'Yes. Enter page numbers or ranges to target selected pages, or leave the selection empty to rotate every page.' },
      { question: 'Which rotation angles are available?', answer: 'You can rotate pages by 90, 180, or 270 degrees.' },
      { question: 'Will the original PDF be changed?', answer: 'No. FilePilot creates a new output file; your original file remains on your device.' }
    ]
  },
  extract: {
    title: 'Extract pages from a PDF online',
    description: 'Select specific PDF pages or page ranges and save them as a new PDF. Free PDF page extractor with private browser processing.',
    intro: 'Save only the pages you need from a larger PDF. Enter the page numbers or ranges to extract, and FilePilot creates a new PDF containing those selected pages.',
    steps: ['Choose the source PDF.', 'Enter the page numbers or ranges you want to keep.', 'Start extraction and wait for the result.', 'Download the new PDF containing your selected pages.'],
    faqs: [
      { question: 'Can I extract non-consecutive pages?', answer: 'Yes. Enter individual page numbers and ranges, such as 1, 4, 7-9.' },
      { question: 'Does extracting pages modify my original file?', answer: 'No. The tool creates a separate PDF output and leaves your source file unchanged.' },
      { question: 'Are my documents uploaded?', answer: 'No. The extraction runs locally in your browser.' }
    ]
  },
  compress: {
    title: 'Compress PDF online and reduce file size',
    description: 'Try to reduce PDF file size online and compare the original and output sizes. Free browser-based PDF compression with private processing.',
    intro: 'Make a PDF easier to share or store by trying FilePilot PDF compression. Choose a compression level, process the document, and compare the actual output size with the original. Compression results depend on the contents of each PDF, so a smaller file is not guaranteed.',
    steps: ['Choose a PDF file up to the supported size limit.', 'Select a compression level.', 'Start compression and wait for the result.', 'Compare the original and output sizes, then download the result if it meets your needs.'],
    faqs: [
      { question: 'Will compressing every PDF make it smaller?', answer: 'Not always. Some PDFs are already optimized or contain content that cannot be reduced much. FilePilot shows the actual size comparison.' },
      { question: 'Can I compare the original and compressed sizes?', answer: 'Yes. The result displays the original and output sizes so you can see whether the file became smaller.' },
      { question: 'Are my PDFs uploaded?', answer: 'No. Compression is performed locally in your browser.' }
    ]
  },
  resize: {
    title: 'Resize PDF pages online',
    description: 'Change PDF page dimensions to A4, A3, A5, Letter or Legal. Choose portrait or landscape and create a resized PDF in your browser.',
    intro: 'Adjust PDF page dimensions to a standard paper size for printing or sharing. FilePilot supports A4, A3, A5, Letter, and Legal sizes in portrait or landscape orientation.',
    steps: ['Select a PDF document.', 'Choose the target paper size.', 'Select portrait or landscape orientation.', 'Process and download the resized PDF.'],
    faqs: [
      { question: 'Which PDF page sizes are supported?', answer: 'The tool supports A4, A3, A5, Letter, and Legal page sizes.' },
      { question: 'Can I choose landscape orientation?', answer: 'Yes. Choose either portrait or landscape for the target page size.' },
      { question: 'Will the resized PDF keep editable text?', answer: 'The current resize process rasterizes page appearance, so text in the resulting pages may not remain selectable or editable.' }
    ]
  },
  'to-text': {
    title: 'Convert PDF to text online',
    description: 'Extract selectable text from a PDF and copy or download it as a text file. Browser-based PDF to text converter.',
    intro: 'Turn text-based PDF documents into reusable text. FilePilot reads selectable text from PDF pages and lets you copy or download the extracted result. Scanned image-only pages require OCR, which this tool does not currently provide.',
    steps: ['Select a text-based PDF document.', 'Start text extraction.', 'Review the extracted text page by page.', 'Copy the text or download it as a TXT file.'],
    faqs: [
      { question: 'Can this tool read scanned PDFs?', answer: 'No. The current PDF to Text tool extracts selectable text and does not include optical character recognition (OCR) for scanned image-only pages.' },
      { question: 'Can I download the extracted text?', answer: 'Yes. You can copy the extracted text or download it as a plain text file.' },
      { question: 'Are my PDF files sent to a server?', answer: 'No. Text extraction takes place locally in your browser.' }
    ]
  },
  'to-pdf': {
    title: 'Convert text to PDF online',
    description: 'Create a PDF from typed or pasted text. Choose A4 or Letter page size and font size, then download your document.',
    intro: 'Create a simple PDF document from text you type or paste. FilePilot automatically flows longer text across pages and supports English and Arabic text with its bundled font.',
    steps: ['Type or paste your text into the editor.', 'Choose A4 or Letter page size.', 'Set the font size for your document.', 'Create and download your PDF.'],
    faqs: [
      { question: 'Can I create a PDF from copied text?', answer: 'Yes. Paste text into the editor, choose page settings, and generate a PDF.' },
      { question: 'Does Text to PDF support Arabic?', answer: 'Yes. The bundled font supports Arabic and English text. Some less common characters outside the font may not be supported.' },
      { question: 'Can long text continue onto new pages?', answer: 'Yes. Long text automatically flows onto additional pages.' }
    ]
  }
};

function PdfSeoContent({ tool }: { tool: PdfTool }) {
  const info = pdfSeoContent[tool.id];
  if (!info) return null;
  return (
    <section className="seoContent" aria-labelledby="seo-tool-heading">
      <h2 id="seo-tool-heading">{info.title}</h2>
      <p>{info.intro}</p>
      <h3>How to use {tool.name}</h3>
      <ol>{info.steps.map((step) => <li key={step}>{step}</li>)}</ol>
      <h3>Frequently asked questions</h3>
      <div className="seoFaqs">{info.faqs.map((faq) => <details key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</div>
      <p className="seoPrivacy">Privacy: your selected files are processed in your browser. FilePilot does not upload or store your source documents.</p>
      <a href="/">Explore all free FilePilot tools</a>
    </section>
  );
}

function updateMeta(selector: string, attribute: string, value: string) {
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement('meta');
    const [key, keyValue] = selector.match(/\[(name|property)="([^"]+)"\]/)?.slice(1) ?? [];
    if (key && keyValue) element.setAttribute(key, keyValue);
    document.head.appendChild(element);
  }
  element.setAttribute(attribute, value);
}

export default function App() {
  const [selected, setSelected] = useState<Tool | null>(null);
  const [selectedPdf, setSelectedPdf] = useState<PdfTool | null>(() => pdfToolFromPath(window.location.pathname));
  const [files, setFiles] = useState<File[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [processingFailures, setProcessingFailures] = useState<ProcessingFailure[]>([]);
  const [quality, setQuality] = useState(82);
  const [format, setFormat] = useState<ImageFormat>('image/webp');
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [rotation, setRotation] = useState(0);
  const [progress, setProgress] = useState(0);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [drag, setDrag] = useState(false);
  const [dimensionsChecked, setDimensionsChecked] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const info = selectedPdf ? pdfSeoContent[selectedPdf.id] : null;
    const pageTitle = info ? info.title + ' | FilePilot' : 'FilePilot — Free Online PDF & Image Tools';
    const pageDescription = info?.description ?? 'Free online PDF and image tools. Merge, split, compress and convert PDF files, or compress and resize images. Private processing in your browser.';
    document.title = pageTitle;
    updateMeta('meta[name="description"]', 'content', pageDescription);
    updateMeta('meta[property="og:title"]', 'content', pageTitle);
    updateMeta('meta[property="og:description"]', 'content', pageDescription);
    updateMeta('meta[name="twitter:card"]', 'content', 'summary');
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = 'https://filepilot-app.filepilot.workers.dev' + (selectedPdf ? '/pdf/' + selectedPdf.id : '/');
    document.getElementById('filepilot-seo-schema')?.remove();
    const schema = document.createElement('script');
    schema.id = 'filepilot-seo-schema';
    schema.type = 'application/ld+json';
    schema.textContent = JSON.stringify(info ? {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'FilePilot ' + selectedPdf!.name,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Any',
      description: info.description,
      url: canonical.href,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
    } : {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'FilePilot',
      url: 'https://filepilot-app.filepilot.workers.dev/',
      description: pageDescription
    });
    document.head.appendChild(schema);
    return () => { schema.remove(); };
  }, [selectedPdf]);

  useEffect(() => {
    const syncPdfRoute = () => setSelectedPdf(pdfToolFromPath(window.location.pathname));
    window.addEventListener('popstate', syncPdfRoute);
    return () => window.removeEventListener('popstate', syncPdfRoute);
  }, []);

  const filtered = useMemo(
    () => tools.filter((tool) => `${tool.name} ${tool.desc}`.toLowerCase().includes(query.toLowerCase())),
    [query],
  );
  const filteredPdf = useMemo(
    () => pdfTools.filter((tool) => `${tool.name} ${tool.desc}`.toLowerCase().includes(query.toLowerCase())),
    [query],
  );

  function choose(tool: Tool) {
    results.forEach((result) => URL.revokeObjectURL(result.url));
    setSelected(tool);
    setSelectedPdf(null);
    setFiles([]);
    setResults([]);
    setProcessingFailures([]);
    setFormat(tool.format);
    setWidth('');
    setHeight('');
    setRotation(0);
    setError('');
    setDimensionsChecked(false);
    setProgress(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function choosePdf(tool: PdfTool) {
    results.forEach((result) => URL.revokeObjectURL(result.url));
    setSelected(null);
    setSelectedPdf(tool);
    setFiles([]);
    setResults([]);
    setProcessingFailures([]);
    setError('');
    window.history.pushState({}, '', `/pdf/${tool.id}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function backToPdfTools() {
    window.history.pushState({}, '', '/');
    flushSync(() => setSelectedPdf(null));
    document.getElementById('tools')?.scrollIntoView({ behavior: 'instant', block: 'start' });
  }

  function goHome() {
    if (window.location.pathname !== '/') window.history.pushState({}, '', '/');
    setSelected(null);
    setSelectedPdf(null);
    remove();
  }

  function add(incoming: FileList | File[]) {
    if (!selected) return;
    setError('');
    const accepted: File[] = [];
    const rejected: string[] = [];
    const allowedTypes = selected.acceptedTypes ?? imageTypes;
    for (const file of Array.from(incoming)) {
      try {
        validateImage(file, undefined, allowedTypes);
        accepted.push(file);
      } catch (reason) {
        rejected.push(reason instanceof Error ? `${file.name}: ${reason.message}` : `${file.name}: This file is not supported.`);
      }
    }
    if (accepted.length) setFiles((current) => [...current, ...accepted].slice(0, 30));
    if (rejected.length) setError(rejected.join(' '));
  }

  async function run() {
    if (!selected || !files.length || working) return;
    const dimensionsIssue = dimensionsError(selected, width, height);
    if (dimensionsIssue) {
      setDimensionsChecked(true);
      return;
    }
    setDimensionsChecked(true);
    setWorking(true);
    setError('');
    setProcessingFailures([]);
    setProgress(0);
    const made: Result[] = [];
    const failed: ProcessingFailure[] = [];
    const outputFormat = selected.chooseOutputFormat ? format : selected.format;
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      try {
        const blob = await processImage(
          file,
          {
            format: outputFormat,
            quality: quality / 100,
            width: selected.resize && width.trim() ? Number(width) : undefined,
            height: selected.resize && height.trim() ? Number(height) : undefined,
            rotation: selected.rotate ? rotation : 0,
            crop: selected.crop,
          },
          (value) => setProgress(Math.round((index * 100 + value) / files.length)),
        );
        made.push({ name: outputName(file.name, blob.type), blob, inputFile: file, url: URL.createObjectURL(blob) });
      } catch (reason) {
        failed.push({ name: file.name, message: reason instanceof Error ? reason.message : 'Processing failed. Please try again.' });
      }
      setProgress(Math.round(((index + 1) * 100) / files.length));
    }
    setResults(made);
    setProcessingFailures(failed);
    setWorking(false);
  }

  function download(result: Result) {
    const anchor = document.createElement('a');
    anchor.href = result.url;
    anchor.download = result.name;
    anchor.click();
  }

  function downloadOriginal(result: Result) {
    const url = URL.createObjectURL(result.inputFile);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = result.inputFile.name;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }

  function remove() {
    results.forEach((result) => URL.revokeObjectURL(result.url));
    setResults([]);
    setProcessingFailures([]);
    setFiles([]);
    setError('');
    setDimensionsChecked(false);
  }

  function goBackToTools() {
    flushSync(() => {
      setSelected(null);
      remove();
    });
    document.getElementById('tools')?.scrollIntoView({ behavior: 'instant', block: 'start' });
  }

  const active = selected;
  const outputFormat = active?.chooseOutputFormat ? format : active?.format;
  const qualityAvailable = outputFormat === 'image/jpeg' || outputFormat === 'image/webp';
  const acceptedTypes = active?.acceptedTypes ?? imageTypes;
  const currentDimensionsError = active ? dimensionsError(active, width, height) : '';
  const widthError = active ? dimensionFieldError(active, width, height, 'width') : '';
  const heightError = active ? dimensionFieldError(active, width, height, 'height') : '';
  const dimensionsValid = active?.resize && dimensionsChecked && !currentDimensionsError
    && (active.crop || width.trim() !== '' || height.trim() !== '');

  return (
    <div className="app">
      <header className="nav">
        <button className="brand" onClick={goHome} aria-label="FilePilot home">
          <span className="brandMark">F</span>filepilot<span className="brandDot">.</span>
        </button>
        <nav aria-label="Main navigation"><a href="#tools">Tools</a><a href="#how">How it works</a></nav>
        <span className="local"><i aria-hidden="true" /> Files stay on your device</span>
      </header>
      <main>
        {selectedPdf ? (
          <>
            <Suspense fallback={<section className="workspace"><p role="status">Loading PDF tools…</p></section>}>
              {['compress', 'resize', 'to-text', 'to-pdf'].includes(selectedPdf.id)
                ? <PdfAdvancedWorkspace key={selectedPdf.id} tool={selectedPdf} onBack={backToPdfTools} />
                : <PdfWorkspace key={selectedPdf.id} tool={selectedPdf} onBack={backToPdfTools} />}
            </Suspense>
            <PdfSeoContent tool={selectedPdf} />
          </>
        ) : active ? (
          <section className="workspace">
            <button className="back" onClick={goBackToTools}>← Go back to tools</button>
            <div className="toolHead">
              <div className="toolIcon" aria-hidden="true">{active.icon}</div>
              <div><span className="eyebrow">{active.tag} TOOL · FREE</span><h1>{active.name}</h1><p>{active.desc}</p></div>
            </div>
            <div className="workGrid">
              <section className="panel" aria-labelledby="files-heading">
                <div className="panelTop"><h2 id="files-heading">{results.length ? 'Your files' : 'Add your files'}</h2><span>Up to 50 MB each</span></div>
                {!results.length && (
                  <>
                    <input
                      ref={input}
                      className="visuallyHidden"
                      type="file"
                      accept={acceptedTypes.join(',')}
                      multiple
                      tabIndex={-1}
                      aria-hidden="true"
                      onChange={(event: ChangeEvent<HTMLInputElement>) => { if (event.target.files) add(event.target.files); event.target.value = ''; }}
                    />
                    <button
                      type="button"
                      className={`drop ${drag ? 'drag' : ''}`}
                      aria-label={`Choose ${active.acceptedTypes ? active.acceptedTypes.map((type) => type.replace('image/', '').toUpperCase()).join(', ') : 'JPG, PNG, WEBP, GIF, or AVIF'} images`}
                      onClick={() => input.current?.click()}
                      onDragOver={(event: DragEvent<HTMLButtonElement>) => { event.preventDefault(); setDrag(true); }}
                      onDragLeave={() => setDrag(false)}
                      onDrop={(event: DragEvent<HTMLButtonElement>) => { event.preventDefault(); setDrag(false); add(event.dataTransfer.files); }}
                    >
                      <span className="uploadIcon" aria-hidden="true">↑</span>
                      <b>Drop images here</b>
                      <span>or <em>browse files</em> from your device</span>
                      <small>{acceptedTypes.map((type) => type.replace('image/', '').toUpperCase()).join(' · ')}</small>
                    </button>
                  </>
                )}
                {files.length > 0 && !results.length && (
                  <div className="fileList" aria-label="Selected files">
                    {files.map((file, index) => (
                      <div className="fileRow" key={`${file.name}${index}`}>
                        <span className="fileIcon" aria-hidden="true">▧</span>
                        <span className="fileName">{file.name}<small>{formatBytes(file.size)}</small></span>
                        <button className="remove" aria-label={`Remove ${file.name}`} onClick={() => setFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))}>×</button>
                      </div>
                    ))}
                  </div>
                )}
                {error && <div className="error" role="alert">{error}</div>}
                {working && (
                  <div className="progress">
                    <div><span>Processing images locally…</span><b>{progress}%</b></div>
                    <div className="track" role="progressbar" aria-label="Image processing progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-valuetext={`${progress}% complete`}><i style={{ width: `${progress}%` }} /></div>
                  </div>
                )}
                <span className="visuallyHidden" role="status" aria-live="polite">
                  {working
                    ? `Processing images: ${Math.floor(progress / 10) * 10}% complete.`
                    : results.length
                      ? selected?.compress
                        ? `${results.length} verified WEBP output${results.length === 1 ? '' : 's'} generated. ${results.filter((result) => result.blob.size >= result.inputFile.size).length} did not reduce file size. ${processingFailures.length} failed.`
                        : `Processing complete. ${results.length} verified file${results.length === 1 ? '' : 's'} ready for download. ${processingFailures.length} failed.`
                      : processingFailures.length
                        ? `Processing finished. ${processingFailures.length} file${processingFailures.length === 1 ? '' : 's'} failed.`
                        : ''}
                </span>
                {results.length > 0 && (
                  <div className="fileList" aria-label="Processed files">
                    {results.map((result) => (
                      <div className="fileRow" key={result.url}>
                        <span className={`fileIcon ${active.compress && result.blob.size >= result.inputFile.size ? 'warningIcon' : ''}`} aria-hidden="true">{active.compress && result.blob.size >= result.inputFile.size ? '!' : '✓'}</span>
                        <span className="fileName">{result.name}
                          {active.compress ? (
                            <small className={`sizeComparison ${result.blob.size < result.inputFile.size ? 'sizeReduced' : 'sizeNotReduced'}`}>
                              Original: {result.inputFile.size.toLocaleString()} bytes · Output: {result.blob.size.toLocaleString()} bytes ·{' '}
                              {result.blob.size < result.inputFile.size
                                ? `Reduced by ${(result.inputFile.size - result.blob.size).toLocaleString()} bytes (${Math.round((1 - result.blob.size / result.inputFile.size) * 100)}%).`
                                : result.blob.size === result.inputFile.size
                                  ? 'No size reduction. Original retained.'
                                  : `Output is ${(result.blob.size - result.inputFile.size).toLocaleString()} bytes larger. No size reduction; original retained.`}
                            </small>
                          ) : <small>{formatBytes(result.blob.size)} · Verified image output</small>}
                        </span>
                        {active.compress && result.blob.size >= result.inputFile.size && (
                          <button className="secondary smallAction" aria-label={`Download original ${result.inputFile.name}`} onClick={() => downloadOriginal(result)}>Original</button>
                        )}
                        <button className="download" aria-label={`Download ${result.name}`} onClick={() => download(result)}>↓</button>
                      </div>
                    ))}
                  </div>
                )}
                {processingFailures.length > 0 && (
                  <div className="failedFiles" role="alert" aria-label="Files that could not be processed">
                    <b>{processingFailures.length} file{processingFailures.length === 1 ? '' : 's'} could not be processed</b>
                    {processingFailures.map((failure, index) => <p key={`${failure.name}-${index}`}><strong>{failure.name}:</strong> {failure.message}</p>)}
                  </div>
                )}
                <div className="panelFoot"><span>🔒 Processed locally in your browser</span>{results.length > 0 && <button className="startOver" onClick={remove}>Start over</button>}</div>
              </section>
              <aside className="panel options" aria-labelledby="settings-heading">
                <div className="panelTop"><h2 id="settings-heading">Settings</h2><span>Customize output</span></div>
                {active.chooseOutputFormat ? (
                  <>
                    <label className="fieldLabel" htmlFor="output-format">Output format</label>
                    <select id="output-format" className="format formatSelect" value={format} onChange={(event) => setFormat(event.target.value as ImageFormat)}>
                      {outputFormats.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                    </select>
                  </>
                ) : (
                  <div>
                    <div className="fieldLabel">Output format</div>
                    <div className="format" aria-label={`Output format ${outputFormat?.replace('image/', '').toUpperCase()}`}>
                      {outputFormat?.replace('image/', '').toUpperCase()}
                    </div>
                  </div>
                )}
                {qualityAvailable && (
                  <>
                    <label className="fieldLabel qualityLabel" htmlFor="quality">Quality <b>{quality}%</b></label>
                    <p id="quality-help" className="qualityHelp">100% means maximum image quality, not maximum compression. Lower settings generally make smaller files, but may reduce image quality. Results depend on the image.</p>
                    <input id="quality" className="range" type="range" min="10" max="100" value={quality} aria-describedby="quality-help" aria-valuetext={`${quality}% quality`} onChange={(event) => setQuality(+event.target.value)} />
                    <div className="rangeEnds"><span>Smaller file</span><span>Higher quality</span></div>
                  </>
                )}
                {active.resize && (
                  <>
                    <div className="fieldLabel dimsLabel"><span>Dimensions</span><small>{active.crop ? 'required' : 'optional'}</small></div>
                    <div className="dimensions">
                      <label className="visuallyHidden" htmlFor="width">Output width in pixels</label>
                      <input id="width" className={dimensionsChecked && widthError ? 'invalid' : dimensionsChecked && width.trim() && !widthError ? 'valid' : ''} aria-invalid={dimensionsChecked && !!widthError} aria-describedby={dimensionsChecked && currentDimensionsError ? 'dimension-feedback' : undefined} placeholder="Width" type="number" min="1" max="12000" step="1" value={width} onChange={(event) => setWidth(event.target.value)} onBlur={() => setDimensionsChecked(true)} />
                      <span aria-hidden="true">×</span>
                      <label className="visuallyHidden" htmlFor="height">Output height in pixels</label>
                      <input id="height" className={dimensionsChecked && heightError ? 'invalid' : dimensionsChecked && height.trim() && !heightError ? 'valid' : ''} aria-invalid={dimensionsChecked && !!heightError} aria-describedby={dimensionsChecked && currentDimensionsError ? 'dimension-feedback' : undefined} placeholder="Height" type="number" min="1" max="12000" step="1" value={height} onChange={(event) => setHeight(event.target.value)} onBlur={() => setDimensionsChecked(true)} />
                    </div>
                    {dimensionsChecked && currentDimensionsError && <p id="dimension-feedback" className="dimensionFeedback invalidText" role="alert">{currentDimensionsError}</p>}
                    {dimensionsValid && <p className="dimensionFeedback validText" role="status">Dimension values are valid.</p>}
                  </>
                )}
                {active.rotate && (
                  <div className="rotate" aria-label="Rotation">
                    <button aria-label="Rotate left 90 degrees" onClick={() => setRotation((current) => (current + 270) % 360)}>↶</button>
                    <span aria-live="polite">{rotation}°</span>
                    <button aria-label="Rotate right 90 degrees" onClick={() => setRotation((current) => (current + 90) % 360)}>↷</button>
                  </div>
                )}
                <div className="privacyNote"><span aria-hidden="true">✳</span><p><b>Private by design</b><br />Your files never leave this device. They are not uploaded or stored.</p></div>
                <button className="primary process" disabled={!files.length || working || results.length > 0} onClick={run}>
                  {working ? 'Processing…' : results.length ? `${results.length} file${results.length > 1 ? 's' : ''} ready` : 'Process images'} <span aria-hidden="true">→</span>
                </button>
                {results.length > 1 && <button className="secondary" onClick={() => results.forEach(download)}>Download all files</button>}
              </aside>
            </div>
            <div className="how"><h2>How it works</h2><p>Choose images from your device, adjust settings, then process and download. Images are processed locally in your browser.</p></div>
          </section>
        ) : (
          <>
            <section className="hero"><div className="heroGlow" /><div className="heroBadge"><i aria-hidden="true" /> YOUR FILES, HANDLED.</div><h1>File tools that<br />just <span>work.</span></h1><p>Everything you need to work with files. Fast, free, and private by design.</p><div className="search"><span aria-hidden="true">⌕</span><input aria-label="Search tools" placeholder="What would you like to do?" value={query} onChange={(event) => setQuery(event.target.value)} /><kbd aria-hidden="true">⌘ K</kbd></div><div className="heroTrust"><span>✳ Files stay on your device</span><span>◷ No signup required</span><span>♧ Always free</span></div><div className="heroOrbit" aria-hidden="true"><div className="orbit o1" /><div className="orbit o2" /><div className="orbitCore">F</div><div className="floatIcon fi1">▧</div><div className="floatIcon fi2">⇄</div><div className="floatIcon fi3">◉</div><div className="floatIcon fi4">⌁</div></div></section>
            <section className="toolsSection" id="tools"><div className="sectionIntro"><div><span className="eyebrow">THE TOOLKIT</span><h2>Everything in its<br /><span>right place.</span></h2></div><p>Simple, focused tools to take the busywork out of your day. More time for the work that matters.</p></div><div className="category"><div className="categoryTitle"><span className="categoryGlyph" aria-hidden="true">▧</span><div><h3>Image tools</h3><p>Make every pixel count.</p></div><span className="count">{filtered.length} TOOLS</span></div><div className="toolGrid">{filtered.map((tool, index) => <button className="toolCard" key={tool.name} onClick={() => choose(tool)} style={{ animationDelay: `${index * 35}ms` }}><div className="cardTop"><span className="cardIcon" aria-hidden="true">{tool.icon}</span><span className="arrow" aria-hidden="true">↗</span></div><h4>{tool.name}</h4><p>{tool.desc}</p><div className="cardBottom"><span>{tool.tag}</span><span aria-hidden="true">↗</span></div></button>)}</div></div><div className="category"><div className="categoryTitle"><span className="categoryGlyph pdf" aria-hidden="true">▤</span><div><h3>PDF tools</h3><p>Documents, in good order.</p></div><span className="count">{filteredPdf.length} TOOLS</span></div><div className="toolGrid">{filteredPdf.map((tool, index) => <button className="toolCard" key={tool.id} onClick={() => choosePdf(tool)} style={{ animationDelay: `${index * 35}ms` }}><div className="cardTop"><span className="cardIcon" aria-hidden="true">{tool.icon}</span><span className="arrow" aria-hidden="true">↗</span></div><h4>{tool.name}</h4><p>{tool.desc}</p><div className="cardBottom"><span>{tool.tag}</span><span aria-hidden="true">↗</span></div></button>)}<nav className="pdfIndexLinks" aria-label="All PDF tools">{pdfTools.map((tool) => <a key={tool.id} href={`/pdf/${tool.id}`} onClick={(event) => { event.preventDefault(); choosePdf(tool); }}>{tool.name}</a>)}</nav></div></div><div className="otherCategory"><div className="categoryTitle"><span className="categoryGlyph doc" aria-hidden="true">≡</span><div><h3>Document tools</h3><p>From one format to another.</p></div><span className="soon">IN DEVELOPMENT</span></div><p className="devNote">Document conversion is being built and verified before release. The current version does not claim to support document operations.</p></div></section>
            <section className="bottomCta" id="how"><div className="ctaMark" aria-hidden="true">✳</div><div><h2>Your files stay <span>yours.</span></h2><p>Processing happens right in your browser. Your files aren't uploaded, stored, or shared.</p></div><a href="#tools">Find a tool <b aria-hidden="true">→</b></a></section>
          </>
        )}
        <footer><button className="brand" onClick={goHome} aria-label="FilePilot home"><span className="brandMark">F</span>filepilot<span className="brandDot">.</span></button><span>Useful tools. A little more peace of mind.</span><span>© 2026 FilePilot</span></footer>
      </main>
    </div>
  );
}
