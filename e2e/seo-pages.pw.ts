import { expect, test } from '@playwright/test';

test('direct PDF tool URL opens the real tool and its SEO content', async ({ page }) => {
  await page.goto('/pdf/compress/');
  await expect(page.getByRole('heading', { name: 'Compress PDF', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Compress PDF Online & Reduce PDF File Size' })).toBeVisible();
  await expect(page).toHaveTitle('Compress PDF Online & Reduce PDF File Size | FilePilot');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://filepilot-app.filepilot.workers.dev/pdf/compress/',
  );
});

test('direct image tool URL opens the real tool and its SEO content', async ({ page }) => {
  await page.goto('/image/compress/');
  await expect(page.getByRole('heading', { name: 'Compress image', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Image Compressor: Compress Images Online Free' })).toBeVisible();
  await expect(page).toHaveTitle('Image Compressor: Compress Images Online Free | FilePilot');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://filepilot-app.filepilot.workers.dev/image/compress/',
  );
});

test('homepage exposes crawlable links to the PDF and image tool pages', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'All image tools' }).getByRole('link', { name: 'Compress image' })).toHaveAttribute('href', '/image/compress/');
  await expect(page.getByRole('navigation', { name: 'All PDF tools' }).getByRole('link', { name: 'Compress PDF' })).toHaveAttribute('href', '/pdf/compress/');
});

test('homepage links to the practical FilePilot guides', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'File help guides' }).getByRole('link', { name: 'How to Convert PNG to JPG Online' })).toHaveAttribute('href', '/guides/png-to-jpg/');
  await expect(page.getByRole('navigation', { name: 'File help guides' }).getByRole('link', { name: 'How to Convert PNG to PDF Online' })).toHaveAttribute('href', '/guides/png-to-pdf/');
});

test('dedicated AVIF to JPG page opens the existing converter with the right format', async ({ page }) => {
  await page.goto('/image/avif-to-jpg/');
  await expect(page.getByRole('heading', { name: 'AVIF to JPG', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Convert AVIF to JPG online' })).toBeVisible();
  await expect(page).toHaveTitle('Convert AVIF to JPG online | FilePilot');
});
