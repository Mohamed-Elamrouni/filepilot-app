import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { formatBytes } from '../core/image';
import { decodePdfText, inspectPdf } from '../core/pdf/pdfjs';
import type { PdfAdvancedOperation, PdfAdvancedResponse, PdfOutput, PdfTool } from '../core/pdf/types';
import PdfPreview from './PdfPreview';

type Props = { tool: PdfTool; onBack: () => void };
type ReadyOutput = PdfOutput & { blob: Blob; url: string };
type CompressionResult = { inputSize: number; outputSize: number };

const maxPdfBytes = 50 * 1024 * 1024;
const pdfSignature = [37, 80, 68, 70, 45];
const sizeOptions = ['A4', 'A3', 'A5', 'Letter', 'Legal'] as const;

function hasPdfSignature(bytes: Uint8Array) {
  return pdfSignature.every((byte, index) => bytes[index] === byte);
}

function pageSizeInPoints(size: typeof sizeOptions[number], orientation: 'portrait' | 'landscape'): [number, number] {
  const portrait: Record<typeof sizeOptions[number], [number, number]> = {
    A4: [595.28, 841.89], A3: [841.89, 1190.55], A5: [419.53, 595.28], Letter: [612, 792], Legal: [612, 1008],
  };
  const [width, height] = portrait[size];
  return orientation === 'portrait' ? [width, height] : [height, width];
}

function pageSizeLabel(width: number, height: number) {
  return `${Math.round(width)} × ${Math.round(height)} pt`;
}

function formatDifference(inputSize: number, outputSize: number) {
  const difference = Math.abs(inputSize - outputSize);
  const percent = inputSize ? Math.round(difference / inputSize * 100) : 0;
  return { bytes: difference, percent };
}

async function copyText(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  const temporary = document.createElement('textarea');
  temporary.value = value;
  temporary.style.position = 'fixed';
  temporary.style.opacity = '0';
  document.body.appendChild(temporary);
  temporary.select();
  const copied = document.execCommand('copy');
  temporary.remove();
  if (!copied) throw new Error('Copy was blocked by the browser. Select the text and copy it manually.');
}

export default function PdfAdvancedWorkspace({ tool, onBack }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [firstPageSize, setFirstPageSize] = useState<[number, number] | null>(null);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('Preparing your file…');
  const [output, setOutput] = useState<ReadyOutput | null>(null);
  const [compression, setCompression] = useState<'low' | 'medium' | 'high'>('medium');
  const [compressionResult, setCompressionResult] = useState<CompressionResult | null>(null);
  const [pageSize, setPageSize] = useState<typeof sizeOptions[number]>('A4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [extractedPages, setExtractedPages] = useState<string[] | null>(null);
  const [copyStatus, setCopyStatus] = useState('');
  const [text, setText] = useState('');
  const [textPageSize, setTextPageSize] = useState<'A4' | 'Letter'>('A4');
  const [fontSize, setFontSize] = useState(12);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const pdfInputTool = tool.id !== 'to-pdf';

  useEffect(() => () => { if (output) URL.revokeObjectURL(output.url); }, [output]);

  async function selectFile(selected: File) {
    setError('');
    setOutput((current) => { if (current) URL.revokeObjectURL(current.url); return null; });
    setCompressionResult(null);
    setExtractedPages(null);
    if (!selected.size) { setError('This file is empty. Choose a PDF that contains pages.'); return; }
    if (selected.size > maxPdfBytes) { setError('PDF files must be 50 MB or smaller to protect browser memory.'); return; }
    try {
      const bytes = new Uint8Array(await selected.slice(0, 8).arrayBuffer());
      if (!hasPdfSignature(bytes)) throw new Error('This file is not a PDF. Choose a valid PDF file and try again.');
      const inspected = await inspectPdf(selected);
      setFile(selected);
      setPageCount(inspected.pageCount);
      setFirstPageSize([inspected.firstPage.width, inspected.firstPage.height]);
    } catch (reason) {
      setFile(null);
      setPageCount(0);
      setFirstPageSize(null);
      setError(reason instanceof Error ? reason.message : 'This PDF could not be opened. It may be damaged or password-protected.');
    }
  }

  function reset() {
    setOutput((current) => { if (current) URL.revokeObjectURL(current.url); return null; });
    setFile(null);
    setPageCount(0);
    setFirstPageSize(null);
    setError('');
    setProgress(0);
    setCompressionResult(null);
    setExtractedPages(null);
    setCopyStatus('');
    setText('');
    if (inputRef.current) inputRef.current.value = '';
  }

  async function runTextExtraction(source: File) {
    setProgressMessage('Reading text page by page…');
    const pages = await decodePdfText(new Uint8Array(await source.arrayBuffer()), (completed, total) => {
      setProgress(Math.round(completed / total * 100));
      setProgressMessage(`Reading page ${completed} of ${total}…`);
    });
    setExtractedPages(pages);
    setProgress(100);
    setProgressMessage('Text extraction finished.');
  }

  async function runWorkerOperation(operation: PdfAdvancedOperation) {
    const worker = new Worker(new URL('../core/pdf/advanced.worker.ts', import.meta.url), { type: 'module' });
    try {
      return await new Promise<{ output: PdfOutput; originalSize?: number }>((resolve, reject) => {
        worker.onmessage = (event: MessageEvent<PdfAdvancedResponse>) => {
          const message = event.data;
          if ('progress' in message) {
            setProgress(message.progress);
            setProgressMessage(message.message);
          } else if ('error' in message) reject(new Error(message.error));
          else resolve(message);
        };
        worker.onerror = () => reject(new Error('PDF processing stopped unexpectedly. Your original file has not been changed.'));
        if (operation.kind === 'compress' || operation.kind === 'resize') {
          worker.postMessage({ operation }, [operation.input.bytes]);
        } else worker.postMessage({ operation });
      });
    } finally {
      worker.terminate();
    }
  }

  async function process() {
    if (working || output || extractedPages || (pdfInputTool && !file) || (!pdfInputTool && !text.trim())) return;
    setWorking(true);
    setError('');
    setProgress(0);
    setProgressMessage('Processing locally in your browser…');
    try {
      if (tool.id === 'to-text') {
        await runTextExtraction(file!);
      } else {
        let operation: PdfAdvancedOperation;
        if (tool.id === 'compress' || tool.id === 'resize') {
          const bytes = await file!.arrayBuffer();
          operation = tool.id === 'compress'
            ? { kind: 'compress', input: { name: file!.name, kind: 'pdf', mimeType: 'application/pdf', bytes }, level: compression }
            : { kind: 'resize', input: { name: file!.name, kind: 'pdf', mimeType: 'application/pdf', bytes }, pageSize, orientation };
        } else {
          operation = { kind: 'text-to-pdf', text, pageSize: textPageSize, fontSize };
        }
        const result = await runWorkerOperation(operation);
        const blob = new Blob([result.output.bytes], { type: 'application/pdf' });
        setOutput({ ...result.output, blob, url: URL.createObjectURL(blob) });
        if (result.originalSize !== undefined) setCompressionResult({ inputSize: result.originalSize, outputSize: blob.size });
        setProgress(100);
        setProgressMessage('Your checked PDF is ready.');
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'This operation could not be completed. Check the file and try again.');
    } finally {
      setWorking(false);
    }
  }

  function downloadOutput() {
    if (!output) return;
    const anchor = document.createElement('a');
    anchor.href = output.url;
    anchor.download = output.name;
    anchor.click();
  }

  function downloadOriginal() {
    if (!file) return;
    const anchor = document.createElement('a');
    anchor.href = URL.createObjectURL(file);
    anchor.download = file.name;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(anchor.href), 1_000);
  }

  function downloadText() {
    if (!extractedPages) return;
    const textFile = extractedPages.map((pageText, index) => `--- Page ${index + 1} ---\n${pageText}`).join('\n\n');
    const blob = new Blob([textFile], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${file?.name.replace(/\.pdf$/i, '') || 'document'}.txt`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }

  async function copy(value: string, label: string) {
    try {
      await copyText(value);
      setCopyStatus(`${label} copied.`);
    } catch (reason) {
      setCopyStatus(reason instanceof Error ? reason.message : 'Copy was not available. Select the text and copy it manually.');
    }
  }

  const noSelectableText = extractedPages?.every((pageText) => !pageText.trim()) ?? false;
  const sizes = firstPageSize ? pageSizeLabel(...firstPageSize) : '';
  const targetDimensions = pageSizeInPoints(pageSize, orientation);
  const comparison = compressionResult ? formatDifference(compressionResult.inputSize, compressionResult.outputSize) : null;

  return (
    <section className="workspace pdfWorkspace" aria-label={`${tool.name} workspace`}>
      <button className="back" onClick={onBack}>← Back to PDF tools</button>
      <div className="toolHead">
        <div className="toolIcon pdfToolIcon" aria-hidden="true">{tool.icon}</div>
        <div><span className="eyebrow">PDF TOOL · FREE</span><h1>{tool.name}</h1><p>{tool.desc}</p></div>
      </div>
      <div className="workGrid">
        <section className="panel" aria-labelledby="advanced-pdf-input-heading">
          <div className="panelTop"><h2 id="advanced-pdf-input-heading">{output || extractedPages ? 'Your result' : tool.id === 'to-pdf' ? 'Write your text' : 'Add your PDF'}</h2><span>{tool.id === 'to-pdf' ? 'Private · created on this device' : 'One PDF · up to 50 MB'}</span></div>

          {tool.id === 'to-pdf' && !output && <>
            <label className="fieldLabel" htmlFor="pdf-text-source">Your text</label>
            <textarea id="pdf-text-source" className="pdfLongText" dir="ltr" value={text} onChange={(event) => setText(event.target.value)} placeholder="Type or paste English text here." aria-describedby="pdf-text-language-help" />
            <p id="pdf-text-language-help" className="pdfHelp">English only. Arabic text is not supported and cannot be converted. Long text wraps onto new pages; use a form-feed character for an intentional page break.</p>
            {/[\u0600-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/u.test(text) && <p className="pdfErrors" role="alert">Arabic text detected. Remove the Arabic characters and use English only.</p>}
          </>}

          {pdfInputTool && !file && !extractedPages && !output && <>
            <input ref={inputRef} className="visuallyHidden" type="file" accept=".pdf,application/pdf" tabIndex={-1} aria-hidden="true" onChange={(event: ChangeEvent<HTMLInputElement>) => { const selected = event.target.files?.[0]; if (selected) void selectFile(selected); event.target.value = ''; }} />
            <button type="button" className={`drop ${dragOver ? 'drag' : ''}`} aria-label="Choose PDF" onClick={() => inputRef.current?.click()} onDragOver={(event: DragEvent<HTMLButtonElement>) => { event.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)} onDrop={(event: DragEvent<HTMLButtonElement>) => { event.preventDefault(); setDragOver(false); const selected = event.dataTransfer.files[0]; if (selected) void selectFile(selected); }} disabled={working}>
              <span className="uploadIcon" aria-hidden="true">↑</span>
              <b>Drop a PDF here</b>
              <span>or <em>browse files</em> from your device</span>
              <small>PDF · MAX 50 MB</small>
            </button>
          </>}

          {file && !extractedPages && !output && <div className="fileList pdfFileList" aria-label="Selected file">
            <div className="fileRow pdfFileRow"><span className="fileIcon pdfFileIcon" aria-hidden="true">PDF</span><span className="fileName"><b>{file.name}</b><small>{formatBytes(file.size)} · {pageCount} {pageCount === 1 ? 'page' : 'pages'}{sizes ? ` · First page ${sizes}` : ''}</small></span><button type="button" className="remove" aria-label={`Remove ${file.name}`} onClick={reset} disabled={working}>×</button></div>
          </div>}

          {error && <div className="pdfErrors" role="alert"><b>We couldn’t finish this step</b><p>{error}</p></div>}

          {working && <div className="progress" aria-live="polite"><div><span>{progressMessage}</span><b>{progress}%</b></div><div className="track" role="progressbar" aria-label="PDF processing progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><i style={{ width: `${progress}%` }} /></div></div>}

          {output && <div className="fileList" aria-label="Verified PDF result">
            <div className="fileRow"><span className="fileIcon pdfFileIcon" aria-hidden="true">✓</span><span className="fileName"><b>{output.name}</b><small>{formatBytes(output.blob.size)} · {output.pageCount} {output.pageCount === 1 ? 'page' : 'pages'} · Valid PDF</small></span><button type="button" className="download" aria-label={`Download ${output.name}`} onClick={downloadOutput}>↓</button></div>
            {tool.id === 'compress' && compressionResult && comparison && <div className={`compressionResult ${compressionResult.outputSize < compressionResult.inputSize ? 'sizeReduced' : 'sizeNotReduced'}`} role="status">
              <b>{compressionResult.outputSize < compressionResult.inputSize ? 'The PDF is smaller.' : compressionResult.outputSize > compressionResult.inputSize ? 'The optimized PDF is larger.' : 'The file size is unchanged.'}</b>
              <p>Original: {compressionResult.inputSize.toLocaleString()} bytes · Result: {compressionResult.outputSize.toLocaleString()} bytes</p>
              <p>{compressionResult.outputSize < compressionResult.inputSize ? `Saved ${comparison.bytes.toLocaleString()} bytes (${comparison.percent}%).` : compressionResult.outputSize > compressionResult.inputSize ? `It is ${comparison.bytes.toLocaleString()} bytes larger (${comparison.percent}%). The original remains unchanged.` : 'No size reduction was achieved. The original remains unchanged.'}</p>
              {compressionResult.outputSize >= compressionResult.inputSize && <button type="button" className="secondary smallAction" onClick={downloadOriginal}>Download original PDF</button>}
            </div>}
            {tool.id === 'resize' && <p className="pdfHelp">All {output.pageCount} pages now use {pageSize} {orientation}. Content was scaled proportionally and centered to fit.</p>}
          </div>}

          {output && <PdfPreview bytes={output.bytes} />}

          {extractedPages && <div className="textExtractionResult">
            <div className="textResultActions"><b>{extractedPages.length} {extractedPages.length === 1 ? 'page' : 'pages'} read</b><div><button type="button" className="secondary smallAction" onClick={() => void copy(extractedPages.map((pageText, index) => `--- Page ${index + 1} ---\n${pageText}`).join('\n\n'), 'All pages')}>Copy all text</button><button type="button" className="primary smallAction" onClick={downloadText}>Download TXT</button></div></div>
            {noSelectableText && <p className="pdfNotice" role="status">No selectable text was found. This may be a scanned PDF; OCR is not included.</p>}
            <div className="extractedPageList">{extractedPages.map((pageText, index) => <section className="extractedPage" key={index} aria-label={`Extracted text from page ${index + 1}`}>
              <div><b>Page {index + 1}</b><button type="button" className="textButton" onClick={() => void copy(pageText, `Page ${index + 1}`)} disabled={!pageText.trim()}>Copy page</button></div>
              <pre dir="auto">{pageText || 'No selectable text on this page.'}</pre>
            </section>)}</div>
            {copyStatus && <p className="pdfHelp" role="status">{copyStatus}</p>}
          </div>}

          <div className="panelFoot"><span>🔒 Files stay on this device</span>{(file || output || extractedPages) && <button type="button" className="startOver" onClick={reset} disabled={working}>Start over</button>}</div>
        </section>

        <aside className="panel options" aria-labelledby="advanced-pdf-settings-heading">
          <div className="panelTop"><h2 id="advanced-pdf-settings-heading">{tool.id === 'to-pdf' ? 'Page settings' : 'Settings'}</h2><span>{tool.id === 'compress' ? 'File size' : tool.id === 'resize' ? 'Page layout' : tool.id === 'to-pdf' ? 'Simple defaults' : 'Text output'}</span></div>

          {tool.id === 'compress' && <>
            <label className="fieldLabel" htmlFor="pdf-compression-level">Compression level</label>
            <select id="pdf-compression-level" className="format formatSelect" value={compression} onChange={(event) => setCompression(event.target.value as typeof compression)} disabled={working}>
              <option value="low">Low · gentle cleanup</option><option value="medium">Medium · recommended</option><option value="high">High · strongest lossless cleanup</option>
            </select>
            <p className="pdfHelp">All three options preserve image quality and selectable text. High recompresses compatible data streams; an already optimized PDF may not get smaller.</p>
          </>}

          {tool.id === 'resize' && <>
            <label className="fieldLabel" htmlFor="pdf-page-size">Paper size</label>
            <select id="pdf-page-size" className="format formatSelect" value={pageSize} onChange={(event) => setPageSize(event.target.value as typeof pageSize)} disabled={working}>{sizeOptions.map((size) => <option key={size}>{size}</option>)}</select>
            <label className="fieldLabel" htmlFor="pdf-page-orientation">Orientation</label>
            <select id="pdf-page-orientation" className="format formatSelect" value={orientation} onChange={(event) => setOrientation(event.target.value as typeof orientation)} disabled={working}><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select>
            <div className="pdfDimensionSummary"><small>First page before</small><b>{sizes || 'Add a PDF to inspect page size'}</b><small>Every page after</small><b>{pageSize} · {orientation} · {pageSizeLabel(...targetDimensions)}</b></div>
            <p className="pdfHelp">Each page is scaled proportionally and centered. No stretching or intentional cropping.</p>
          </>}

          {tool.id === 'to-pdf' && <>
            <label className="fieldLabel" htmlFor="text-pdf-page-size">Paper size</label>
            <select id="text-pdf-page-size" className="format formatSelect" value={textPageSize} onChange={(event) => setTextPageSize(event.target.value as typeof textPageSize)} disabled={working}><option value="A4">A4</option><option value="Letter">Letter</option></select>
            <label className="fieldLabel" htmlFor="text-pdf-font-size">Text size</label>
            <select id="text-pdf-font-size" className="format formatSelect" value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))} disabled={working}><option value={11}>Small · 11 pt</option><option value={12}>Regular · 12 pt</option><option value={14}>Large · 14 pt</option></select>
            <p className="pdfHelp">English text is embedded in the PDF with automatic line wrapping and page breaks.</p>
          </>}

          {tool.id === 'to-text' && <p className="pdfHelp">Text is read page by page. Page boundaries are kept in the preview and TXT download. Scanned pages need OCR, which this tool does not include.</p>}

          <div className="privacyNote"><span aria-hidden="true">✦</span><p><b>Private by design</b><br />Processing happens locally in your browser. Files are not uploaded.</p></div>

          {output || extractedPages
            ? <button type="button" className="primary process" onClick={output ? downloadOutput : downloadText}>{output ? 'Download PDF' : 'Download TXT'} <span aria-hidden="true">↓</span></button>
            : <button type="button" className="primary process" disabled={working || (pdfInputTool ? !file : !text.trim() || /[\u0600-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/u.test(text))} onClick={() => void process()}>
              {working ? 'Working…' : tool.id === 'compress' ? 'Compress PDF' : tool.id === 'resize' ? 'Resize PDF' : tool.id === 'to-text' ? 'Extract text' : 'Create PDF'} <span aria-hidden="true">→</span>
            </button>}

          <div className="how"><h2>How it works</h2><p>{tool.id === 'compress' ? 'A lossless local optimizer cleans PDF structure. We compare the actual output bytes before reporting the result.' : tool.id === 'resize' ? 'Every source page is placed on your selected paper size and scaled to fit without distortion.' : tool.id === 'to-text' ? 'Selectable text is extracted in page order. Scanned pages need OCR.' : 'Text wraps within readable margins, and long documents continue onto new pages.'}</p></div>
        </aside>
      </div>
    </section>
  );
}
