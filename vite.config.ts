import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pdfTools } from './src/core/pdf/types.ts';
import { pdfSeoContent } from './src/core/pdf/seo-content.ts';
import { imageSeoContent } from './src/core/image/seo-content.ts';

const siteUrl = 'https://filepilot-app.filepilot.workers.dev';

const legalPages = [
  {
    slug: 'about',
    title: 'About FilePilot',
    description: 'Learn about FilePilot, a collection of free browser-based PDF and image tools designed for simple, private file processing.',
    body: '<p>FilePilot is a collection of free online tools for common PDF and image tasks. The goal is to make everyday file work straightforward, with no software installation and no account required.</p>' +
      '<h2>What you can do</h2><p>Use FilePilot to merge, split, rotate, resize and convert PDF documents, or compress, resize, crop, rotate and convert images.</p>' +
      '<h2>Privacy by design</h2><p>FilePilot tools process selected files locally in your browser. The tools do not upload your source files to FilePilot for processing.</p>' +
      '<h2>Feedback and support</h2><p>For bug reports, suggestions or questions about the project, visit the <a href="https://github.com/Mohamed-Elamrouni/filepilot-app/issues">FilePilot project issue page</a>.</p>'
  },
  {
    slug: 'privacy',
    title: 'Privacy Policy',
    description: 'Read how FilePilot handles privacy. Selected PDF and image files are processed locally in your browser and are not uploaded for processing.',
    body: '<p>FilePilot is designed to process selected PDF and image files locally in your browser. The tools do not upload your source documents or images to FilePilot servers for processing.</p>' +
      '<h2>Files you select</h2><p>Files are read by your browser so the requested operation can be performed on your device. Output files are created in your browser and downloaded when you choose. FilePilot does not receive or store the contents of your selected source files through these tools.</p>' +
      '<h2>Technical information</h2><p>When you visit a website, the hosting and network providers involved in delivering and protecting it may process basic technical request information, such as IP address, browser details, timestamps and security events. This is separate from the contents of files you process with FilePilot.</p>' +
      '<h2>Accounts and payments</h2><p>The current FilePilot tools do not require you to create an account or provide payment information to use them.</p>' +
      '<h2>Changes to this policy</h2><p>This policy may be updated as the website changes. The current version will be published on this page.</p>' +
      '<p>For privacy questions, contact the project through the <a href="https://github.com/Mohamed-Elamrouni/filepilot-app/issues">FilePilot issue page</a>.</p>'
  },
  {
    slug: 'terms',
    title: 'Terms of Use',
    description: 'Read the terms for using FilePilot free online PDF and image tools.',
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
      const homepageBody = '<main class="seoLanding"><header><p class="seoEyebrow">YOUR FILES, HANDLED.</p>' +
        '<h1>Free online PDF and image tools</h1>' +
        '<p class="seoLead">Merge, split, compress and convert PDF files. Compress, resize, crop, rotate and convert images with free browser-based tools. Your files stay on your device.</p></header>' +
        '<section><h2>Free PDF tools</h2><p>Work with PDF documents without installing software. Combine files, organize pages, change page sizes and convert text.</p>' +
        '<nav class="pdfIndexLinks" aria-label="All PDF tools">' + pdfHomeLinks + '</nav></section>' +
        '<section><h2>Free image tools</h2><p>Prepare images for websites, documents and sharing. Convert formats, adjust dimensions and process multiple images.</p>' +
        '<nav class="pdfIndexLinks" aria-label="All image tools">' + imageHomeLinks + '</nav></section>' +
        '<p class="seoPrivacy">Free tools with local browser processing. FilePilot does not upload or store your source files.</p>' + legalNav + '</main>';
      let homepage = template.replace('<div id="root"></div>', '<div id="root">' + homepageBody + '</div>');
      const homeSchema = {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'FilePilot',
        url: siteUrl + '/',
        description: 'Free online PDF and image tools with private browser-based processing.',
      };
      homepage = homepage.replace('</head>', '<script type="application/ld+json">' +
        JSON.stringify(homeSchema).replace(/</g, '\\u003c') +
        '</script>\\n</head>');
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
        const body = '<main class="seoLanding"><nav aria-label="Breadcrumb"><a href="/">FilePilot home</a> / ' + escapeHtml(tool.name) + '</nav>' +
          '<header><p class="seoEyebrow">FREE ONLINE PDF TOOL</p><h1>' + escapeHtml(info.title) + '</h1><p class="seoLead">' + escapeHtml(info.intro) + '</p>' +
          '<a class="seoLaunch" href="#app">Open ' + escapeHtml(tool.name) + ' tool</a></header>' +
          '<section><h2>How to use ' + escapeHtml(tool.name) + '</h2><ol>' + stepsHtml + '</ol></section>' +
          '<section><h2>Frequently asked questions</h2><div class="seoFaqs">' + faqHtml + '</div></section>' +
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
        const body = '<main class="seoLanding"><nav aria-label="Breadcrumb"><a href="/">FilePilot home</a> / ' + escapeHtml(info.name) + '</nav>' +
          '<header><p class="seoEyebrow">FREE ONLINE IMAGE TOOL</p><h1>' + escapeHtml(info.title) + '</h1><p class="seoLead">' + escapeHtml(info.intro) + '</p>' +
          '<a class="seoLaunch" href="#app">Open ' + escapeHtml(info.name) + ' tool</a></header>' +
          '<section><h2>How to use ' + escapeHtml(info.name) + '</h2><ol>' + stepsHtml + '</ol></section>' +
          '<section><h2>Frequently asked questions</h2><div class="seoFaqs">' + faqHtml + '</div></section>' +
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
    },
  };
}

export default defineConfig({
  plugins: [react(), pdfSeoStaticPages()],
  worker: { format: 'es' },
  optimizeDeps: { include: ['pdf-lib', '@pdf-lib/fontkit'] },
  build: { target: 'es2022' },
});
