import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

const output = 'dist';
const pdfSlugs = ['merge', 'images', 'combine', 'split', 'rotate', 'extract', 'compress', 'resize', 'to-text', 'to-pdf'];
const imageSlugs = ['compress', 'resize', 'jpg-to-png', 'png-to-jpg', 'webp-to-jpg', 'jpg-to-webp', 'png-to-webp', 'webp-to-png', 'rotate', 'crop', 'image-converter', 'batch-converter', 'avif-to-jpg'];
const guideSlugs = ['png-to-jpg', 'jpg-to-png', 'avif-to-jpg', 'reduce-pdf-size', 'pdf-to-text', 'png-to-pdf'];
const sitemap = await readFile(join(output, 'sitemap.xml'), 'utf8');
const versionedSitemap = await readFile(join(output, 'sitemap-v2.xml'), 'utf8');
const robots = await readFile(join(output, 'robots.txt'), 'utf8');
const homepage = await readFile(join(output, 'index.html'), 'utf8');
const indexNowKey = await readFile(join(output, 'd5c47ee9e11c4634a7bdf039bd808352.txt'), 'utf8');
if (indexNowKey.trim() !== 'd5c47ee9e11c4634a7bdf039bd808352') throw new Error('IndexNow verification key is missing or incorrect.');

if (!homepage.includes('FilePilot — Free Online PDF')) throw new Error('Homepage SEO title is missing.');
if (!homepage.includes('<h1>Free online PDF and image tools</h1>')) throw new Error('Pre-rendered homepage content is missing.');
if (!homepage.includes('href="/pdf/merge/"') || !homepage.includes('href="/image/compress/"')) throw new Error('Homepage tool links are missing.');
if (!robots.includes('/sitemap.xml')) throw new Error('robots.txt does not reference the sitemap.');
if (versionedSitemap !== sitemap) throw new Error('Versioned sitemap must match the primary sitemap.');
if (!robots.includes('/sitemap-v2.xml')) throw new Error('robots.txt does not reference the versioned sitemap.');
for (const slug of ['about', 'privacy', 'terms']) {
  const file = join(output, slug, 'index.html');
  await stat(file);
  const html = await readFile(file, 'utf8');
  const canonical = 'https://filepilot-app.filepilot.workers.dev/' + slug + '/';
  if (!html.includes('rel="canonical" href="' + canonical + '"')) throw new Error(slug + ': canonical URL is missing or incorrect.');
  if (/<script type="module"|rel="modulepreload"/i.test(html)) throw new Error(slug + ': informational page should not load the application bundle.');
  if (!sitemap.includes('<loc>' + canonical + '</loc>')) throw new Error(slug + ': URL is missing from sitemap.');
}

for (const slug of guideSlugs) {
  const file = join(output, 'guides', slug, 'index.html');
  await stat(file);
  const html = await readFile(file, 'utf8');
  const canonical = 'https://filepilot-app.filepilot.workers.dev/guides/' + slug + '/';
  if (!html.includes('<h1>') || !html.includes('Frequently asked questions')) throw new Error('guides/' + slug + ': guide content is missing.');
  if (!html.includes('rel="canonical" href="' + canonical + '"')) throw new Error('guides/' + slug + ': canonical URL is missing or incorrect.');
  if (/<script type="module"|rel="modulepreload"/i.test(html)) throw new Error('guides/' + slug + ': informational guide should not load the application bundle.');
  if (!sitemap.includes('<loc>' + canonical + '</loc>')) throw new Error('guides/' + slug + ': URL is missing from sitemap.');
}

for (const [kind, slugs] of [['pdf', pdfSlugs], ['image', imageSlugs]]) {
  for (const slug of slugs) {
    const file = join(output, kind, slug, 'index.html');
    await stat(file);
    const html = await readFile(file, 'utf8');
    const canonical = 'https://filepilot-app.filepilot.workers.dev/' + kind + '/' + slug + '/';
    if (!html.includes('<h1>')) throw new Error(kind + '/' + slug + ': pre-rendered H1 is missing.');
    if (!html.includes('rel="canonical" href="' + canonical + '"')) throw new Error(kind + '/' + slug + ': canonical URL is missing or incorrect.');
    if (!html.includes('application/ld+json')) throw new Error(kind + '/' + slug + ': structured data is missing.');
    if (!html.includes('Frequently asked questions')) throw new Error(kind + '/' + slug + ': FAQ content is missing.');
    if (!sitemap.includes('<loc>' + canonical + '</loc>')) throw new Error(kind + '/' + slug + ': URL is missing from sitemap.');
  }
}
if (!homepage.includes('File help guides')) throw new Error('Homepage guide links are missing.');
console.log('SEO build verification passed: homepage, ' + pdfSlugs.length + ' PDF pages, ' + imageSlugs.length + ' image pages, ' + guideSlugs.length + ' guides and 3 legal pages are present.');
