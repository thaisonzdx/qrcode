# @thaisonzdx/qrcode

Dependency-free QR Code generator. Pure computation plus string/canvas rendering, so the
same code runs in the browser, in Node.js, on edge runtimes and inside React Server
Components.

- Encoding core vendored from [Project Nayuki's QR Code generator](https://www.nayuki.io/page/qr-code-generator-library)
  (MIT), converted to an ES module and tested module-for-module against upstream.
- SVG output as a string or `data:` URL — works anywhere, including server components.
- Canvas output from a separate, browser-only entry point.
- Rounded modules (`smooth` or `dots`), custom colors, quiet zone and size.
- ESM and CommonJS builds with TypeScript declarations; `sideEffects: false`.

```sh
pnpm add @thaisonzdx/qrcode
# or: npm install @thaisonzdx/qrcode
```

## Entry points

| Import | Environment | Contents |
| --- | --- | --- |
| `@thaisonzdx/qrcode` | Everywhere (browser, Node.js ≥ 18, edge, RSC) | Encoding, matrix, SVG rendering, core classes |
| `@thaisonzdx/qrcode/canvas` | Browser / workers | `drawToCanvas` for `<canvas>` and `OffscreenCanvas` |

The main entry uses no DOM or Node.js APIs. Keeping the canvas renderer behind its own
subpath means server bundles never reference DOM types. Both entries share one build chunk,
so a `QrCode` from one works with the other.

## Quick start

```ts
import { qrToSvgString } from "@thaisonzdx/qrcode";

const svg = qrToSvgString("https://example.com");
```

## API

### `encodeQr(data, options?): QrCode`

Encodes a payload and returns the QR Code symbol.

- `data`: a `string` (picks numeric / alphanumeric / UTF-8 byte mode automatically), or a
  `Uint8Array` / `number[]` of raw bytes.
- `options`:

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `ecc` | `"low" \| "medium" \| "quartile" \| "high"` | `"medium"` | Error correction level (~7 / 15 / 25 / 30 % recoverable). |
| `minVersion` | `number` | `1` | Smallest symbol version (size) to consider. |
| `maxVersion` | `number` | `40` | Largest symbol version to consider. |
| `mask` | `number` | `-1` | Mask pattern `0`–`7`, or `-1` to choose the best one. |
| `boostEcc` | `boolean` | `true` | Upgrade the ECC level for free when the data still fits. |

Throws `RangeError` when the payload does not fit in `maxVersion` or an option is out of
range.

The returned `QrCode` exposes `size`, `version`, `mask`, `errorCorrectionLevel` and
`getModule(x, y)` (`true` = dark; out-of-bounds coordinates return `false`).

### `eccLevelOf(qr): EccLevel`

The level the symbol was actually encoded with. With `boostEcc` on it can be higher than
requested.

### `toMatrix(qr, border = 4): boolean[][]`

Row-major grid of modules including the quiet zone, for rendering with any UI toolkit.

```tsx
const matrix = toMatrix(encodeQr("HELLO"));
return (
  <div style={{ display: "grid", gridTemplateColumns: `repeat(${matrix.length}, 4px)` }}>
    {matrix.flatMap((row, y) =>
      row.map((dark, x) => (
        <span key={`${x}-${y}`} style={{ width: 4, height: 4, background: dark ? "#000" : "#fff" }} />
      )),
    )}
  </div>
);
```

### `toSvgString(qr, options?): string`

Standalone SVG document. Rendering options are shared by every renderer:

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `border` | `number` | `4` | Quiet zone in modules; the spec requires at least 4. |
| `scale` | `number` | `8` | Pixels per module. |
| `size` | `number` | — | Total image size in pixels, quiet zone included. Overrides `scale` when set. |
| `light` | `string` | `"#ffffff"` | Background color. |
| `dark` | `string` | `"#000000"` | Foreground color. |
| `radius` | `number` | `0` | Corner radius as a fraction of a module: `0` square, `0.5` fully rounded. |
| `style` | `"smooth" \| "dots"` | `"smooth"` | `"smooth"` rounds only corners facing light modules, so runs stay joined; `"dots"` rounds every module on its own. |

The SVG has a `viewBox`, so it scales cleanly whatever its `width`/`height`. Colors are
XML-escaped and cannot break out of their attributes.

### `toSvgDataUrl(qr, options?): string`

The same SVG as a percent-encoded `data:image/svg+xml` URL. You can pass it straight to
`<img src>`, and it needs neither `btoa` nor `Buffer`, so it works in every runtime.

### `qrToSvgString(data, options?)` / `qrToSvgDataUrl(data, options?)`

Encode and render in one call. They accept encoding and rendering options together.

### `drawToCanvas(qr, canvas, options?): void` — from `@thaisonzdx/qrcode/canvas`

Draws onto an `HTMLCanvasElement` or `OffscreenCanvas`, resizing it to `size` or
`(qr.size + 2 * border) * scale` pixels. Takes the same rendering options as the SVG
renderer. Call it from a client component, an effect or a worker.

## Recipes

### React Server Component

```tsx
import { qrToSvgDataUrl } from "@thaisonzdx/qrcode";

export default function Ticket({ code }: { code: string }) {
  return <img src={qrToSvgDataUrl(code, { ecc: "high", scale: 6 })} alt={`QR code for ${code}`} width={222} height={222} />;
}
```

Rendering raw SVG markup instead requires `dangerouslySetInnerHTML`; the data URL avoids it.

### Route handler returning an image

```ts
import { qrToSvgString } from "@thaisonzdx/qrcode";

export async function GET(request: Request) {
  const value = new URL(request.url).searchParams.get("value") ?? "";
  return new Response(qrToSvgString(value, { ecc: "quartile" }), {
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
```

### Client component with a canvas

```tsx
"use client";

import { useEffect, useRef } from "react";
import { encodeQr } from "@thaisonzdx/qrcode";
import { drawToCanvas } from "@thaisonzdx/qrcode/canvas";

export function QrCanvas({ value }: { value: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (ref.current) drawToCanvas(encodeQr(value), ref.current, { scale: 6, radius: 0.5 });
  }, [value]);

  return <canvas ref={ref} />;
}
```

To offer a PNG download, export the canvas with `canvas.toDataURL("image/png")`, or with
`OffscreenCanvas.convertToBlob()` in a worker.

### Node.js (CommonJS)

```js
const { qrToSvgString } = require("@thaisonzdx/qrcode");
require("node:fs").writeFileSync("qr.svg", qrToSvgString("hello"));
```

### Hand-built segments

Mixing modes keeps dense payloads smaller than a single byte-mode segment:

```ts
import { Ecc, QrCode, QrSegment } from "@thaisonzdx/qrcode";

const qr = QrCode.encodeSegments(
  [QrSegment.makeAlphanumeric("THE SQUARE ROOT OF 2 IS 1."), QrSegment.makeNumeric("41421356237309504880")],
  Ecc.LOW,
);
```

## Notes and limits

- Capacity: up to 7089 numeric, 4296 alphanumeric or 2953 byte-mode characters at version 40
  with the lowest error correction. Higher `ecc` lowers these numbers.
- Kanji mode is defined by `Mode.KANJI` but has no segment factory; CJK text is encoded as
  UTF-8 bytes.
- Encoding cost grows with version, and `mask: -1` evaluates all eight masks. On hot paths,
  cache results rather than regenerating them on every request.

## Development

```sh
pnpm install
pnpm build        # tsup → dist/ (ESM + CJS + .d.ts)
pnpm test         # vitest
pnpm lint && pnpm typecheck
```

`test/reference.test.ts` compares every symbol with upstream's TypeScript implementation.
Point `QRCODEGEN_REFERENCE` at upstream's `typescript-javascript/qrcodegen.ts`; by default the
test looks in `../.local/QR-Code-generator`. The suite is skipped when the file is not there.

## Versioning

Releases use calendar versioning, `YY.M.D`: the release date, e.g. `26.12.4` for 4 December
2026. Month and day are not zero-padded, because semver (and so npm) rejects leading zeros.
Set today's version with:

```sh
pnpm version:calver
```

## License

MIT. The encoding core is © Project Nayuki, MIT; see [LICENSE](LICENSE).
