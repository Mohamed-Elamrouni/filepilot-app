export type PdfToolId = 'merge' | 'images' | 'combine' | 'split' | 'rotate' | 'extract' | 'compress' | 'resize' | 'to-text' | 'to-pdf';

export type PdfTool = {
  id: PdfToolId;
  name: string;
  desc: string;
  icon: string;
  tag: string;
};

export const pdfTools: PdfTool[] = [
  { id: 'merge', name: 'Merge PDF', desc: 'Combine PDF files in the order you choose.', icon: '⇄', tag: 'PDF' },
  { id: 'images', name: 'Images to PDF', desc: 'Turn ordered JPG, PNG, or WEBP images into a PDF.', icon: '▧', tag: 'PDF' },
  { id: 'combine', name: 'Combine Images & PDFs', desc: 'Arrange images and PDF documents into one file.', icon: '▤', tag: 'PDF' },
  { id: 'split', name: 'Split PDF', desc: 'Create separate PDF files from selected page ranges.', icon: '⤓', tag: 'PDF' },
  { id: 'rotate', name: 'Rotate PDF', desc: 'Rotate all pages or selected pages by 90°, 180°, or 270°.', icon: '⟳', tag: 'PDF' },
  { id: 'extract', name: 'Extract PDF Pages', desc: 'Save selected pages as a new PDF.', icon: '▣', tag: 'PDF' },
  { id: 'compress', name: 'Compress PDF', desc: 'Make a PDF smaller and compare actual sizes.', icon: 'ZIP', tag: 'PDF' },
  { id: 'resize', name: 'Resize PDF', desc: 'Change pages to a standard paper size.', icon: 'A4', tag: 'PDF' },
  { id: 'to-text', name: 'PDF to Text', desc: 'Copy or download text from a PDF.', icon: 'TXT', tag: 'PDF' },
  { id: 'to-pdf', name: 'Text to PDF', desc: 'Turn typed text into a paginated PDF.', icon: 'PDF', tag: 'PDF' },
];

export type PdfInput = {
  name: string;
  kind: 'pdf' | 'image';
  mimeType: string;
  bytes: ArrayBuffer;
};

export type PdfOperation =
  | { kind: 'merge'; inputs: PdfInput[]; imageSizing: 'a4' | 'fit' }
  | { kind: 'images'; inputs: PdfInput[]; imageSizing: 'a4' | 'fit' }
  | { kind: 'combine'; inputs: PdfInput[]; imageSizing: 'a4' | 'fit' }
  | { kind: 'split'; input: PdfInput; pageGroups: number[][] }
  | { kind: 'extract'; input: PdfInput; pageGroups: number[][] }
  | { kind: 'rotate'; input: PdfInput; pageIndices?: number[]; degrees: 90 | 180 | 270 };

export type PdfOutput = {
  name: string;
  bytes: ArrayBuffer;
  pageCount: number;
};

export type PdfWorkerRequest = { operation: PdfOperation };
export type PdfWorkerResponse =
  | { progress: number; message: string }
  | { outputs: PdfOutput[] }
  | { error: string };

export type PdfAdvancedOperation =
  | { kind: 'compress'; input: PdfInput; level: 'low' | 'medium' | 'high' }
  | { kind: 'resize'; input: PdfInput; pageSize: 'A4' | 'A3' | 'A5' | 'Letter' | 'Legal'; orientation: 'portrait' | 'landscape' }
  | { kind: 'text-to-pdf'; text: string; pageSize: 'A4' | 'Letter'; fontSize: number };

export type PdfAdvancedRequest = { operation: PdfAdvancedOperation };
export type PdfAdvancedResponse =
  | { progress: number; message: string }
  | { output: PdfOutput; originalSize?: number; compressionLevel?: 'low' | 'medium' | 'high' }
  | { error: string };
