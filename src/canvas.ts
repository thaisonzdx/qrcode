import type { QrCode } from "./qrcodegen";
import { moduleCorners, resolveRenderOptions, type RenderOptions } from "./render";

export type { ModuleStyle, RenderOptions } from "./render";

/** Any canvas with a 2D context: a DOM `<canvas>` or an `OffscreenCanvas` (e.g. in a worker). */
export type QrCanvas = HTMLCanvasElement | OffscreenCanvas;

/**
 * Draws the QR Code onto a canvas, resizing it to the rendered size
 * (`size`, or `(qr.size + 2 * border) * scale` pixels). Browser and worker only.
 */
export function drawToCanvas(qr: QrCode, canvas: QrCanvas, options: RenderOptions = {}): void {
  const { border, light, dark, radius, style, side, pixels } = resolveRenderOptions(qr, options);

  const context = canvas.getContext("2d") as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (context === null) throw new Error("Unable to get a 2D canvas context");

  const modulePx = pixels / side;
  canvas.width = pixels;
  canvas.height = pixels;
  context.fillStyle = light;
  context.fillRect(0, 0, pixels, pixels);
  context.fillStyle = dark;
  context.beginPath();
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) {
      if (!qr.getModule(x, y)) continue;
      const left = (x + border) * modulePx;
      const top = (y + border) * modulePx;
      const corners = moduleCorners(qr, x, y, radius, style);
      if (corners.every((corner) => corner === 0)) context.rect(left, top, modulePx, modulePx);
      else context.roundRect(left, top, modulePx, modulePx, corners.map((corner) => corner * modulePx));
    }
  }
  context.fill();
}
