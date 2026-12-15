export type PdfSeoInfo = {
  title: string; description: string; intro: string;
  steps: string[]; faqs: { question: string; answer: string }[];
};
export const pdfSeoContent: Record<string, PdfSeoInfo> = {
  merge: {
    title: 'Merge PDF Files Online | Free PDF Merger',
    description: 'Merge PDF files online for free with FilePilot. Combine multiple PDF documents into one, arrange their order and download your merged PDF. No signup required.',
    intro: 'Use FilePilot to merge PDF files online without installing software. Select multiple PDF documents, arrange them in the order you need, and download one combined PDF. Processing happens locally in your browser.',
    steps: ['Choose the PDF files you want to combine.', 'Arrange the files in the order they should appear.', 'Select the merge option and wait for processing to finish.', 'Download your combined PDF.'],
    faqs: [
      { question: 'Can I merge multiple PDF files into one?', answer: 'Yes. Select multiple PDF documents, arrange their order, and create one combined PDF.' },
      { question: 'Are my PDF files uploaded?', answer: 'No. FilePilot processes selected files locally in your browser; files are not sent to a FilePilot server.' },
      { question: 'Can I change the order before merging?', answer: 'Yes. Arrange the selected documents before starting the merge so the final PDF follows your preferred order.' }
    ]
  },
  images: {
    title: 'JPG to PDF & PNG to PDF Converter Online',
    description: 'Convert JPG to PDF or PNG to PDF online for free. Combine multiple JPG, PNG and WEBP images, arrange page order and create one PDF in your browser.',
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
    title: 'Split PDF Online | Free PDF Splitter',
    description: 'Split PDF files online for free by page numbers or ranges. Extract selected PDF pages into separate documents with this browser-based PDF splitter.',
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
    title: 'Extract PDF Pages Online | PDF Page Extractor',
    description: 'Extract selected pages from a PDF online by entering page numbers or ranges. Save the pages you need as a new PDF with private browser processing.',
    intro: 'Save only the pages you need from a larger PDF. Enter the page numbers or ranges to extract, and FilePilot creates a new PDF containing those selected pages.',
    steps: ['Choose the source PDF.', 'Enter the page numbers or ranges you want to keep.', 'Start extraction and wait for the result.', 'Download the new PDF containing your selected pages.'],
    faqs: [
      { question: 'Can I extract non-consecutive pages?', answer: 'Yes. Enter individual page numbers and ranges, such as 1, 4, 7-9.' },
      { question: 'Does extracting pages modify my original file?', answer: 'No. The tool creates a separate PDF output and leaves your source file unchanged.' },
      { question: 'Are my documents uploaded?', answer: 'No. The extraction runs locally in your browser.' }
    ]
  },
  compress: {
    title: 'Compress PDF Online & Reduce PDF File Size',
    description: 'Compress PDF files online and try to reduce PDF size with free browser-based optimization. Compare the original and output; file-size reductions depend on the PDF.',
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
    title: 'PDF to Text Converter: Extract Text Online',
    description: 'Convert PDF to text online by extracting selectable text from document pages. Copy or download the result as a TXT file with this free browser-based converter.',
    intro: 'Turn text-based PDF documents into reusable text. FilePilot reads selectable text from PDF pages and lets you copy or download the extracted result. Scanned image-only pages require OCR, which this tool does not currently provide.',
    steps: ['Select a text-based PDF document.', 'Start text extraction.', 'Review the extracted text page by page.', 'Copy the text or download it as a TXT file.'],
    faqs: [
      { question: 'Can this tool read scanned PDFs?', answer: 'No. The current PDF to Text tool extracts selectable text and does not include optical character recognition (OCR) for scanned image-only pages.' },
      { question: 'Can I download the extracted text?', answer: 'Yes. You can copy the extracted text or download it as a plain text file.' },
      { question: 'Are my PDF files sent to a server?', answer: 'No. Text extraction takes place locally in your browser.' }
    ]
  },
  'to-pdf': {
    title: 'Text to PDF Converter Online',
    description: 'Convert typed or pasted text to PDF online for free. Choose A4 or Letter page size, set the font size and download your document in your browser.',
    intro: 'Create a simple PDF document from text you type or paste. FilePilot automatically flows longer text across pages and supports English and Arabic text with its bundled font.',
    steps: ['Type or paste your text into the editor.', 'Choose A4 or Letter page size.', 'Set the font size for your document.', 'Create and download your PDF.'],
    faqs: [
      { question: 'Can I create a PDF from copied text?', answer: 'Yes. Paste text into the editor, choose page settings, and generate a PDF.' },
      { question: 'Does Text to PDF support Arabic?', answer: 'Yes. The bundled font supports Arabic and English text. Some less common characters outside the font may not be supported.' },
      { question: 'Can long text continue onto new pages?', answer: 'Yes. Long text automatically flows onto additional pages.' }
    ]
  }
};

