import { describe, expect, test } from "vitest";

import { encodeQr, qrToSvgDataUrl, qrToSvgString, toSvgDataUrl, toSvgString } from "../src/index";

const qr = encodeQr("https://example.com");
const side = qr.size + 8;

function countDark(): number {
  let dark = 0;
  for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) if (qr.getModule(x, y)) dark++;
  return dark;
}

describe("toSvgString", () => {
  test("draws one square sub-path per dark module", () => {
    const svg = toSvgString(qr);
    expect(svg).toContain(`viewBox="0 0 ${side} ${side}"`);
    expect(svg).toContain(`width="${side * 8}" height="${side * 8}"`);
    expect(svg.match(/h1v1h-1z/g)).toHaveLength(countDark());
    expect(svg).not.toContain(" a");
  });

  test("sizes by scale, or by total size when given", () => {
    expect(toSvgString(qr, { scale: 3 })).toContain(`width="${side * 3}"`);
    expect(toSvgString(qr, { size: 512, scale: 3 })).toContain(`width="512" height="512"`);
  });

  test("applies colors and escapes them", () => {
    const svg = toSvgString(qr, { dark: "#123456", light: `"/><script>alert(1)</script>` });
    expect(svg).toContain(`fill="#123456"`);
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&quot;/&gt;&lt;script&gt;");
  });

  test("dots style rounds every module", () => {
    const svg = toSvgString(qr, { radius: 0.5, style: "dots" });
    expect(svg.match(/z/g)).toHaveLength(countDark());
    expect(svg.match(/a0\.5,0\.5/g)).toHaveLength(countDark() * 4);
  });

  test("smooth style keeps joined modules square on shared edges", () => {
    const smooth = toSvgString(qr, { radius: 0.5, style: "smooth" });
    const dots = toSvgString(qr, { radius: 0.5, style: "dots" });
    const arcs = (svg: string) => svg.match(/a0\.5,0\.5/g)?.length ?? 0;
    expect(arcs(smooth)).toBeGreaterThan(0);
    expect(arcs(smooth)).toBeLessThan(arcs(dots));
  });

  test.each([
    [{ border: -1 }],
    [{ border: 2.5 }],
    [{ scale: 0 }],
    [{ size: -10 }],
    [{ radius: 0.6 }],
    [{ radius: Number.NaN }],
  ])("rejects %o", (options) => {
    expect(() => toSvgString(qr, options)).toThrow(RangeError);
  });
});

describe("data URLs and one-step helpers", () => {
  test("toSvgDataUrl percent-encodes the SVG", () => {
    const url = toSvgDataUrl(qr);
    expect(url.startsWith("data:image/svg+xml;charset=utf-8,")).toBe(true);
    expect(decodeURIComponent(url.slice(url.indexOf(",") + 1))).toBe(toSvgString(qr));
  });

  test("qrToSvg* encode and render in one call", () => {
    const options = { ecc: "high", scale: 4, dark: "#00f" } as const;
    expect(qrToSvgString("hi", options)).toBe(toSvgString(encodeQr("hi", options), options));
    expect(qrToSvgDataUrl("hi", options)).toBe(toSvgDataUrl(encodeQr("hi", options), options));
  });
});
