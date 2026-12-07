import { qrMatrix } from '../lib/qr';
import { useMemo } from 'react';

/** QR code drawn as an inline SVG path on a white card with a 4-module quiet zone. Built on the device; nothing is sent anywhere. */
export default function QrCode({ value, size = 240, label }: { value: string; size?: number; label: string }) {
  const { n, d } = useMemo(() => {
    const m = qrMatrix(value);
    const count = m.length;
    let path = '';
    for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) if (m[r]![c]) path += `M${c} ${r}h1v1h-1z`;
    return { n: count, d: path };
  }, [value]);
  return (
    <svg viewBox={`-4 -4 ${n + 8} ${n + 8}`} width={size} height={size} role="img" aria-label={label} shapeRendering="crispEdges" data-testid="qr">
      <rect x="-4" y="-4" width={n + 8} height={n + 8} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}
