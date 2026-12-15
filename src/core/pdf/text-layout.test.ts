import { describe, expect, it } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { getParagraphDirection, visualOrder, wrapText } from './text-layout';

describe('PDF text layout helpers', () => {
  it('detects paragraph direction and shapes Arabic letters before visual ordering', () => {
    expect(getParagraphDirection('مرحبا بالعالم')).toBe('rtl');
    expect(getParagraphDirection('FilePilot documents')).toBe('ltr');
    const visual = visualOrder('مرحبا بالعالم');
    expect(visual.direction).toBe('rtl');
    expect(visual.text).not.toBe('مرحبا بالعالم');
    expect(visual.text).toMatch(/[\uFE70-\uFEFF]/u);
  });

  it('wraps long lines to the requested width without dropping words', async () => {
    const document = await PDFDocument.create();
    const font = await document.embedFont(StandardFonts.Helvetica);
    const lines = wrapText('FilePilot creates useful documents with comfortable margins', 110, font, font, 12);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(' ')).toBe('FilePilot creates useful documents with comfortable margins');
    expect(lines.every((line) => font.widthOfTextAtSize(line, 12) <= 110)).toBe(true);
  });
});
