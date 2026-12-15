import bidiFactory from 'bidi-js';
import { shapeArabicText } from 'naqqash';
import type { PDFFont } from 'pdf-lib';

const bidi = bidiFactory();
const arabicRange = /[\u0600-\u08ff\ufb50-\ufdff\ufe70-\ufeff\u{1ee00}-\u{1eeff}]/u;

function usesArabicFont(character: string) {
  return arabicRange.test(character);
}

export function measureText(text: string, arabicFont: PDFFont, latinFont: PDFFont, size: number) {
  let total = 0;
  let run = '';
  let runUsesArabic: boolean | null = null;
  const flush = () => {
    if (run && runUsesArabic !== null) total += (runUsesArabic ? arabicFont : latinFont).widthOfTextAtSize(run, size);
    run = '';
  };

  for (const character of text) {
    const isArabic = usesArabicFont(character);
    if (runUsesArabic !== null && isArabic !== runUsesArabic) flush();
    runUsesArabic = isArabic;
    run += character;
  }
  flush();
  return total;
}

export function wrapText(text: string, maxWidth: number, arabicFont: PDFFont, latinFont: PDFFont, size: number) {
  const words = text.trim().split(/\s+/u).filter(Boolean);
  if (!words.length) return [''];
  const lines: string[] = [];
  let line = '';

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (measureText(candidate, arabicFont, latinFont, size) <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const character of word) {
      const next = line + character;
      if (line && measureText(next, arabicFont, latinFont, size) > maxWidth) {
        lines.push(line);
        line = character;
      } else line = next;
    }
  }

  if (line) lines.push(line);
  return lines;
}

export function getParagraphDirection(text: string): 'rtl' | 'ltr' {
  return bidi.getEmbeddingLevels(text, 'auto').paragraphs[0]?.level % 2 ? 'rtl' : 'ltr';
}

export function visualOrder(text: string) {
  const shaped = shapeArabicText(text);
  const embedding = bidi.getEmbeddingLevels(shaped, 'auto');
  const characters = shaped.split('');
  const originalIndices = characters.map((_, index) => index);

  for (const [start, end] of bidi.getReorderSegments(shaped, embedding)) {
    const reversedCharacters = characters.slice(start, end + 1).reverse();
    const reversedIndices = originalIndices.slice(start, end + 1).reverse();
    characters.splice(start, end - start + 1, ...reversedCharacters);
    originalIndices.splice(start, end - start + 1, ...reversedIndices);
  }

  for (const [originalIndex, mirrored] of bidi.getMirroredCharactersMap(shaped, embedding.levels)) {
    const visualIndex = originalIndices.indexOf(originalIndex);
    if (visualIndex >= 0) characters[visualIndex] = mirrored;
  }

  return { text: characters.join(''), direction: getParagraphDirection(text) };
}

export function splitFontRuns(text: string) {
  const runs: Array<{ text: string; arabic: boolean }> = [];
  for (const character of text) {
    const arabic = usesArabicFont(character);
    const current = runs[runs.length - 1];
    if (current?.arabic === arabic) current.text += character;
    else runs.push({ text: character, arabic });
  }
  return runs;
}
