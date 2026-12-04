import { encodeQr, type EncodeOptions, type QrInput } from "./encode";
import type { QrCode } from "./qrcodegen";
import { moduleCorners, resolveRenderOptions, type Corners, type RenderOptions } from "./render";

export type SvgOptions = RenderOptions;

/** Renders the QR Code as a standalone SVG document string. */
export function toSvgString(qr: QrCode, options: SvgOptions = {}): string {
  const { border, light, dark, radius, style, side, pixels } = resolveRenderOptions(qr, options);

  const parts: string[] = [];
  for (let y = 0; y < qr.size; y++)
    for (let x = 0; x < qr.size; x++)
      if (qr.getModule(x, y))
        parts.push(modulePath(x + border, y + border, moduleCorners(qr, x, y, radius, style)));

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${pixels}" height="${pixels}" viewBox="0 0 ${side} ${side}" stroke="none">
	<rect width="100%" height="100%" fill="${escapeXml(light)}"/>
	<path d="${parts.join(" ")}" fill="${escapeXml(dark)}"/>
</svg>
`;
}

/**
 * Renders the QR Code as a `data:` URL holding an SVG image. Percent-encoded
 * rather than base64, so it needs neither `btoa` nor `Buffer`.
 */
export function toSvgDataUrl(qr: QrCode, options: SvgOptions = {}): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(toSvgString(qr, options))}`;
}

/** Encodes and renders to an SVG string in one step. */
export function qrToSvgString(data: QrInput, options: EncodeOptions & SvgOptions = {}): string {
  return toSvgString(encodeQr(data, options), options);
}

/** Encodes and renders to an SVG data URL in one step. */
export function qrToSvgDataUrl(data: QrInput, options: EncodeOptions & SvgOptions = {}): string {
  return toSvgDataUrl(encodeQr(data, options), options);
}

// A single module drawn clockwise from its top-left corner.
function modulePath(x: number, y: number, corners: Corners): string {
  const [tl, tr, br, bl] = corners;
  if (tl === 0 && tr === 0 && br === 0 && bl === 0) return `M${x},${y}h1v1h-1z`;
  return (
    `M${round(x + tl)},${y}` +
    `h${round(1 - tl - tr)}${arc(tr, tr, tr)}` +
    `v${round(1 - tr - br)}${arc(br, -br, br)}` +
    `h${round(-(1 - br - bl))}${arc(bl, -bl, -bl)}` +
    `v${round(-(1 - bl - tl))}${arc(tl, tl, -tl)}z`
  );
}

function arc(radius: number, dx: number, dy: number): string {
  if (radius === 0) return "";
  return `a${round(radius)},${round(radius)} 0 0 1 ${round(dx)},${round(dy)}`;
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

// Colors are caller-supplied, so they must never break out of the SVG attribute.
function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
