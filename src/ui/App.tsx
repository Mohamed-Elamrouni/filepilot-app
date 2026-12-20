import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { ChangeEvent, DragEvent } from 'react';
import { formatBytes, outputName, processImage, validateImage } from '../core/image';
import type { ImageOptions } from '../core/image';
import { pdfTools } from '../core/pdf/types';
import type { PdfTool } from '../core/pdf/types';
import { pdfSeoContent } from '../core/pdf/seo-content';
import { imageSeoContent } from '../core/image/seo-content';
import { seoGuides } from '../core/seo-guides';

const PdfWorkspace = lazy(() => import('./PdfWorkspace'));
const PdfAdvancedWorkspace = lazy(() => import('./PdfAdvancedWorkspace'));

function pdfToolFromPath(pathname: string) {
  const match = /^\/pdf\/([^/]+)\/?$/.exec(pathname);
  if (!match) return null;
  return pdfTools.find((tool) => tool.id === match[1]) ?? null;
}

function imageToolFromPath(pathname: string) {
  const match = /^\/image\/([^/]+)\/?$/.exec(pathname);
  if (!match) return null;
  return tools.find((tool) => tool.id === match[1]) ?? null;
}

type ImageFormat = ImageOptions['format'];
type Tool = {
  id: string;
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
  { id: 'compress', name: 'Compress image', desc: 'Compress JPG, PNG, WEBP, GIF, or AVIF images to WEBP.', icon: '◉', tag: 'Popular', format: 'image/webp', compress: true },
  { id: 'resize', name: 'Resize image', desc: 'Resize an image and save it as PNG.', icon: '↗', tag: 'Image', format: 'image/png', resize: true },
  { id: 'jpg-to-png', name: 'JPG to PNG', desc: 'Convert JPG images to PNG.', icon: '▧', tag: 'Convert', format: 'image/png', acceptedTypes: ['image/jpeg'] },
  { id: 'png-to-jpg', name: 'PNG to JPG', desc: 'Convert PNG images to JPG with a white background.', icon: '▣', tag: 'Convert', format: 'image/jpeg', acceptedTypes: ['image/png'] },
  { id: 'webp-to-jpg', name: 'WEBP to JPG', desc: 'Convert WEBP images to JPG.', icon: '◉', tag: 'Convert', format: 'image/jpeg', acceptedTypes: ['image/webp'] },
  { id: 'jpg-to-webp', name: 'JPG to WEBP', desc: 'Convert JPG images to WEBP.', icon: '◈', tag: 'Convert', format: 'image/webp', acceptedTypes: ['image/jpeg'] },
  { id: 'png-to-webp', name: 'PNG to WEBP', desc: 'Convert PNG images to WEBP.', icon: '◈', tag: 'Convert', format: 'image/webp', acceptedTypes: ['image/png'] },
  { id: 'webp-to-png', name: 'WEBP to PNG', desc: 'Convert WEBP images to PNG.', icon: '▧', tag: 'Convert', format: 'image/png', acceptedTypes: ['image/webp'] },
  { id: 'rotate', name: 'Rotate image', desc: 'Rotate an image in 90° steps and save it as PNG.', icon: '⟳', tag: 'Image', format: 'image/png', rotate: true },
  { id: 'crop', name: 'Crop image', desc: 'Center-crop an image to the dimensions you set and save it as PNG.', icon: '⌗', tag: 'Image', format: 'image/png', crop: true, resize: true },
  { id: 'avif-to-jpg', name: 'AVIF to JPG', desc: 'Convert AVIF images to JPG for wider compatibility.', icon: '◉', tag: 'Convert', format: 'image/jpeg', acceptedTypes: ['image/avif'] },
  { id: 'image-converter', name: 'Image format converter', desc: 'Convert JPG, PNG, WEBP, GIF, or AVIF to your chosen format.', icon: '⇄', tag: 'Convert', format: 'image/webp', chooseOutputFormat: true },
  { id: 'batch-converter', name: 'Batch image converter', desc: 'Convert up to 30 JPG, PNG, WEBP, GIF, or AVIF images to your chosen format.', icon: '▦', tag: 'Batch', format: 'image/webp', chooseOutputFormat: true },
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
      <HelpfulGuideLinks kind="pdf" id={tool.id} />
      <h3>More free PDF tools</h3>
      <nav className="pdfIndexLinks" aria-label="More PDF tools">{pdfTools.map((item) => <a key={item.id} href={`/pdf/${item.id}/`}>{item.name}</a>)}</nav>
      <p className="seoPrivacy">Privacy: your selected files are processed in your browser. FilePilot does not upload or store your source documents.</p>
      <a href="/">Explore all free FilePilot tools</a>
    </section>
  );
}

function ImageSeoContent({ tool }: { tool: Tool }) {
  const info = imageSeoContent[tool.id];
  if (!info) return null;
  return (
    <section className="seoContent" aria-labelledby="seo-tool-heading">
      <h2 id="seo-tool-heading">{info.title}</h2>
      <p>{info.intro}</p>
      <h3>How to use {tool.name}</h3>
      <ol>{info.steps.map((step) => <li key={step}>{step}</li>)}</ol>
      <h3>Frequently asked questions</h3>
      <div className="seoFaqs">{info.faqs.map((faq) => <details key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</div>
      <HelpfulGuideLinks kind="image" id={tool.id} />
      <h3>More free image tools</h3>
      <nav className="pdfIndexLinks" aria-label="More image tools">{tools.map((item) => <a key={item.id} href={`/image/${item.id}/`}>{item.name}</a>)}</nav>
      <p className="seoPrivacy">Privacy: your selected images are processed locally in your browser. FilePilot does not upload or store your source files.</p>
      <a href="/">Explore all free FilePilot tools</a>
    </section>
  );
}


const guideLinksByTool: Record<string, string[]> = {
  'pdf:compress': ['reduce-pdf-size'],
  'pdf:to-text': ['pdf-to-text'],
  'pdf:images': ['png-to-pdf'],
  'image:png-to-jpg': ['png-to-jpg'],
  'image:jpg-to-png': ['jpg-to-png'],
  'image:image-converter': ['avif-to-jpg'],
  'image:batch-converter': ['avif-to-jpg'],
  'image:avif-to-jpg': ['avif-to-jpg'],
};

function HelpfulGuideLinks({ kind, id }: { kind: 'pdf' | 'image'; id: string }) {
  const guides = (guideLinksByTool[kind + ':' + id] ?? [])
    .map((slug) => seoGuides.find((guide) => guide.slug === slug))
    .filter((guide): guide is (typeof seoGuides)[number] => Boolean(guide));
  if (!guides.length) return null;
  return (
    <>
      <h3>Helpful guides</h3>
      <nav className="pdfIndexLinks" aria-label="Helpful guides">
        {guides.map((guide) => <a key={guide.slug} href={'/guides/' + guide.slug + '/'}>{guide.title}</a>)}
      </nav>
    </>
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
  const [selected, setSelected] = useState<Tool | null>(() => imageToolFromPath(window.location.pathname));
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
    const info = selectedPdf ? pdfSeoContent[selectedPdf.id] : selected ? imageSeoContent[selected.id] : null;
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
    canonical.href = 'https://filepilot-app.filepilot.workers.dev' + (selectedPdf ? '/pdf/' + selectedPdf.id + '/' : selected ? '/image/' + selected.id + '/' : '/');
    document.getElementById('filepilot-seo-schema')?.remove();
    const schema = document.createElement('script');
    schema.id = 'filepilot-seo-schema';
    schema.type = 'application/ld+json';
    schema.textContent = JSON.stringify(info ? {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'FilePilot ' + (selectedPdf?.name ?? selected?.name ?? 'File tools'),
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
  }, [selectedPdf, selected]);

  useEffect(() => {
    const syncRoutes = () => {
      setSelectedPdf(pdfToolFromPath(window.location.pathname));
      setSelected(imageToolFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', syncRoutes);
    return () => window.removeEventListener('popstate', syncRoutes);
  }, []);

  const searchAliases: Record<string, string> = {
    'image:compress': 'shrink reduce smaller reduce file size optimize image photo',
    'image:resize': 'change dimensions resolution make bigger smaller width height pixels',
    'image:jpg-to-png': 'convert jpeg jpg to png change format',
    'image:png-to-jpg': 'convert png to jpeg jpg change format',
    'image:webp-to-jpg': 'convert webp to jpeg jpg change format',
    'image:jpg-to-webp': 'convert jpeg jpg to webp change format',
    'image:png-to-webp': 'convert png to webp change format',
    'image:webp-to-png': 'convert webp to png change format',
    'image:rotate': 'turn spin orientation sideways upside down image photo',
    'image:crop': 'cut trim remove edges image photo dimensions',
    'image:avif-to-jpg': 'convert avif to jpeg jpg compatibility',
    'image:image-converter': 'convert image photo format file type jpg png webp avif',
    'image:batch-converter': 'multiple many images photos bulk convert batch format',
    'pdf:merge': 'combine join put together multiple pdf documents files',
    'pdf:images': 'pictures photos jpg png webp turn make create export pdf',
    'pdf:combine': 'join merge mix images pictures photos and pdf documents',
    'pdf:split': 'separate divide break pdf pages into files',
    'pdf:rotate': 'turn orientation sideways upside down pages pdf',
    'pdf:extract': 'save select pull out copy pages from pdf',
    'pdf:compress': 'shrink reduce smaller optimize pdf file size',
    'pdf:resize': 'change paper page dimensions size a4 letter pdf',
    'pdf:to-text': 'extract copy get read text from pdf document',
    'pdf:to-pdf': 'create make generate pdf from text words writing',
  };
  function normalizeSearch(value: string) {
    return value.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function searchScore(name: string, desc: string, aliases: string, rawQuery: string) {
    const q = normalizeSearch(rawQuery);
    if (!q) return 0;
    const haystack = normalizeSearch(name + ' ' + desc + ' ' + aliases);
    if (haystack === q) return 100;
    if (normalizeSearch(name).startsWith(q)) return 90;
    if (haystack.includes(q)) return 80;
    const words = q.split(' ').filter(Boolean);
    const matched = words.filter((word) => haystack.includes(word)).length;
    if (matched === words.length) return 60 + matched;
    return matched ? matched * 8 : 0;
  }
  const filtered = useMemo(
    () => tools.map((tool) => ({ tool, score: searchScore(tool.name, tool.desc, searchAliases['image:' + tool.id] ?? '', query) }))
      .filter((item) => !query.trim() || item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.tool),
    [query],
  );
  const filteredPdf = useMemo(
    () => pdfTools.map((tool) => ({ tool, score: searchScore(tool.name, tool.desc, searchAliases['pdf:' + tool.id] ?? '', query) }))
      .filter((item) => !query.trim() || item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.tool),
    [query],
  );

  function submitToolSearch(event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const firstImage = filtered[0];
    const firstPdf = filteredPdf[0];
    if (!query.trim()) {
      document.getElementById('tools')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (!firstImage && !firstPdf) return;
    const imageScore = firstImage ? searchScore(firstImage.name, firstImage.desc, searchAliases['image:' + firstImage.id] ?? '', query) : -1;
    const pdfScore = firstPdf ? searchScore(firstPdf.name, firstPdf.desc, searchAliases['pdf:' + firstPdf.id] ?? '', query) : -1;
    if (pdfScore > imageScore) choosePdf(firstPdf!);
    else choose(firstImage!);
  }

  function choose(tool: Tool) {
    results.forEach((result) => URL.revokeObjectURL(result.url));
    setSelected(tool);
    setSelectedPdf(null);
    window.history.pushState({}, '', '/image/' + tool.id + '/');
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
    window.history.pushState({}, '', `/pdf/${tool.id}/`);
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
    const maxFiles = 30;
    const maxBatchBytes = 100 * 1024 * 1024;
    let selectedCount = files.length;
    let selectedBytes = files.reduce((total, file) => total + file.size, 0);
    for (const file of Array.from(incoming)) {
      try {
        validateImage(file, undefined, allowedTypes);
        if (selectedCount >= maxFiles) {
          rejected.push(`${file.name}: You can select up to ${maxFiles} images per batch.`);
          continue;
        }
        if (selectedBytes + file.size > maxBatchBytes) {
          rejected.push(`${file.name}: The combined image selection must be 100 MB or smaller.`);
          continue;
        }
        accepted.push(file);
        selectedCount += 1;
        selectedBytes += file.size;
      } catch (reason) {
        rejected.push(reason instanceof Error ? `${file.name}: ${reason.message}` : `${file.name}: This file is not supported.`);
      }
    }
    if (accepted.length) setFiles((current) => [...current, ...accepted].slice(0, maxFiles));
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
    window.history.pushState({}, '', '/');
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
          <span className="brandMark" aria-hidden="true"><svg viewBox="0 0 48 48" focusable="false"><path d="M10 7h29v7H18v9h18v7H18v11h-8z" fill="#0b0c11"/></svg></span>filepilot<span className="brandDot">.</span>
        </button>
        <nav aria-label="Main navigation"><a href="#tools">Tools</a><a href="#how">How it works</a></nav>
        <span className="local"><i aria-hidden="true" /> Files stay on your device</span>
      </header>
      <main>
        {selectedPdf ? (
          <div id="app">
            <Suspense fallback={<section className="workspace"><p role="status">Loading PDF tools…</p></section>}>
              {['compress', 'resize', 'to-text', 'to-pdf'].includes(selectedPdf.id)
                ? <PdfAdvancedWorkspace key={selectedPdf.id} tool={selectedPdf} onBack={backToPdfTools} />
                : <PdfWorkspace key={selectedPdf.id} tool={selectedPdf} onBack={backToPdfTools} />}
            </Suspense>
            <PdfSeoContent tool={selectedPdf} />
          </div>
        ) : active ? (
          <div id="app">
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
          <ImageSeoContent tool={active} />
          </div>
        ) : (
          <>
            <section className="hero"><div className="heroGlow" /><div className="heroBadge"><i aria-hidden="true" /> YOUR FILES, HANDLED.</div><h1>File tools that<br />just <span>work.</span></h1><p>Everything you need to work with files. Fast, free, and private by design.</p><form className="search" role="search" onSubmit={submitToolSearch}><span aria-hidden="true">⌕</span><input type="search" aria-label="Search tools by task or file type" placeholder="What would you like to do?" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Escape') setQuery(''); }} /><button className="searchClear" type="button" aria-label="Clear search" onClick={() => setQuery('')} hidden={!query}>×</button><button className="searchSubmit" type="submit" aria-label="Find a tool">Search</button><kbd aria-hidden="true">↵</kbd></form><div className="heroTrust"><span>✳ Files stay on your device</span><span>◷ No signup required</span><span>♧ Always free</span></div><div className="heroOrbit" aria-hidden="true"><div className="orbit o1" /><div className="orbit o2" /><div className="orbitCore">F</div><div className="floatIcon fi1">▧</div><div className="floatIcon fi2">⇄</div><div className="floatIcon fi3">◉</div><div className="floatIcon fi4">⌁</div></div></section>
            <section className="toolsSection" id="tools">{query.trim() && filtered.length === 0 && filteredPdf.length === 0 && <p className="searchNoResults" role="status">No matching tools found. Try words like “compress”, “combine”, “convert”, or “resize”.</p>}<div className="sectionIntro"><div><span className="eyebrow">THE TOOLKIT</span><h2>Everything in its<br /><span>right place.</span></h2></div><p>Simple, focused tools to take the busywork out of your day. More time for the work that matters.</p></div><div className="category"><div className="categoryTitle"><span className="categoryGlyph" aria-hidden="true">▧</span><div><h3>Image tools</h3><p>Make every pixel count.</p></div><span className="count">{filtered.length} TOOLS</span></div><div className="toolGrid">{filtered.map((tool, index) => <button className="toolCard" key={tool.name} onClick={() => choose(tool)} style={{ animationDelay: `${index * 35}ms` }}><div className="cardTop"><span className="cardIcon" aria-hidden="true">{tool.icon}</span><span className="arrow" aria-hidden="true">↗</span></div><h4>{tool.name}</h4><p>{tool.desc}</p><div className="cardBottom"><span>{tool.tag}</span><span aria-hidden="true">↗</span></div></button>)}</div><nav className="pdfIndexLinks" aria-label="All image tools">{tools.map((tool) => <a key={tool.id} href={`/image/${tool.id}/`}>{tool.name}</a>)}</nav></div><div className="category"><div className="categoryTitle"><span className="categoryGlyph pdf" aria-hidden="true">▤</span><div><h3>PDF tools</h3><p>Documents, in good order.</p></div><span className="count">{filteredPdf.length} TOOLS</span></div><div className="toolGrid">{filteredPdf.map((tool, index) => <button className="toolCard" key={tool.id} onClick={() => choosePdf(tool)} style={{ animationDelay: `${index * 35}ms` }}><div className="cardTop"><span className="cardIcon" aria-hidden="true">{tool.icon}</span><span className="arrow" aria-hidden="true">↗</span></div><h4>{tool.name}</h4><p>{tool.desc}</p><div className="cardBottom"><span>{tool.tag}</span><span aria-hidden="true">↗</span></div></button>)}<nav className="pdfIndexLinks" aria-label="All PDF tools">{pdfTools.map((tool) => <a key={tool.id} href={`/pdf/${tool.id}/`}>{tool.name}</a>)}</nav></div></div><div className="otherCategory"><div className="categoryTitle"><span className="categoryGlyph doc" aria-hidden="true">≡</span><div><h3>Document tools</h3><p>From one format to another.</p></div><span className="soon">IN DEVELOPMENT</span></div><p className="devNote">Document conversion is being built and verified before release. The current version does not claim to support document operations.</p></div></section>
            <section className="category guidesCategory" aria-labelledby="guides-heading">
              <div className="sectionIntro"><div><span className="eyebrow">FILEPILOT GUIDES</span><h2 id="guides-heading">Make better file decisions.</h2></div><p>Short, practical explanations for image formats, PDF optimization and text extraction.</p></div>
              <nav className="pdfIndexLinks" aria-label="File help guides">{seoGuides.map((guide) => <a key={guide.slug} href={'/guides/' + guide.slug + '/'}>{guide.title}</a>)}</nav>
            </section>
            <section className="bottomCta" id="how"><div className="ctaMark" aria-hidden="true">✳</div><div><h2>Your files stay <span>yours.</span></h2><p>Processing happens right in your browser. Your files aren't uploaded, stored, or shared.</p></div><a href="#tools">Find a tool <b aria-hidden="true">→</b></a></section>
          </>
        )}
        <nav className="seoLegalLinks" aria-label="Legal and project information"><a href="/about/">About</a><a href="/privacy/">Privacy Policy</a><a href="/terms/">Terms of Use</a><a href="/contact/">Contact</a></nav>
        <footer><button className="brand" onClick={goHome} aria-label="FilePilot home"><span className="brandMark" aria-hidden="true"><svg viewBox="0 0 48 48" focusable="false"><path d="M10 7h29v7H18v9h18v7H18v11h-8z" fill="#0b0c11"/></svg></span>filepilot<span className="brandDot">.</span></button><span>Useful tools. A little more peace of mind.</span><span>© 2026 FilePilot</span></footer>
      </main>
    </div>
  );
}
