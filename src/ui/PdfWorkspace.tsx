import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { formatBytes } from '../core/image';
import { parsePageRangeGroups } from '../core/pdf/ranges';
import { inspectPdf } from '../core/pdf/pdfjs';
import type { PdfInput, PdfOperation, PdfOutput, PdfTool } from '../core/pdf/types';
import PdfPreview from './PdfPreview';

type QueuedFile = {
  id: string;
  file: File;
  kind: 'pdf' | 'image';
  mimeType: string;
  info: string;
  pageCount?: number;
};
type OutputFile = PdfOutput & { blob: Blob; url: string };
type FileError = { name: string; message: string };

const MAX_FILE_BYTES = 50 * 1024 * 1024;
const MAX_TOTAL_BYTES = 100 * 1024 * 1024;
const MAX_FILES = 20;
const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
let itemSequence = 0;

function signatureMime(bytes: Uint8Array) {
  if (pngSignature.every((byte, index) => bytes[index] === byte)) return 'image/png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image/webp';
  return '';
}

function isPdfSignature(bytes: Uint8Array) {
  return String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-';
}

function safeId() {
  itemSequence += 1;
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${itemSequence}`;
}

function moveItem(items: QueuedFile[], from: number, to: number) {
  if (to < 0 || to >= items.length || from < 0 || from >= items.length || from === to) return items;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

async function inspectInput(file: File, allowed: PdfTool['id']): Promise<QueuedFile> {
  if (!file.size) throw new Error('This file is empty.');
  if (file.size > MAX_FILE_BYTES) throw new Error('Files must be 50 MB or smaller.');
  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (isPdfSignature(header)) {
    if (allowed === 'images') throw new Error('Images to PDF accepts JPG, PNG, or WEBP image files only.');
    const summary = await inspectPdf(file);
    return { id: safeId(), file, kind: 'pdf', mimeType: 'application/pdf', pageCount: summary.pageCount, info: `${summary.pageCount} ${summary.pageCount === 1 ? 'page' : 'pages'} · PDF` };
  }
  const mimeType = signatureMime(header);
  if (mimeType) {
    if (allowed === 'merge' || allowed === 'split' || allowed === 'rotate' || allowed === 'extract') {
      throw new Error('This tool accepts PDF documents only.');
    }
    if (typeof createImageBitmap !== 'function') throw new Error('Image decoding is unavailable in this browser.');
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    bitmap.close();
    if (width * height > 40_000_000) throw new Error('Images must be 40 megapixels or smaller for safe processing.');
    const label = mimeType === 'image/jpeg' ? 'JPG' : mimeType.replace('image/', '').toUpperCase();
    return { id: safeId(), file, kind: 'image', mimeType, info: `${width} × ${height} · ${label}` };
  }
  throw new Error('Unsupported file. Choose a valid PDF, JPG, PNG, or WEBP file for this tool.');
}

function outputNameFor(tool: PdfTool, output: PdfOutput) {
  if (tool.id === 'split') return output.name;
  const preferred = tool.id === 'merge' ? 'merged.pdf' : tool.id === 'images' ? 'images.pdf' : tool.id === 'combine' ? 'combined.pdf' : output.name;
  return preferred;
}

type Props = { tool: PdfTool; onBack: () => void };

export default function PdfWorkspace({ tool, onBack }: Props) {
  const [items, setItems] = useState<QueuedFile[]>([]);
  const [errors, setErrors] = useState<FileError[]>([]);
  const [outputs, setOutputs] = useState<OutputFile[]>([]);
  const [pageRange, setPageRange] = useState('');
  const [rangeChecked, setRangeChecked] = useState(false);
  const [degrees, setDegrees] = useState<90 | 180 | 270>(90);
  const [imageSizing, setImageSizing] = useState<'a4' | 'fit'>('a4');
  const [isScanning, setIsScanning] = useState(false);
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('Preparing files…');
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const dragIndexRef = useRef<number | null>(null);

  useEffect(() => () => outputs.forEach((output) => URL.revokeObjectURL(output.url)), [outputs]);

  const expectedKind = tool.id === 'merge' || tool.id === 'split' || tool.id === 'rotate' || tool.id === 'extract'
    ? 'pdf'
    : tool.id === 'images' ? 'image' : 'mixed';
  const maxFiles = expectedKind === 'pdf' && tool.id !== 'merge' ? 1 : MAX_FILES;
  const accepted = expectedKind === 'pdf' ? '.pdf,application/pdf'
    : expectedKind === 'image' ? '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp'
      : '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp';
  const pageCount = items[0]?.pageCount ?? 0;
  const rangeError = useMemo(() => {
    if (tool.id !== 'split' && tool.id !== 'extract' && tool.id !== 'rotate') return '';
    if (!items.length || !pageRange.trim()) return tool.id === 'rotate' ? '' : 'Enter one or more pages or ranges, such as 1, 3-5.';
    try {
      parsePageRangeGroups(pageRange, pageCount);
      return '';
    } catch (reason) {
      return reason instanceof Error ? reason.message : 'Enter valid page numbers or ranges.';
    }
  }, [items.length, pageCount, pageRange, tool.id]);
  const totalSize = items.reduce((sum, item) => sum + item.file.size, 0);

  function clearOutputs() {
    outputs.forEach((output) => URL.revokeObjectURL(output.url));
    setOutputs([]);
  }

  async function addFiles(incoming: FileList | File[]) {
    if (working || isScanning) return;
    clearOutputs();
    const remainingSlots = maxFiles - items.length;
    const selected = Array.from(incoming).slice(0, Math.max(0, remainingSlots));
    const rejected: FileError[] = [];
    let pendingSize = totalSize;
    if (selected.length < incoming.length) rejected.push({ name: 'Additional files', message: `This tool accepts up to ${maxFiles} file${maxFiles === 1 ? '' : 's'}.` });
    setIsScanning(true);
    for (const file of selected) {
      try {
        if (pendingSize + file.size > MAX_TOTAL_BYTES) throw new Error('The combined selection is limited to 100 MB to protect browser memory.');
        const item = await inspectInput(file, tool.id);
        if (expectedKind !== 'mixed' && item.kind !== expectedKind) throw new Error(expectedKind === 'pdf' ? 'This tool accepts PDF documents only.' : 'This tool accepts JPG, PNG, or WEBP images only.');
        pendingSize += file.size;
        setItems((current) => [...current, item]);
      } catch (reason) {
        rejected.push({ name: file.name, message: reason instanceof Error ? reason.message : 'This file could not be read.' });
      }
    }
    if (rejected.length) setErrors((current) => [...current, ...rejected]);
    setIsScanning(false);
    setRangeChecked(false);
  }

  function reset() {
    clearOutputs();
    setItems([]);
    setErrors([]);
    setPageRange('');
    setRangeChecked(false);
    setProgress(0);
  }

  async function process() {
    if (!items.length || working || isScanning || outputs.length) return;
    setRangeChecked(true);
    if (rangeError) return;

    setWorking(true);
    setProgress(0);
    setProgressMessage('Processing locally in your browser…');
    let worker: Worker | null = null;
    try {
      let operation: PdfOperation;
      if (tool.id === 'split' || tool.id === 'extract') {
        operation = { kind: tool.id, input: { name: items[0].file.name, kind: 'pdf', mimeType: 'application/pdf', bytes: await items[0].file.arrayBuffer() }, pageGroups: parsePageRangeGroups(pageRange, pageCount) };
      } else if (tool.id === 'rotate') {
        operation = {
          kind: 'rotate', input: { name: items[0].file.name, kind: 'pdf', mimeType: 'application/pdf', bytes: await items[0].file.arrayBuffer() },
          pageIndices: pageRange.trim() ? parsePageRangeGroups(pageRange, pageCount).flat() : undefined,
          degrees,
        };
      } else {
        const kind = tool.id === 'merge' ? 'merge' : tool.id === 'images' ? 'images' : 'combine';
        const inputs: PdfInput[] = await Promise.all(items.map(async (item) => ({
          name: item.file.name, kind: item.kind, mimeType: item.mimeType, bytes: await item.file.arrayBuffer(),
        })));
        operation = { kind, inputs, imageSizing };
      }

      const activeWorker = new Worker(new URL('../core/pdf/pdf.worker.ts', import.meta.url), { type: 'module' });
      worker = activeWorker;
      const completed = await new Promise<PdfOutput[]>((resolve, reject) => {
        activeWorker.onmessage = (event: MessageEvent<{ progress?: number; message?: string; outputs?: PdfOutput[]; error?: string }>) => {
          const response = event.data;
          if (response.progress !== undefined) setProgress(response.progress);
          if (response.message) setProgressMessage(response.message);
          if (response.error) reject(new Error(response.error));
          if (response.outputs) resolve(response.outputs);
        };
        activeWorker.onerror = () => reject(new Error('PDF processing failed in this browser. Your source files have not been changed.'));
        activeWorker.postMessage({ operation }, operation.kind === 'merge' || operation.kind === 'images' || operation.kind === 'combine'
          ? operation.inputs.map((input) => input.bytes)
          : [operation.input.bytes]);
      });
      const ready = completed.map((output) => {
        const name = outputNameFor(tool, output);
        const blob = new Blob([output.bytes], { type: 'application/pdf' });
        return { ...output, name, blob, url: URL.createObjectURL(blob) };
      });
      setOutputs(ready);
    } catch (reason) {
      setErrors((current) => [...current, { name: 'Processing', message: reason instanceof Error ? reason.message : 'PDF processing failed. Please try again.' }]);
    } finally {
      worker?.terminate();
      setWorking(false);
    }
  }

  function download(output: OutputFile) {
    const anchor = document.createElement('a');
    anchor.href = output.url;
    anchor.download = output.name;
    anchor.click();
  }

  function reorder(from: number, to: number) {
    setItems((current) => moveItem(current, from, to));
  }

  return (
    <section className="workspace pdfWorkspace" aria-label={`${tool.name} workspace`}>
      <button className="back" onClick={onBack}>← Go back to tools</button>
      <div className="toolHead">
        <div className="toolIcon pdfToolIcon" aria-hidden="true">{tool.icon}</div>
        <div><span className="eyebrow">PDF TOOL · FREE</span><h1>{tool.name}</h1><p>{tool.desc}</p></div>
      </div>
      <div className="workGrid">
        <section className="panel" aria-labelledby="pdf-files-heading">
          <div className="panelTop"><h2 id="pdf-files-heading">{outputs.length ? 'Your PDF files' : 'Add your files'}</h2><span>{tool.id === 'split' || tool.id === 'rotate' || tool.id === 'extract' ? 'One PDF · Up to 50 MB' : `${maxFiles} files · Up to 100 MB total`}</span></div>
          {!outputs.length && (
            <>
              <input ref={fileInput} className="visuallyHidden" type="file" accept={accepted} multiple={maxFiles > 1} tabIndex={-1} aria-hidden="true" onChange={(event: ChangeEvent<HTMLInputElement>) => { if (event.target.files) void addFiles(event.target.files); event.target.value = ''; }} />
              <button
                type="button" className={`drop ${dragOver ? 'drag' : ''}`} aria-label="Choose files"
                onClick={() => fileInput.current?.click()}
                onDragOver={(event: DragEvent<HTMLButtonElement>) => { event.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(event: DragEvent<HTMLButtonElement>) => { event.preventDefault(); setDragOver(false); void addFiles(event.dataTransfer.files); }}
                disabled={working || isScanning || items.length >= maxFiles}
              >
                <span className="uploadIcon" aria-hidden="true">↑</span>
                <b>{isScanning ? 'Checking files…' : 'Drop files here'}</b>
                <span>or <em>browse files</em> from your device</span>
                <small>{tool.id === 'merge' ? 'PDF' : tool.id === 'images' ? 'JPG · PNG · WEBP' : tool.id === 'combine' ? 'PDF · JPG · PNG · WEBP' : 'PDF'}</small>
              </button>
            </>
          )}

          {items.length > 0 && !outputs.length && (
            <div className="fileList pdfFileList" aria-label="Selected files">
              {items.map((item, index) => (
                <div className="fileRow pdfFileRow" key={item.id} draggable={!working} onDragStart={(event) => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', item.id); dragIndexRef.current = index; }} onDragEnter={(event) => { event.preventDefault(); const from = dragIndexRef.current; if (from !== null && from !== index) { setItems((current) => moveItem(current, from, index)); dragIndexRef.current = index; } }} onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; }} onDrop={(event) => { event.preventDefault(); const from = dragIndexRef.current; if (from !== null && from !== index) reorder(from, index); dragIndexRef.current = null; }} onDragEnd={() => { dragIndexRef.current = null; }}>
                  <span className={`fileIcon ${item.kind === 'pdf' ? 'pdfFileIcon' : ''}`} aria-hidden="true">{item.kind === 'pdf' ? '▤' : '▧'}</span>
                  <span className="fileName"><b>{item.file.name}</b><small>{formatBytes(item.file.size)} · {item.info}</small></span>
                  {maxFiles > 1 && <div className="reorderButtons" aria-label={`Reorder ${item.file.name}`}>
                    <button type="button" aria-label={`Move ${item.file.name} up`} disabled={index === 0 || working} onClick={() => reorder(index, index - 1)}>↑</button>
                    <button type="button" aria-label={`Move ${item.file.name} down`} disabled={index === items.length - 1 || working} onClick={() => reorder(index, index + 1)}>↓</button>
                  </div>}
                  <button type="button" className="remove" aria-label={`Remove ${item.file.name}`} disabled={working} onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}>×</button>
                </div>
              ))}
              {items.length > 1 && <p className="queueHint">Drag files to reorder, or use the arrow buttons. PDF pages stay in their original order.</p>}
            </div>
          )}

          {errors.length > 0 && <div className="pdfErrors" role="alert" aria-label="PDF processing errors">
            <b>{errors.length === 1 ? 'File issue' : `${errors.length} file issues`}</b>
            {errors.map((entry, index) => <p key={`${entry.name}-${index}`}><strong>{entry.name}:</strong> {entry.message}</p>)}
          </div>}

          {working && <div className="progress" aria-live="polite">
            <div><span>{progressMessage}</span><b>{progress}%</b></div>
            <div className="track" role="progressbar" aria-label="PDF processing progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><i style={{ width: `${progress}%` }} /></div>
          </div>}

          {outputs.length > 0 && <div className="fileList" aria-label="Generated PDF files">
            {outputs.map((output) => <div className="pdfOutputGroup" key={output.url}>
              <div className="fileRow">
                <span className="fileIcon pdfFileIcon" aria-hidden="true">✓</span>
                <span className="fileName"><b>{output.name}</b><small>{formatBytes(output.blob.size)} · {output.pageCount} {output.pageCount === 1 ? 'page' : 'pages'} · Verified PDF</small></span>
                <button type="button" className="download" aria-label={`Download ${output.name}`} onClick={() => download(output)}>↓</button>
              </div>
              <PdfPreview bytes={output.bytes} />
            </div>)}
          </div>}
          <div className="panelFoot"><span>🔒 Files stay on this device</span>{(items.length > 0 || outputs.length > 0) && <button className="startOver" onClick={reset} disabled={working}>Start over</button>}</div>
        </section>

        <aside className="panel options" aria-labelledby="pdf-settings-heading">
          <div className="panelTop"><h2 id="pdf-settings-heading">Settings</h2><span>PDF options</span></div>
          {(tool.id === 'images' || tool.id === 'combine') && <>
            <label className="fieldLabel" htmlFor="pdf-image-sizing">Image page size</label>
            <select id="pdf-image-sizing" className="format formatSelect" value={imageSizing} onChange={(event) => setImageSizing(event.target.value as 'a4' | 'fit')} disabled={working}>
              <option value="a4">A4 · fit image within page</option>
              <option value="fit">Fit page to image</option>
            </select>
          </>}
          {(tool.id === 'split' || tool.id === 'extract' || tool.id === 'rotate') && <>
            <label className="fieldLabel" htmlFor="pdf-page-range">{tool.id === 'rotate' ? 'Pages to rotate' : 'Page ranges'} <small>{tool.id === 'rotate' ? 'optional · blank rotates all' : 'required'}</small></label>
            <input id="pdf-page-range" className={`pdfTextInput ${rangeChecked && rangeError ? 'invalid' : rangeChecked && pageRange.trim() ? 'valid' : ''}`} value={pageRange} onChange={(event) => { setPageRange(event.target.value); setRangeChecked(false); }} onBlur={() => setRangeChecked(true)} placeholder={tool.id === 'rotate' ? 'All pages or 1, 3-5' : 'For example 1-3, 5'} disabled={working || !items.length} aria-invalid={rangeChecked && !!rangeError} aria-describedby={rangeChecked && rangeError ? 'pdf-range-error' : 'pdf-range-help'} />
            <p id="pdf-range-help" className="pdfHelp">{pageCount ? `This PDF has ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}. Page numbers start at 1.` : 'Add a PDF to see its page count.'}</p>
            {rangeChecked && rangeError && <p id="pdf-range-error" className="dimensionFeedback invalidText" role="alert">{rangeError}</p>}
            {tool.id === 'rotate' && <>
              <label className="fieldLabel" htmlFor="pdf-rotation">Rotation</label>
              <select id="pdf-rotation" className="format formatSelect" value={degrees} onChange={(event) => setDegrees(Number(event.target.value) as 90 | 180 | 270)} disabled={working}>
                <option value={90}>90° clockwise</option><option value={180}>180°</option><option value={270}>270° clockwise</option>
              </select>
            </>}
          </>}
          <div className="privacyNote"><span aria-hidden="true">✳</span><p><b>Private by design</b><br />Processing happens locally in your browser. Files are not uploaded.</p></div>
          {outputs.length === 0
            ? <button type="button" className="primary process" disabled={!items.length || isScanning || working} onClick={() => void process()}>
                {working ? 'Processing…' : isScanning ? 'Checking files…' : tool.id === 'merge' ? 'Merge PDFs' : tool.id === 'split' ? 'Split PDF' : tool.id === 'rotate' ? 'Rotate PDF' : tool.id === 'extract' ? 'Extract pages' : 'Create PDF'} <span aria-hidden="true">→</span>
              </button>
            : <button type="button" className="primary process" onClick={() => outputs.forEach(download)}>Download {outputs.length > 1 ? 'all PDFs' : 'PDF'} <span aria-hidden="true">↓</span></button>}
          {outputs.length > 1 && <p className="pdfHelp">Each split part is a separate verified PDF download.</p>}
          <div className="how"><h2>How it works</h2><p>{tool.id === 'merge' ? 'Arrange your PDF files, then merge them locally into one document.' : tool.id === 'images' ? 'Arrange your images and choose how they fit on PDF pages.' : tool.id === 'combine' ? 'Arrange PDFs and images together. Each PDF keeps its own page order.' : tool.id === 'split' ? 'Enter comma-separated page ranges. Each range becomes a separate PDF.' : tool.id === 'rotate' ? 'Rotate all pages or specify a page range. Original page sequence is preserved.' : 'Enter page numbers or ranges. The selected pages are copied in the order entered.'}</p></div>
        </aside>
      </div>
    </section>
  );
}
