import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pdfTools } from './src/core/pdf/types.ts';
import { pdfSeoContent } from './src/core/pdf/seo-content.ts';
import { imageSeoContent } from './src/core/image/seo-content.ts';

const siteUrl = 'https://filepilot-app.filepilot.workers.dev';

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
        '<p class="seoPrivacy">Free tools with local browser processing. FilePilot does not upload or store your source files.</p></main>';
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
          '<div id="app" class="seoAppAnchor"></div></main>';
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
          '<div id="app" class="seoAppAnchor"></div></main>';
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
  optimizeDeps: { include: ['pdf-lib'] },
  build: { target: 'es2022' },
});
