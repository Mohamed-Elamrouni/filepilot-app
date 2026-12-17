// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import App from './App';

let scrollIntoViewDescriptor: PropertyDescriptor | undefined;

afterEach(() => {
  cleanup();
  window.history.replaceState({}, '', '/');
  vi.restoreAllMocks();
  if (scrollIntoViewDescriptor) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollIntoViewDescriptor);
  else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  scrollIntoViewDescriptor = undefined;
});

function openTool(name: string) {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const heading = screen.getByRole('heading', { name });
  fireEvent.click(heading.closest('button')!);
}

describe('image tool behavior and accessibility', () => {
  it('restricts a dedicated converter to its advertised input format', () => {
    render(<App />);
    openTool('JPG to PNG');

    const chooser = screen.getByRole('button', { name: 'Choose JPEG images' });
    expect(chooser).toBeInTheDocument();
    expect(screen.getByLabelText('Output format PNG')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Quality/)).not.toBeInTheDocument();

    const input = document.querySelector('input[type="file"]')!;
    fireEvent.change(input, { target: { files: [new File(['png'], 'picture.png', { type: 'image/png' })] } });
    expect(screen.getByRole('alert')).toHaveTextContent('picture.png: Choose a JPEG image for this tool.');
  });

  it('provides an output selector for general conversion and hides quality for PNG', () => {
    render(<App />);
    openTool('Image format converter');

    const output = screen.getByRole('combobox', { name: 'Output format' });
    expect(output).toHaveValue('image/webp');
    expect(screen.getByLabelText(/Quality/)).toBeInTheDocument();

    fireEvent.change(output, { target: { value: 'image/png' } });
    expect(screen.queryByLabelText(/Quality/)).not.toBeInTheDocument();
    fireEvent.change(output, { target: { value: 'image/jpeg' } });
    expect(screen.getByLabelText(/Quality/)).toBeInTheDocument();
  });

  it('exposes the file chooser as a keyboard-operable button', () => {
    render(<App />);
    openTool('Compress image');

    const chooser = screen.getByRole('button', { name: 'Choose JPG, PNG, WEBP, GIF, or AVIF images' });
    expect(chooser.tagName).toBe('BUTTON');
    expect(chooser).toHaveAccessibleName();
  });

  it('returns every image tool to the Image Tools section', () => {
    const scrollIntoView = vi.fn(function (this: HTMLElement, options?: ScrollIntoViewOptions) {
      expect(this.id).toBe('tools');
      expect(options).toEqual({ behavior: 'instant', block: 'start' });
    });
    scrollIntoViewDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView });
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    render(<App />);

    const toolNames = [
      'Compress image', 'Resize image', 'JPG to PNG', 'PNG to JPG', 'WEBP to JPG', 'JPG to WEBP',
      'PNG to WEBP', 'WEBP to PNG', 'Rotate image', 'Crop image', 'Image format converter', 'Batch image converter',
    ];
    for (const name of toolNames) {
      const toolCard = screen.getByRole('heading', { name }).closest('button');
      expect(toolCard).not.toBeNull();
      fireEvent.click(toolCard!);
      fireEvent.click(screen.getByRole('button', { name: '← Go back to tools' }));
      expect(screen.getByRole('heading', { name: 'Image tools' })).toBeInTheDocument();
    }

    expect(scrollIntoView).toHaveBeenCalledTimes(toolNames.length);
  });
});


describe('direct image tool routes and SEO', () => {
  it('opens an image tool from its dedicated URL and exposes its search content', () => {
    window.history.replaceState({}, '', '/image/compress');
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Compress image' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Image Compressor: Compress Images Online Free' })).toBeInTheDocument();
    expect(document.title).toBe('Image Compressor: Compress Images Online Free | FilePilot');
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://filepilot-app.filepilot.workers.dev/image/compress/',
    );
  });
});


describe('homepage tool search', () => {
  it('finds a tool from a task description and opens it on submit', () => {
    render(<App />);
    const search = screen.getByRole('searchbox', { name: 'Search tools by task or file type' });
    fireEvent.change(search, { target: { value: 'reduce image file size' } });
    expect(screen.getByRole('heading', { name: 'Compress image' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Find a tool' }));
    expect(screen.getByRole('heading', { name: 'Compress image' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/image/compress/');
  });

  it('finds PDF tools from natural language and supports Enter', () => {
    render(<App />);
    const search = screen.getByRole('searchbox', { name: 'Search tools by task or file type' });
    fireEvent.change(search, { target: { value: 'put two pdf files together' } });
    expect(screen.getByRole('heading', { name: 'Merge PDF' })).toBeInTheDocument();
    fireEvent.submit(search.closest('form')!);
    expect(window.location.pathname).toBe('/pdf/merge/');
  });

  it('clears the query with the visible clear button', () => {
    render(<App />);
    const search = screen.getByRole('searchbox', { name: 'Search tools by task or file type' });
    fireEvent.change(search, { target: { value: 'compress' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(search).toHaveValue('');
    expect(screen.getAllByRole('heading', { name: 'Image tools' })).toHaveLength(1);
  });
});
