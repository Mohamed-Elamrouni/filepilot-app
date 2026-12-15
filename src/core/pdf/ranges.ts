export function parsePageRangeGroups(value: string, pageCount: number): number[][] {
  if (!Number.isInteger(pageCount) || pageCount < 1) throw new Error('This PDF has no pages to select.');
  const text = value.trim();
  if (!text) throw new Error('Enter one or more pages or ranges, for example 1, 3-5.');

  const groups = text.split(',').map((part) => {
    const token = part.trim();
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(token);
    if (!match) throw new Error(`“${token || part}” is not a valid page or range. Use values such as 2 or 2-4.`);
    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    if (start < 1 || end < 1) throw new Error('Page numbers start at 1.');
    if (start > end) throw new Error(`Range ${token} must start at or before its last page.`);
    if (end > pageCount) throw new Error(`Page ${end} is beyond this PDF’s ${pageCount} pages.`);
    return Array.from({ length: end - start + 1 }, (_, index) => start - 1 + index);
  });

  const selected = groups.flat();
  if (new Set(selected).size !== selected.length) throw new Error('Page ranges overlap. Each page can appear only once.');
  return groups;
}
