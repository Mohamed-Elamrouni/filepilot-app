import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pdfTools } from './src/core/pdf/types.ts';
import { pdfSeoContent } from './src/core/pdf/seo-content.ts';
import { imageSeoContent } from './src/core/image/seo-content.ts';
import { seoGuides } from './src/core/seo-guides.ts';

const siteUrl = 'https://filepilot.com.ly';

const legalPages = [
  {
    slug: 'about',
    title: 'About FilePilot',
    description: 'Learn about FilePilot, free browser-based PDF and image tools for everyday file tasks, with local processing and practical how-to guides.',
    body: '<p>FilePilot is a browser-based collection of practical tools for common PDF and image tasks. It is built to help people prepare, convert and organize files without installing desktop software or creating an account.</p>' +
      '<h2>Tools for PDFs and images</h2><p>PDF tools include merging documents, combining PDFs with supported images, splitting files, extracting or rotating pages, resizing page dimensions, optimizing PDF structure, extracting selectable text and creating PDFs from typed text. Image tools include compression, resizing, cropping, rotation and format conversion for supported JPG, PNG, WEBP, GIF and AVIF files.</p>' +
      '<h2>How file processing works</h2><p>Supported files are processed locally in your browser. FilePilot does not upload the source files to its servers for processing. Your device and browser must have enough available memory and support the selected format. PDF tools currently apply a 50 MB per-file limit, with additional limits for some multi-file operations.</p>' +
      '<h2>Guides and practical information</h2><p>FilePilot also provides step-by-step guides that explain file formats, image transparency, PDF size reduction, image-to-PDF workflows and text extraction. These guides are intended to help you choose the right tool and understand its limitations before changing an original file.</p>' +
      '<h2>Our approach</h2><p>We aim to keep the tools straightforward, explain important limitations and avoid claiming that an operation will always reduce file size or preserve every feature of every source file. Always review the result and keep an original copy when the file is important.</p>'
  },
  {
    slug: 'privacy',
    title: 'Privacy Policy',
    description: 'Learn how FilePilot handles selected files, Google Analytics, technical website data and advertising technologies.',
    body: '<p>This Privacy Policy explains what information may be processed when you visit FilePilot and use its PDF and image tools.</p>' +
      '<h2>Files you select</h2><p>FilePilot tools are designed to process supported PDF and image files locally in your browser. The tools do not upload the contents of your selected source files to FilePilot servers for processing. Your browser reads the selected files on your device and creates output files locally for you to download. FilePilot does not receive or store the contents of those files through the normal tool workflow.</p>' +
      '<h2>Analytics</h2><p>FilePilot uses Google Analytics 4 to understand website usage and improve the service. Google Analytics may use cookies or similar technologies and process information such as pages viewed, interactions, approximate location, device and browser information, and referral information. Analytics data is handled by Google under its applicable terms and privacy practices. You can manage cookies through your browser settings. More information is available in the <a href="https://policies.google.com/privacy">Google Privacy Policy</a>.</p>' +
      '<h2>Advertising and Google AdSense</h2><p>FilePilot has submitted its website to Google AdSense for review. Advertising may not be displayed unless and until Google approves the site and the relevant advertising setup is enabled. If ads are displayed, Google and other advertising partners may use cookies, similar technologies, or device and browser information to provide, measure, and help protect advertising. Depending on your location, choices, and applicable settings, this may include personalized or non-personalized advertising. These providers may process information such as your IP address, browser or device identifiers, pages visited, and interactions with ads. FilePilot does not control the data practices of these third-party providers.</p>' +
      '<p>Learn how Google uses information on partner sites at <a href="https://policies.google.com/technologies/partner-sites">How Google uses information from sites or apps that use Google services</a>. You can review Google ad personalization settings at <a href="https://adssettings.google.com/">Google Ads Settings</a>. You can also manage cookies through your browser settings. Blocking cookies may affect some website or advertising features.</p>' +
      '<h2>Hosting and technical data</h2><p>Website hosting, content delivery and security providers may process technical request information needed to deliver and protect the website, such as IP address, request time, browser details and security events. This information is separate from the contents of files processed locally in your browser.</p>' +
      '<h2>Accounts and payments</h2><p>The current FilePilot tools do not require an account or payment information to use. Do not include confidential or sensitive information in public issue reports or other public communications.</p>' +
      '<h2>Children</h2><p>FilePilot is a general-purpose file utility website and is not designed to knowingly collect personal information from children.</p>' +
      '<h2>Policy updates</h2><p>This policy may be updated when features, analytics or advertising services change. The latest version will always be published on this page, with its revision date shown below.</p>' +
      '<p><strong>Last updated:</strong> December 20, 2026.</p>'
  },
  {
    slug: 'terms',
    title: 'Terms of Use',
    description: 'Read the terms, responsibilities and limitations that apply when using FilePilot free online PDF and image tools.',
    body: '<p>By accessing or using FilePilot, you agree to these Terms of Use. If you do not agree, do not use the website or its tools.</p>' +
      '<h2>What FilePilot provides</h2><p>FilePilot provides browser-based utilities for supported PDF and image tasks. The tools are currently offered free of charge. Features, supported formats and usage limits may change as the service is maintained and improved.</p>' +
      '<h2>Your files and responsibilities</h2><p>You are responsible for ensuring that you own or have permission to use the files you select and that your use complies with applicable laws and third-party rights. Keep backup copies of important originals before processing them.</p>' +
      '<h2>Processing results and limitations</h2><p>Results depend on the source file, browser, device resources and settings you choose. Some operations may not reduce file size, may alter document structure or appearance, or may not support every feature in a source file. PDF text extraction does not perform OCR on scanned image-only pages. You must review each output before using, sharing, printing or relying on it.</p>' +
      '<h2>Acceptable use</h2><p>You must not use FilePilot to violate laws or third-party rights, interfere with the website, attempt unauthorized access, distribute malicious files, or disrupt the experience of other users.</p>' +
      '<h2>Availability and changes</h2><p>We aim to keep FilePilot available and useful, but we do not guarantee uninterrupted access, error-free operation or compatibility with every device and file. Tools may be updated, suspended or discontinued without prior notice.</p>' +
      '<h2>Disclaimer and limitation</h2><p>To the extent permitted by applicable law, FilePilot is provided on an “as is” and “as available” basis without warranties of any kind. You are responsible for checking outputs and maintaining copies of important files. Nothing on the website is professional legal, financial or other regulated advice.</p>' +
      '<h2>Changes to these terms</h2><p>These terms may be revised as the service evolves. The current version will be published on this page. Continued use after an update constitutes acceptance of the revised terms.</p>' +
      '<p><strong>Last updated:</strong> December 19, 2026.</p>'
  },
  {
    slug: 'contact',
    title: 'Contact FilePilot',
    description: 'Contact FilePilot for help, feedback, or to report a problem with the free online PDF and image tools.',
    body: '<p>We welcome questions and feedback about FilePilot, including help with PDF and image tools, accessibility, supported formats, and problems you encounter while using the website. This page explains what information to include so a report is useful and how to find the right tool guidance.</p>' +
      '<h2>Report a problem or request help</h2><p>For support requests, bug reports, or feature suggestions, use the <a href="https://github.com/Mohamed-Elamrouni/filepilot-app/issues">FilePilot issue tracker on GitHub</a>. Choose a clear title and describe the task you were trying to complete, the steps that led to the problem, what you expected to happen, and what happened instead. Include the exact error message when one appears.</p>' +
      '<h2>What to include in a useful report</h2><ul><li>Your device type and operating system.</li><li>Your browser name and version, if known.</li><li>The FilePilot tool and file format you were using.</li><li>Approximate file size and whether the problem happens every time.</li><li>The steps needed to reproduce the issue.</li></ul><p>These details help us investigate problems without needing access to your documents.</p>' +
      '<h2>Protect your files and personal information</h2><p>FilePilot processes supported PDF and image files locally in your browser. Do not attach private documents, identity documents, passwords, payment details, or other sensitive information to a public GitHub issue. If a screenshot helps explain the problem, remove personal information and document contents first. Keep your original file and review any processed output before relying on it.</p>' +
      '<h2>Common questions about file tools</h2><p>If a PDF contains scanned page images rather than selectable text, the PDF to Text tool cannot extract those words because it does not perform OCR. If PDF compression produces a file that is the same size or larger, the source document may already be optimized. Converting a transparent PNG to JPG fills transparent areas with white, and converting JPG to PNG cannot restore detail lost in the original JPEG.</p>' +
      '<p>You can start with <a href="/pdf/merge/">Merge PDF</a>, <a href="/pdf/compress/">Compress PDF</a>, <a href="/pdf/to-text/">PDF to Text</a>, <a href="/image/compress/">Compress Image</a>, or browse the <a href="/">full list of FilePilot tools</a>.</p>' +
      '<h2>Privacy and website information</h2><p>For questions about analytics or advertising technologies, read the <a href="/privacy/">FilePilot Privacy Policy</a>. You can also review the <a href="/terms/">Terms of Use</a> and <a href="/about/">About FilePilot</a> page for details about the service and its current limitations.</p>'
  }
];
const legalNav = '<nav class="seoLegalLinks" aria-label="Legal and project information">' +
  '<a href="/about/">About</a><a href="/privacy/">Privacy Policy</a><a href="/terms/">Terms of Use</a><a href="/contact/">Contact</a></nav>';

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
        page = replaceMeta(page, 'property="og:url"', canonical);
        page = replaceMeta(page, 'name="twitter:title"', legalPage.title + ' | FilePilot');
        page = replaceMeta(page, 'name="twitter:description"', legalPage.description);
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
        page = replaceMeta(page, 'property="og:url"', canonical);
        page = replaceMeta(page, 'name="twitter:title"', title);
        page = replaceMeta(page, 'name="twitter:description"', info.description);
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
        page = replaceMeta(page, 'property="og:url"', canonical);
        page = replaceMeta(page, 'name="twitter:title"', title);
        page = replaceMeta(page, 'name="twitter:description"', info.description);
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
        page = replaceMeta(page, 'property="og:url"', canonical);
        page = replaceMeta(page, 'name="twitter:title"', title);
        page = replaceMeta(page, 'name="twitter:description"', guide.description);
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
