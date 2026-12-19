import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pdfTools } from './src/core/pdf/types.ts';
import { pdfSeoContent } from './src/core/pdf/seo-content.ts';
import { imageSeoContent } from './src/core/image/seo-content.ts';
import { seoGuides } from './src/core/seo-guides.ts';

const siteUrl = 'https://filepilot-app.filepilot.workers.dev';

const legalPages = [
  {
    slug: 'about',
    title: 'About FilePilot',
    description: 'Discover FilePilot: free browser-based tools for compressing, converting and organizing PDF files and images, with practical guides and local file processing.',
    body: '<p>FilePilot is a browser-first collection of free tools for everyday PDF and image tasks. It is designed for people who need to prepare a document or image quickly, without installing desktop software or creating an account.</p>' +
      '<h2>PDF and image tools</h2><p>PDF tools help you merge documents, combine PDFs with supported images, split files, extract or rotate pages, resize page dimensions, optimize PDF structure, extract selectable text and create a PDF from typed text. Image tools help you compress, resize, crop, rotate and convert JPG, PNG, WEBP, GIF and AVIF files to supported output formats.</p>' +
      '<h2>How FilePilot handles files</h2><p>Selected files are processed locally in your browser. FilePilot does not upload source files to its servers for processing. Your browser still needs enough memory and support for the selected file format, and the current PDF file limit is 50 MB.</p>' +
      '<h2>Practical help</h2><p>FilePilot also publishes step-by-step guides explaining format differences, transparency, PDF optimization and text extraction so you can choose the right operation before changing an original file.</p>' +
      '<h2>Feedback and support</h2><p>For bug reports, suggestions or questions about the project, visit the <a href="https://github.com/Mohamed-Elamrouni/filepilot-app/issues">FilePilot project issue page</a>.</p>'
  },
  {
    slug: 'privacy',
    title: 'Privacy Policy',
    description: 'Read how FilePilot handles privacy. Selected PDF and image files are processed locally in your browser and are not uploaded for processing.',
    body: '<p>FilePilot is designed to process selected PDF and image files locally in your browser. The tools do not upload your source documents or images to FilePilot servers for processing.</p>' +
      '<h2>Files you select</h2><p>Files are read by your browser so the requested operation can be performed on your device. Output files are created in your browser and downloaded when you choose. FilePilot does not receive or store the contents of your selected source files through these tools.</p>' +
      '<h2>Analytics</h2><p>FilePilot uses Google Analytics 4, a web analytics service provided by Google, to understand website traffic and improve the site. Google Analytics may use cookies or similar technologies to collect information such as pages viewed, approximate location, device and browser information, and interactions with the website. This information is processed by Google under its applicable terms and privacy policy. You can limit cookies through your browser settings and learn more at <a href="https://policies.google.com/privacy">Google Privacy Policy</a>.</p>' +
      '<h2>Technical information</h2><p>When you visit a website, the hosting and network providers involved in delivering and protecting it may process basic technical request information, such as IP address, browser details, timestamps and security events. This is separate from the contents of files you process with FilePilot.</p>' +
      '<h2>Accounts and payments</h2><p>The current FilePilot tools do not require you to create an account or provide payment information to use them.</p>' +
      '<h2>Changes to this policy</h2><p>This policy may be updated as the website changes. The current version will be published on this page.</p>' +
      '<p>For privacy questions, contact the project through the <a href="https://github.com/Mohamed-Elamrouni/filepilot-app/issues">FilePilot issue page</a>.</p>'
  },
  {
    slug: 'terms',
    title: 'Terms of Use',
    description: 'Review the terms and limitations for using FilePilot free online PDF and image tools, including file handling, browser support and generated results.',
    body: '<p>By using FilePilot, you agree to use the website and its tools lawfully and responsibly.</p>' +
      '<h2>Use of the tools</h2><p>FilePilot provides browser-based utilities for PDF and image processing. You are responsible for ensuring that you have the right to use the files you select and that your use complies with applicable laws.</p>' +
      '<h2>Results and limitations</h2><p>Processing results depend on the source files, browser capabilities and selected settings. Some operations may not reduce file size or preserve every feature of the original document. Review important outputs before relying on them.</p>' +
      '<h2>Availability</h2><p>The website is provided free of charge in its current form. Features, supported formats and limits may change. We do not guarantee uninterrupted availability or that every file will be processed successfully.</p>' +
      '<h2>Limitation of responsibility</h2><p>To the extent permitted by law, FilePilot is provided without warranties. You remain responsible for keeping backup copies of important files and checking generated outputs.</p>' +
      '<h2>Changes to these terms</h2><p>These terms may be updated as the website evolves. Continued use after an update means you accept the revised terms.</p>' +
      '<p>Questions about these terms can be raised through the <a href="https://github.com/Mohamed-Elamrouni/filepilot-app/issues">FilePilot issue page</a>.</p>'
  }
];
const legalNav = '<nav class="seoLegalLinks" aria-label="Legal and project information">' +
  '<a href="/about/">About</a><a href="/privacy/">Privacy Policy</a><a href="/terms/">Terms of Use</a></nav>';

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]!);
}

function replaceMeta(html: string, selector: string, content: string) {
  const escaped = escapeHtml(content);
  const pattern = new RegExp('<meta\\s+([^>]*' + selector + '[^>]*)>', 'i');
  if (pattern.test(html)) {
    return html.replace(pattern, (_match, attributes: string) => {
      const updated = /\bcontent="[^"]*"/i.test(attributes)
        ? attributes.replace(/\bcontent="[^"]*"/i, 'content="' + escaped + '"')
        : attributes + ' content="' + escaped + '"';
      return '<meta ' + updated + '>';
    });
  }
  return html.replace('</head>', '<meta ' + selector + ' content="' + escaped + '"/>\n</head>');
}

function pdfSeoStaticPages(): Plugin {
  let outputDirectory = 'dist';
  return {
    name: 'filepilot-pdf-seo-static-pages',
    apply: 'build',
    configResolved(config) {
      outputDirectory = resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      const template = await readFile(resolve(outputDirectory, 'index.html'), 'utf8');
      const pdfHomeLinks = pdfTools.map((tool) =>
        '<a href="/pdf/' + tool.id + '/">' + escapeHtml(tool.name) + '</a>'
      ).join('');
      const imageHomeLinks = Object.entries(imageSeoContent).map(([slug, info]) =>
        '<a href="/image/' + slug + '/">' + escapeHtml(info.name) + '</a>'
      ).join('');
      const guideHomeLinks = seoGuides.map((guide) => '<a href="/guides/' + guide.slug + '/">' + escapeHtml(guide.title) + '</a>').join('');
      const homepageBody = '<main class="seoLanding"><header><p class="seoEyebrow">YOUR FILES, HANDLED.</p>' +
        '<h1>Free PDF and Image Tools Online</h1>' +
        '<p class="seoLead">Resize and compress images, convert JPG, PNG, WEBP and AVIF files, merge and split PDF documents, extract PDF pages, and convert PDF to text. FilePilot processes supported files in your browser for free, with no account or software installation required.</p></header>' +
        '<section><h2>What can you do with FilePilot?</h2><p>Choose a task and work with your own files directly in the browser. Merge PDF files, split PDF pages, reduce PDF file size with structural optimization, rotate or extract PDF pages, and convert PDF to text. Resize images, compress images, convert WEBP to JPG, PNG to JPG or JPG to PNG, and process multiple images in a batch.</p>' +
        '<p>Start with a specific task: <a href="/pdf/merge/">merge PDF files</a>, <a href="/pdf/compress/">try PDF compression</a>, <a href="/image/compress/">compress images</a>, <a href="/image/avif-to-jpg/">convert AVIF to JPG</a>, or <a href="/pdf/images/">turn images into a PDF</a>.</p></section>' +
        '<section><h2>Free PDF tools</h2><p>Prepare documents for sharing, printing and organizing. Merge several PDFs into one file, split a document into page groups, extract only the pages you need, rotate pages, resize page dimensions, or create a PDF from text. The PDF-to-text tool extracts selectable text; it does not perform OCR on scanned pages.</p>' +
        '<nav class="pdfIndexLinks" aria-label="All PDF tools">' + pdfHomeLinks + '</nav></section>' +
        '<section><h2>Free image tools</h2><p>Use the free image resizer to resize images online, or compress images for websites, email and sharing. Convert and prepare images for forms, websites, documents and everyday sharing. JPG is widely accepted for photographs, PNG is useful when transparency or crisp graphics matter, and WEBP is a modern web format. AVIF can be efficient, but some older upload forms and applications still require JPG.</p>' +
        '<p>When changing formats, check the result: JPG does not preserve transparency, and converting a JPG to PNG cannot restore detail already lost through JPEG compression. Image compression results also depend on the source image and quality setting.</p>' +
        '<nav class="pdfIndexLinks" aria-label="All image tools">' + imageHomeLinks + '</nav></section>' +
        '<section><h2>File help guides</h2><p>Read practical explanations before converting or changing a file. The guides cover format compatibility, transparency, PDF size reduction, image-to-PDF workflows and extracting text from PDFs.</p><nav class="pdfIndexLinks" aria-label="File help guides">' + guideHomeLinks + '</nav></section>' +
        '<section><h2>Private processing in your browser</h2><p>FilePilot processes selected PDF and image files locally in your browser; source files are not uploaded to FilePilot for processing. Your browser must support the selected format and have enough available memory. The current PDF file limit is 50 MB, and some operations may not make a file smaller or preserve every document feature. Always review the downloaded result and keep your original when it matters.</p></section>' +
        '<p class="seoPrivacy">Free browser-based file tools with no account required. See the <a href="/about/">About FilePilot</a>, <a href="/privacy/">Privacy Policy</a> and <a href="/terms/">Terms of Use</a> pages for more information.</p>' + legalNav + '</main>';
      let homepage = template.replace('<div id="root"></div>', '<div id="root"><div id="app"></div>' + homepageBody + '</div>');
      const homeSchema = {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'FilePilot',
        url: siteUrl + '/',
        description: 'Free online PDF and image tools with private browser-based processing.',
      };
      homepage = homepage.replace('</head>', '<script type="application/ld+json">' +
        JSON.stringify(homeSchema).replace(/</g, '\\u003c') +
        '</script>\n</head>');
      await writeFile(resolve(outputDirectory, 'index.html'), homepage, 'utf8');
      for (const legalPage of legalPages) {
        const canonical = siteUrl + '/' + legalPage.slug + '/';
        let page = template.replace('<div id="root"></div>', '<div id="root"><main class="seoLanding"><header><p class="seoEyebrow">FILEPILOT INFORMATION</p><h1>' +
          escapeHtml(legalPage.title) + '</h1><p class="seoLead">' + escapeHtml(legalPage.description) + '</p></header><section>' +
          legalPage.body + '</section>' + legalNav + '</main></div>');
        page = page.replace(/<title>[\s\S]*?<\/title>/i, '<title>' + escapeHtml(legalPage.title) + ' | FilePilot</title>');
        page = replaceMeta(page, 'name="description"', legalPage.description);
        page = replaceMeta(page, 'property="og:title"', legalPage.title + ' | FilePilot');
        page = replaceMeta(page, 'property="og:description"', legalPage.description);
        page = page.replace(/<link\s+rel="canonical"[^>]*>/i, '<link rel="canonical" href="' + canonical + '"/>');
        page = page.replace(/\s*<script type="module"[^>]*><\/script>/i, '');
        page = page.replace(/\s*<link rel="modulepreload"[^>]*>/gi, '');
        const structuredData = {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: legalPage.title,
          description: legalPage.description,
          url: canonical,
        };
        page = page.replace('</head>', '<script type="application/ld+json">' +
          JSON.stringify(structuredData).replace(/</g, '\\u003c') +
          '</script>\n</head>');
        const destination = resolve(outputDirectory, legalPage.slug);
        await mkdir(destination, { recursive: true });
        await writeFile(resolve(destination, 'index.html'), page, 'utf8');
      }
      for (const tool of pdfTools) {
        const info = pdfSeoContent[tool.id];
        if (!info) continue;
        const canonical = siteUrl + '/pdf/' + tool.id + '/';
        const title = info.title + ' | FilePilot';
        const faqHtml = info.faqs.map((faq) =>
          '<details><summary>' + escapeHtml(faq.question) + '</summary><p>' + escapeHtml(faq.answer) + '</p></details>'
        ).join('');
        const stepsHtml = info.steps.map((step) => '<li>' + escapeHtml(step) + '</li>').join('');
        const toolLinks = pdfTools.map((item) =>
          '<a href="/pdf/' + item.id + '/">' + escapeHtml(item.name) + '</a>'
        ).join('');
        const relatedGuideSlugs: Record<string, string[]> = { compress: ['reduce-pdf-size'], 'to-text': ['pdf-to-text'], images: ['png-to-pdf'] };
        const relatedGuideLinks = (relatedGuideSlugs[tool.id] ?? []).map((slug) => {
          const guide = seoGuides.find((item) => item.slug === slug);
          return guide ? '<a href="/guides/' + guide.slug + '/">' + escapeHtml(guide.title) + '</a>' : '';
        }).join('');
        const body = '<main class="seoLanding"><nav aria-label="Breadcrumb"><a href="/">FilePilot home</a> / ' + escapeHtml(tool.name) + '</nav>' +
          '<header><p class="seoEyebrow">FREE ONLINE PDF TOOL</p><h1>' + escapeHtml(info.title) + '</h1><p class="seoLead">' + escapeHtml(info.intro) + '</p>' +
          '<a class="seoLaunch" href="#app">Open ' + escapeHtml(tool.name) + ' tool</a></header>' +
          '<section><h2>How to use ' + escapeHtml(tool.name) + '</h2><ol>' + stepsHtml + '</ol></section>' +
          '<section><h2>Frequently asked questions</h2><div class="seoFaqs">' + faqHtml + '</div></section>' +
          (relatedGuideLinks ? '<section><h2>Helpful guides</h2><nav class="pdfIndexLinks" aria-label="Helpful guides">' + relatedGuideLinks + '</nav></section>' : '') +
          '<section><h2>More free PDF tools</h2><nav class="pdfIndexLinks" aria-label="More PDF tools">' + toolLinks + '</nav></section>' +
          '<p class="seoPrivacy">Your selected files are processed locally in your browser. FilePilot does not upload or store your source documents.</p>' +
          '<div id="app" class="seoAppAnchor"></div>' + legalNav + '</main>';
        let page = template.replace('<div id="root"></div>', '<div id="root">' + body + '</div>');
        page = page.replace(/<title>[\s\S]*?<\/title>/i, '<title>' + escapeHtml(title) + '</title>');
        page = replaceMeta(page, 'name="description"', info.description);
        page = replaceMeta(page, 'property="og:title"', title);
        page = replaceMeta(page, 'property="og:description"', info.description);
        page = page.replace(/<link\s+rel="canonical"[^>]*>/i, '<link rel="canonical" href="' + canonical + '"/>');
        const structuredData = {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'FilePilot ' + tool.name,
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'Any',
          description: info.description,
          url: canonical,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        };
        page = page.replace('</head>', '<script type="application/ld+json">' +
          JSON.stringify(structuredData).replace(/</g, '\\u003c') +
          '</script>\n</head>');
        const destination = resolve(outputDirectory, 'pdf', tool.id);
        await mkdir(destination, { recursive: true });
        await writeFile(resolve(destination, 'index.html'), page, 'utf8');
      }
      for (const [slug, info] of Object.entries(imageSeoContent)) {
        const canonical = siteUrl + '/image/' + slug + '/';
        const title = info.title + ' | FilePilot';
        const faqHtml = info.faqs.map((faq) =>
          '<details><summary>' + escapeHtml(faq.question) + '</summary><p>' + escapeHtml(faq.answer) + '</p></details>'
        ).join('');
        const stepsHtml = info.steps.map((step) => '<li>' + escapeHtml(step) + '</li>').join('');
        const toolLinks = Object.entries(imageSeoContent).map(([itemSlug, item]) =>
          '<a href="/image/' + itemSlug + '/">' + escapeHtml(item.name) + '</a>'
        ).join('');
        const relatedGuideSlugs: Record<string, string[]> = { 'png-to-jpg': ['png-to-jpg'], 'jpg-to-png': ['jpg-to-png'], 'image-converter': ['avif-to-jpg'], 'batch-converter': ['avif-to-jpg'], 'avif-to-jpg': ['avif-to-jpg'] };
        const relatedGuideLinks = (relatedGuideSlugs[slug] ?? []).map((guideSlug) => {
          const guide = seoGuides.find((item) => item.slug === guideSlug);
          return guide ? '<a href="/guides/' + guide.slug + '/">' + escapeHtml(guide.title) + '</a>' : '';
        }).join('');
        const body = '<main class="seoLanding"><nav aria-label="Breadcrumb"><a href="/">FilePilot home</a> / ' + escapeHtml(info.name) + '</nav>' +
          '<header><p class="seoEyebrow">FREE ONLINE IMAGE TOOL</p><h1>' + escapeHtml(info.title) + '</h1><p class="seoLead">' + escapeHtml(info.intro) + '</p>' +
          '<a class="seoLaunch" href="#app">Open ' + escapeHtml(info.name) + ' tool</a></header>' +
          '<section><h2>How to use ' + escapeHtml(info.name) + '</h2><ol>' + stepsHtml + '</ol></section>' +
          '<section><h2>Frequently asked questions</h2><div class="seoFaqs">' + faqHtml + '</div></section>' +
          (relatedGuideLinks ? '<section><h2>Helpful guides</h2><nav class="pdfIndexLinks" aria-label="Helpful guides">' + relatedGuideLinks + '</nav></section>' : '') +
          '<section><h2>More free image tools</h2><nav class="pdfIndexLinks" aria-label="More image tools">' + toolLinks + '</nav></section>' +
          '<p class="seoPrivacy">Your selected images are processed locally in your browser. FilePilot does not upload or store your source files.</p>' +
          '<div id="app" class="seoAppAnchor"></div>' + legalNav + '</main>';
        let page = template.replace('<div id="root"></div>', '<div id="root">' + body + '</div>');
        page = page.replace(/<title>[\s\S]*?<\/title>/i, '<title>' + escapeHtml(title) + '</title>');
        page = replaceMeta(page, 'name="description"', info.description);
        page = replaceMeta(page, 'property="og:title"', title);
        page = replaceMeta(page, 'property="og:description"', info.description);
        page = page.replace(/<link\s+rel="canonical"[^>]*>/i, '<link rel="canonical" href="' + canonical + '"/>');
        const structuredData = {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'FilePilot ' + info.name,
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'Any',
          description: info.description,
          url: canonical,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        };
        page = page.replace('</head>', '<script type="application/ld+json">' +
          JSON.stringify(structuredData).replace(/</g, '\\u003c') +
          '</script>\n</head>');
        const destination = resolve(outputDirectory, 'image', slug);
        await mkdir(destination, { recursive: true });
        await writeFile(resolve(destination, 'index.html'), page, 'utf8');
      }

      for (const guide of seoGuides) {
        const canonical = siteUrl + '/guides/' + guide.slug + '/';
        const title = guide.title + ' | FilePilot';
        const sectionsHtml = guide.sections.map((section) =>
          '<section><h2>' + escapeHtml(section.heading) + '</h2>' +
          section.paragraphs.map((paragraph) => '<p>' + escapeHtml(paragraph) + '</p>').join('') +
          (section.bullets ? '<ul>' + section.bullets.map((item) => '<li>' + escapeHtml(item) + '</li>').join('') + '</ul>' : '') +
          '</section>'
        ).join('');
        const stepsHtml = guide.steps.map((step) => '<li>' + escapeHtml(step) + '</li>').join('');
        const faqHtml = guide.faqs.map((faq) =>
          '<details><summary>' + escapeHtml(faq.question) + '</summary><p>' + escapeHtml(faq.answer) + '</p></details>'
        ).join('');
        const otherGuides = seoGuides.filter((item) => item.slug !== guide.slug).map((item) =>
          '<a href="/guides/' + item.slug + '/">' + escapeHtml(item.title) + '</a>'
        ).join('');
        const body = '<main class="seoLanding"><nav aria-label="Breadcrumb"><a href="/">FilePilot home</a> / <a href="/">Guides</a> / ' + escapeHtml(guide.title) + '</nav>' +
          '<header><p class="seoEyebrow">FILEPILOT HOW-TO GUIDE</p><h1>' + escapeHtml(guide.title) + '</h1><p class="seoLead">' + escapeHtml(guide.intro) + '</p><a class="seoLaunch" href="' + guide.toolHref + '">' + escapeHtml(guide.toolLabel) + '</a></header>' +
          sectionsHtml +
          '<section><h2>Steps: ' + escapeHtml(guide.toolLabel) + '</h2><ol>' + stepsHtml + '</ol></section>' +
          '<section><h2>Frequently asked questions</h2><div class="seoFaqs">' + faqHtml + '</div></section>' +
          '<section><h2>Related FilePilot guides</h2><nav class="pdfIndexLinks" aria-label="Related guides">' + otherGuides + '</nav></section>' +
          '<p class="seoPrivacy">Check every output before replacing an original file. FilePilot processes supported files locally in your browser; available formats and results depend on your browser and the source file.</p>' +
          legalNav + '</main>';
        let page = template.replace('<div id="root"></div>', '<div id="root">' + body + '</div>');
        page = page.replace(/<title>[^]*?<\/title>/i, '<title>' + escapeHtml(title) + '</title>');
        page = replaceMeta(page, 'name="description"', guide.description);
        page = replaceMeta(page, 'property="og:title"', title);
        page = replaceMeta(page, 'property="og:description"', guide.description);
        page = page.replace(/<link\s+rel="canonical"[^>]*>/i, '<link rel="canonical" href="' + canonical + '"/>');
        page = page.replace(/<script type="module"[^>]*><\/script>/i, '');
        page = page.replace(/<link rel="modulepreload"[^>]*>/gi, '');
        const structuredData = [
          { '@context': 'https://schema.org', '@type': 'Article', headline: guide.title, description: guide.description, mainEntityOfPage: canonical, author: { '@type': 'Organization', name: 'FilePilot' }, publisher: { '@type': 'Organization', name: 'FilePilot' } },
          { '@context': 'https://schema.org', '@type': 'HowTo', name: guide.title, step: guide.steps.map((step, index) => ({ '@type': 'HowToStep', position: index + 1, text: step })) },
          { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: guide.faqs.map((faq) => ({ '@type': 'Question', name: faq.question, acceptedAnswer: { '@type': 'Answer', text: faq.answer } })) },
        ];
        page = page.replace('</head>', '<script type="application/ld+json">' + JSON.stringify(structuredData).replace(/</g, '\\u003c') + '</script>\n</head>');
        const destination = resolve(outputDirectory, 'guides', guide.slug);
        await mkdir(destination, { recursive: true });
        await writeFile(resolve(destination, 'index.html'), page, 'utf8');
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), pdfSeoStaticPages()],
  worker: { format: 'es' },
  optimizeDeps: { include: ['pdf-lib', '@pdf-lib/fontkit'] },
  build: { target: 'es2022' },
});
