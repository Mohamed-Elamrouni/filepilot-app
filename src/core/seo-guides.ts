export type SeoGuide = {
  slug: string;
  title: string;
  description: string;
  intro: string;
  toolHref: string;
  toolLabel: string;
  sections: { heading: string; paragraphs: string[]; bullets?: string[] }[];
  steps: string[];
  faqs: { question: string; answer: string }[];
};

export const seoGuides: SeoGuide[] = [
  {
    slug: 'png-to-jpg',
    title: 'How to Convert PNG to JPG Online',
    description: 'Learn when to convert PNG images to JPG, what happens to transparency, and how to choose a useful quality setting with a free browser-based converter.',
    intro: 'PNG and JPG solve different problems. PNG is useful when you need lossless image data or transparent areas; JPG is widely accepted for photographs, forms and everyday uploads. This guide explains the trade-offs before you convert.',
    toolHref: '/image/png-to-jpg/',
    toolLabel: 'Convert PNG to JPG',
    sections: [
      { heading: 'When does PNG to JPG make sense?', paragraphs: [
        'Choose JPG when a website, application or online form specifically asks for a JPEG image, or when you are preparing a photograph for a service that does not accept PNG. JPG is supported almost everywhere and is designed for photographic images.',
        'Converting a PNG photograph to JPG can reduce its file size, but the result depends on the image and the quality setting. Graphics with sharp text, flat colors or fine edges may show compression artifacts more clearly than photographs.'
      ] },
      { heading: 'What happens to transparent areas?', paragraphs: [
        'JPG does not support transparency. If your PNG contains transparent pixels, those areas must be filled with a solid background during conversion. FilePilot uses a white background for transparent areas, so check the preview or output if the background matters.',
        'If you need a transparent logo, icon or product cut-out, keep the PNG instead of converting it to JPG. Changing the file extension does not preserve transparency in a JPEG.'
      ] },
      { heading: 'How to convert a PNG file', paragraphs: [
        'Use the converter when you need a ready-to-download JPEG without installing desktop software. The conversion runs in your browser, and you can select more than one PNG file in the same session.',
        'After conversion, compare the result with the original. If the image contains small text or detailed edges, use a higher quality setting. For a photo intended for a web upload, a lower setting may produce a smaller file, but inspect it before sharing.'
      ], bullets: ['Use PNG for transparency, screenshots and crisp interface graphics.', 'Use JPG for photographs and services that require JPEG.', 'Keep the original PNG if you may need to edit or reconvert it later.'] }
    ],
    steps: ['Open the PNG to JPG tool and choose one or more PNG files.', 'Choose a quality setting if you want to balance file size and appearance.', 'Convert the images, review the results, and download the JPG files.'],
    faqs: [
      { question: 'Does converting PNG to JPG reduce file size?', answer: 'It can, especially for photographs, but the result depends on the source image and quality setting. Always compare the output size.' },
      { question: 'Will a transparent PNG stay transparent as a JPG?', answer: 'No. JPG has no transparency channel. FilePilot fills transparent areas with white.' },
      { question: 'Can I convert multiple PNG files at once?', answer: 'Yes. Select multiple PNG images in the converter and process them in one session.' },
      { question: 'Does JPG conversion restore or improve image quality?', answer: 'No. JPG is a lossy format. It may discard detail, so keep the original PNG when quality or future editing matters.' }
    ]
  },
  {
    slug: 'jpg-to-png',
    title: 'How to Convert JPG to PNG Online',
    description: 'Find out why you might convert JPEG to PNG, whether quality improves, how file sizes change, and how to convert images in your browser.',
    intro: 'A JPG-to-PNG conversion changes the file format, not the detail already stored in the picture. Use this guide to decide whether PNG is the right output for your next editing, design or document task.',
    toolHref: '/image/jpg-to-png/',
    toolLabel: 'Convert JPG to PNG',
    sections: [
      { heading: 'Why convert a JPG to PNG?', paragraphs: [
        'PNG is useful when an application or workflow specifically requires PNG, or when you plan to continue editing an image in software that works well with lossless files. PNG can also store transparency, although converting an ordinary JPG does not create transparent areas automatically.',
        'JPG is usually efficient for photographs. PNG files can be noticeably larger because PNG uses lossless compression and is often better suited to screenshots, diagrams, text-heavy graphics and images with flat colors.'
      ] },
      { heading: 'Will a PNG look better than the original JPG?', paragraphs: [
        'No conversion can recover detail that was discarded when the image was originally saved as a lossy JPEG. Saving that JPG as PNG prevents another lossy JPEG encoding step, but it does not reverse earlier compression.',
        'If your goal is a smaller photograph, converting JPG to PNG is usually the wrong direction. Keep the JPG or consider a suitable modern web format instead. If your goal is compatibility with an app that requires PNG, the conversion is reasonable.'
      ] },
      { heading: 'Convert JPEG files in your browser', paragraphs: [
        'FilePilot accepts JPG and JPEG images and creates PNG outputs directly in your browser. You can choose multiple images, convert them together, and download the resulting files without sending the source images to FilePilot for processing.',
        'Check the output before replacing your original. PNG may take more storage space, and the source JPEG should be kept if you need the smallest copy for email, uploads or websites.'
      ], bullets: ['Choose PNG for lossless saving after conversion and broad editing compatibility.', 'Do not expect a JPG-to-PNG conversion to restore lost detail.', 'Keep JPG for many photographs when file size is important.'] }
    ],
    steps: ['Open the JPG to PNG converter and select JPG or JPEG images.', 'Start the conversion; FilePilot creates PNG files in your browser.', 'Review the files and download the PNG outputs.'],
    faqs: [
      { question: 'Does JPG to PNG improve quality?', answer: 'No. PNG output does not restore detail already lost in the original JPEG. It only avoids another lossy JPEG encoding step.' },
      { question: 'Will the PNG file be larger?', answer: 'Often, especially for photographs. Actual output size depends on the image.' },
      { question: 'Does converting JPG to PNG add transparency?', answer: 'No. A normal JPG has no transparency information, so conversion does not create transparent areas.' },
      { question: 'Can I convert several JPG images at once?', answer: 'Yes. Select multiple JPG or JPEG images and process them in one session.' }
    ]
  },
  {
    slug: 'avif-to-jpg',
    title: 'How to Convert AVIF to JPG Online',
    description: 'Learn why AVIF images may need to be converted to JPG, what quality and transparency changes to expect, and how to convert AVIF files in your browser.',
    intro: 'AVIF can produce compact images for modern websites, but some older apps, upload forms and workflows still expect JPG. Converting AVIF to JPEG can improve compatibility when you need a format that is widely accepted.',
    toolHref: '/image/avif-to-jpg/',
    toolLabel: 'Convert AVIF to JPG',
    sections: [
      { heading: 'Why change AVIF to JPG?', paragraphs: [
        'AVIF is a modern image format designed for efficient compression. It can be a good choice for supported browsers and websites, but older software and some upload services may not recognize it. JPG remains one of the most widely supported image formats.',
        'Convert only when the destination requires JPG or cannot read AVIF. If your website supports AVIF, keeping the original may preserve the file-size advantage. A JPG copy is useful as a compatibility version, not automatically a better master image.'
      ] },
      { heading: 'What changes during conversion?', paragraphs: [
        'JPG uses lossy compression and does not support transparency. A converted image may therefore differ slightly from the AVIF source, and transparent areas cannot remain transparent in a JPG. Review the result before using it for a design or product image.',
        'AVIF decoding depends on the browser and device. FilePilot accepts AVIF files in its image tools, but a browser without a compatible decoder may fail to open a particular AVIF file. Try a current browser if the image cannot be read.'
      ] },
      { heading: 'Convert AVIF to JPG with FilePilot', paragraphs: [
        'The image format converter accepts AVIF and lets you choose JPG as the output. Select one or more files, choose JPG, then convert and download the results. The batch converter can handle a group of images in one session, subject to its current 30-image limit.',
        'Keep the AVIF original if you may need the smallest web version later. For photographs, inspect fine detail and gradients at normal viewing size before deciding which format to keep.'
      ], bullets: ['Keep AVIF when the destination supports it and file size matters.', 'Use JPG when compatibility is more important than the AVIF size advantage.', 'Keep an original copy before converting or editing.'] }
    ],
    steps: ['Open FilePilot Image Format Converter and select your AVIF image or images.', 'Choose JPG as the output format.', 'Convert, inspect the result, and download the JPG files.'],
    faqs: [
      { question: 'Can I convert AVIF to JPG for free?', answer: 'Yes. FilePilot provides a browser-based image converter with AVIF input and JPG output.' },
      { question: 'Will AVIF to JPG reduce the file size?', answer: 'Not necessarily. JPG output size depends on the source image and encoding settings. Compare the actual result.' },
      { question: 'Does JPG keep AVIF transparency?', answer: 'No. JPG does not support transparency, so transparent areas need a solid background.' },
      { question: 'Why will my browser not open an AVIF file?', answer: 'AVIF decoding depends on browser and device support. Try an up-to-date browser if the file cannot be decoded.' }
    ]
  },
  {
    slug: 'reduce-pdf-size',
    title: 'How to Reduce PDF File Size',
    description: 'Practical ways to make a PDF smaller, what lossless PDF optimization can and cannot do, and how to check the result before sharing.',
    intro: 'A large PDF can be difficult to email, upload or store. The right way to reduce its size depends on what is making the file large: embedded images, fonts, scanned pages, duplicated objects or document structure.',
    toolHref: '/pdf/compress/',
    toolLabel: 'Try FilePilot PDF compression',
    sections: [
      { heading: 'Start by checking what makes the PDF large', paragraphs: [
        'Image-heavy documents and scanned pages can be large because they contain many pixels. Other PDFs are already optimized, mostly text and vector graphics, or contain streams that cannot be reduced much without changing their contents.',
        'If only a few pages are needed, extracting those pages or splitting the document may create a smaller file to send. This does not make the original document smaller; it creates a separate file containing fewer pages.'
      ] },
      { heading: 'What FilePilot PDF compression does', paragraphs: [
        'FilePilot uses lossless PDF structural optimization. It can compress eligible streams, organize PDF objects and remove unreferenced objects without intentionally reducing the resolution of page images. This approach aims to preserve the document content rather than aggressively degrade images.',
        'Lossless optimization cannot guarantee a smaller output. A PDF that is already optimized may remain almost the same size, and some files can become larger after being rewritten. FilePilot compares the original and output sizes so you can decide whether the result is useful.'
      ] },
      { heading: 'Other practical ways to make a PDF easier to share', paragraphs: [
        'Remove pages that are not required, or create a separate extract containing only the pages the recipient needs. If you are creating a PDF from images, resize or compress those images before placing them into the document. Keep a high-quality original when print quality or archival use matters.',
        'Be careful with online services that promise a dramatic size reduction without explaining whether they downsample images or change quality. For important documents, compare page appearance, selectable text and layout before replacing the original.'
      ], bullets: ['Use PDF compression to try lossless structural optimization.', 'Extract or split pages when the recipient needs only part of a document.', 'Optimize source images before creating a new image-based PDF.', 'Keep a copy of the original until the output has been checked.'] }
    ],
    steps: ['Choose a PDF up to 50 MB in FilePilot PDF Compress.', 'Select a compression level and run the optimizer.', 'Compare the original and output sizes; download the optimized file only if it meets your needs.'],
    faqs: [
      { question: 'Why did my compressed PDF get larger?', answer: 'Some PDFs are already optimized or contain data that cannot be reduced by lossless rewriting. Rebuilding the file can add structural overhead, so the output may be larger.' },
      { question: 'Does FilePilot reduce image quality in a PDF?', answer: 'The current compressor performs lossless structural optimization and does not intentionally downsample page images.' },
      { question: 'Can I make a PDF smaller by removing pages?', answer: 'Yes. Extracting only the pages you need creates a smaller separate document, while the original remains unchanged.' },
      { question: 'What is the maximum PDF size?', answer: 'The current FilePilot PDF tools accept one PDF up to 50 MB to protect browser memory.' }
    ]
  },
  {
    slug: 'png-to-pdf',
    title: 'How to Convert PNG to PDF Online',
    description: 'Turn one or more PNG images into a PDF, arrange the page order, choose page fitting, and download a document created in your browser.',
    intro: 'A PNG image is useful on its own, but many forms, applications and document workflows ask for a PDF. Converting PNG files to PDF places images into a document that is easier to share, print and submit.',
    toolHref: '/pdf/images/',
    toolLabel: 'Convert images to PDF',
    sections: [
      { heading: 'When should you convert PNG to PDF?', paragraphs: [
        'Use PNG to PDF when you need to submit a screenshot, diagram, scanned image or graphic as a document. PDF is widely accepted for applications, email attachments and printing, while PNG remains a convenient source format for individual images.',
        'If you have several images, putting them into one PDF can make the pages easier to review and keep together. Check the order before creating the document, especially when the images represent steps, receipts or pages of a form.'
      ] },
      { heading: 'Choose page fitting and image order', paragraphs: [
        'An image can be placed on a PDF page at its original proportions, fitted within the page, or arranged according to the options offered by the converter. The right choice depends on whether you want the whole image visible or want it to fill more of the page.',
        'Wide screenshots and tall phone images have different proportions from standard paper sizes. Preview the result where possible and make sure important edges, labels and small text remain visible after fitting.'
      ] },
      { heading: 'Prepare PNG files before converting', paragraphs: [
        'Crop unnecessary borders and rotate images upright before making the PDF. If an image is extremely large, resizing it to a sensible pixel dimension can reduce the amount of image data embedded in the document. Keep an original copy if you may need the full-resolution image later.',
        'FilePilot accepts JPG, PNG and WEBP images in its Images to PDF tool. Select the images, arrange them in the intended order, choose the page fitting option and create the PDF locally in your browser.'
      ], bullets: ['Use one PDF for a set of related images or document pages.', 'Arrange files in reading order before creating the PDF.', 'Check small text and image edges after fitting to the page.', 'Keep the original PNG files as a backup.'] }
    ],
    steps: ['Open FilePilot Images to PDF and select your PNG files.', 'Arrange the images in the order they should appear in the PDF.', 'Choose the page fitting option and create the PDF.', 'Review the pages and download the finished document.'],
    faqs: [
      { question: 'Can I convert multiple PNG images into one PDF?', answer: 'Yes. Select multiple PNG images, arrange their order and create one PDF document.' },
      { question: 'Will the PDF keep the original image quality?', answer: 'The PDF embeds the selected images, but the final appearance depends on the page fitting and the source image dimensions. Review the output before sharing.' },
      { question: 'Can I change the order of PNG images?', answer: 'Yes. Arrange the images in the intended page order before creating the PDF.' },
      { question: 'Can I combine PNG, JPG and WEBP images in one PDF?', answer: 'FilePilot Images to PDF accepts JPG, PNG and WEBP images, so you can combine supported image formats in one document.' }
    ]
  },
  {
    slug: 'pdf-to-text',
    title: 'How to Convert PDF to Text',
    description: 'Extract selectable text from a PDF, copy or download it as a TXT file, and understand why scanned PDFs need OCR.',
    intro: 'A PDF may contain selectable text, scanned page images, or a mixture of both. The method you need depends on how the document was created. This guide explains the difference and how to extract text from supported PDFs.',
    toolHref: '/pdf/to-text/',
    toolLabel: 'Convert PDF to text',
    sections: [
      { heading: 'Selectable text and scanned PDFs are different', paragraphs: [
        'A text-based PDF stores characters that a reader can select, search and copy. A scanned PDF may contain only pictures of pages. Although both look like documents on screen, extracting text from them requires different technology.',
        'FilePilot reads selectable text from PDF pages. It does not currently include optical character recognition (OCR), so a scanned page that contains only an image may produce no extracted text. OCR software is needed to recognize characters in page images.'
      ] },
      { heading: 'How to extract text from a PDF', paragraphs: [
        'Choose the PDF, start extraction and review the result page by page. You can copy the extracted text or download it as a plain TXT file. The source PDF is not changed.',
        'PDF text order can vary when a page uses multiple columns, unusual reading order, tables or complex layouts. Review the extracted text and correct formatting before using it in another document or dataset.'
      ] },
      { heading: 'When should you use OCR?', paragraphs: [
        'Use OCR when the PDF was created by scanning paper, photographing pages or embedding page images without a text layer. OCR attempts to recognize letters from pixels, but accuracy can vary with image quality, skew, handwriting, language and layout.',
        'For important legal, academic or business documents, compare OCR output with the original page. Names, numbers, punctuation and tables deserve particular attention.'
      ], bullets: ['Try direct extraction first when text can be selected in the PDF viewer.', 'Use OCR for image-only scanned pages.', 'Check reading order and tables after extraction.', 'Keep the original PDF as the reference copy.'] }
    ],
    steps: ['Open PDF to Text and choose a text-based PDF up to 50 MB.', 'Start extraction and review the text shown page by page.', 'Copy the text or download the TXT file, then check its reading order.'],
    faqs: [
      { question: 'Can FilePilot convert a scanned PDF to text?', answer: 'Not currently. The tool extracts selectable text and does not include OCR for scanned image-only pages.' },
      { question: 'Why is the extracted text empty?', answer: 'The PDF may contain page images rather than selectable text, or its text layer may be missing or encoded unusually. A scanned document generally needs OCR.' },
      { question: 'Can I download the extracted text?', answer: 'Yes. You can copy the extracted text or download it as a plain text file.' },
      { question: 'Does extracting text change the original PDF?', answer: 'No. FilePilot reads the PDF and creates a separate text result; the original file remains unchanged.' }
    ]
  }
];
