import { expect, test } from '@playwright/test';

test('direct PDF tool URL opens the real tool and its SEO content', async ({ page }) => {
  await page.goto('/pdf/compress/');
  await expect(page.getByRole('heading', { name: 'Compress PDF', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Compress PDF online and reduce file size' })).toBeVisible();
  await expect(page).toHaveTitle('Compress PDF online and reduce file size | FilePilot');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://filepilot-app.filepilot.workers.dev/pdf/compress/',
  );
});

test('direct image tool URL opens the real tool and its SEO content', async ({ page }) => {
  await page.goto('/image/compress/');
  await expect(page.getByRole('heading', { name: 'Compress image', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Compress images online for free' })).toBeVisible();
  await expect(page).toHaveTitle('Compress images online for free | FilePilot');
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

test('search-focused guide pages are static and link to the matching tool', async ({ page }) => {
  await page.goto('/guides/png-to-jpg/');
  await expect(page.getByRole('heading', { name: 'How to Convert PNG to JPG Online', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Convert PNG to JPG' })).toHaveAttribute('href', '/image/png-to-jpg/');
  await expect(page).toHaveTitle('How to Convert PNG to JPG Online | FilePilot');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://filepilot-app.filepilot.workers.dev/guides/png-to-jpg/',
  );
});

test('homepage links to the practical FilePilot guides', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'File help guides' }).getByRole('link', { name: 'How to Convert PNG to JPG Online' })).toHaveAttribute('href', '/guides/png-to-jpg/');
});
