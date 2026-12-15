import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

const output = 'dist';
const slugs = ['merge', 'images', 'combine', 'split', 'rotate', 'extract', 'compress', 'resize', 'to-text', 'to-pdf'];
const sitemap = await readFile(join(output, 'sitemap.xml'), 'utf8');
const robots = await readFile(join(output, 'robots.txt'), 'utf8');
const homepage = await readFile(join(output, 'index.html'), 'utf8');

if (!homepage.includes('FilePilot — Free Online PDF')) throw new Error('Homepage SEO title is missing.');
if (!robots.includes('/sitemap.xml')) throw new Error('robots.txt does not reference the sitemap.');

for (const slug of slugs) {
  const file = join(output, 'pdf', slug, 'index.html');
  await stat(file);
  const html = await readFile(file, 'utf8');
  const canonical = 'https://filepilot-app.filepilot.workers.dev/pdf/' + slug;
  if (!html.includes('<h1>')) throw new Error(slug + ': pre-rendered H1 is missing.');
  if (!html.includes('rel="canonical" href="' + canonical + '"')) throw new Error(slug + ': canonical URL is missing or incorrect.');
  if (!html.includes('application/ld+json')) throw new Error(slug + ': structured data is missing.');
  if (!html.includes('Frequently asked questions')) throw new Error(slug + ': FAQ content is missing.');
  if (!sitemap.includes('<loc>' + canonical + '</loc>')) throw new Error(slug + ': URL is missing from sitemap.');
}
console.log('SEO build verification passed: homepage and ' + slugs.length + ' pre-rendered PDF pages are present.');
