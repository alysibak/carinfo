import { useMemo } from 'react';
// The encoder alone, not the whole barcode library: about 18 KB, loaded only
// where a code is shown (the Install page, on a computer).
import Encoder from '@zxing/library/esm/core/qrcode/encoder/Encoder';
import ErrorCorrectionLevel from '@zxing/library/esm/core/qrcode/decoder/ErrorCorrectionLevel';

/** The margin a camera needs around the code, in modules. */
const QUIET = 4;

/**
 * A QR code a phone's camera opens: dark on light, which every reader
 * takes (not all read a code drawn light on dark), drawn as one path.
 */
export default function QrCode({
  text,
  label,
  className = '',
}: {
  text: string;
  label: string;
  className?: string;
}) {
  const { path, size } = useMemo(() => {
    const matrix = Encoder.encode(text, ErrorCorrectionLevel.M).getMatrix();
    const width = matrix.getWidth();
    let d = '';
    for (let y = 0; y < width; y++) {
      for (let x = 0; x < width; x++) {
        if (matrix.get(x, y) === 1) d += `M${x + QUIET} ${y + QUIET}h1v1h-1z`;
      }
    }
    return { path: d, size: width + QUIET * 2 };
  }, [text]);
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}
