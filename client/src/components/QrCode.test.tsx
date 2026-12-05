import { render } from '@testing-library/react';
import { BinaryBitmap, HybridBinarizer, QRCodeReader, RGBLuminanceSource } from '@zxing/library';
import { describe, expect, it } from 'vitest';
import QrCode from './QrCode';

/** Reads the drawn code back as a camera would: each module four pixels wide. */
function read(svg: SVGSVGElement): string {
  const modules = Number(svg.getAttribute('viewBox')!.split(' ')[2]);
  const scale = 4;
  const width = modules * scale;
  const pixels = new Uint8ClampedArray(width * width).fill(255);
  const path = svg.querySelector('path')!.getAttribute('d')!;
  for (const [, x, y] of path.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) {
    for (let dy = 0; dy < scale; dy++) {
      for (let dx = 0; dx < scale; dx++) {
        pixels[(Number(y) * scale + dy) * width + Number(x) * scale + dx] = 0;
      }
    }
  }
  const image = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(pixels, width, width)));
  return new QRCodeReader().decode(image).getText();
}

describe('QrCode', () => {
  it('draws a code that reads back as the link', () => {
    const link = 'https://carinfo.example.ca/install';
    const { getByRole } = render(<QrCode text={link} label="Opens this page" />);
    const svg = getByRole('img', { name: 'Opens this page' }) as unknown as SVGSVGElement;
    expect(read(svg)).toBe(link);
  });

  it('leaves the margin a camera needs, on a light ground', () => {
    const { container } = render(<QrCode text="https://example.com" label="Code" />);
    const path = container.querySelector('path')!.getAttribute('d')!;
    const corners = [...path.matchAll(/M(\d+) (\d+)/g)].map(([, x, y]) => Math.min(+x, +y));
    expect(Math.min(...corners)).toBe(4);
    expect(container.querySelector('rect')!.getAttribute('fill')).toBe('#fff');
  });
});
