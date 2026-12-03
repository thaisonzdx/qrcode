import { describe, expect, test } from "vitest";

import { drawToCanvas, type QrCanvas } from "../src/canvas";
import { encodeQr } from "../src/index";

type Call = [string, ...unknown[]];

/** Minimal 2D canvas double that records drawing calls. */
function fakeCanvas() {
  const calls: Call[] = [];
  const fills: string[] = [];
  const context = {
    set fillStyle(value: string) {
      fills.push(value);
    },
    fillRect: (...args: unknown[]) => calls.push(["fillRect", ...args]),
    beginPath: () => calls.push(["beginPath"]),
    rect: (...args: unknown[]) => calls.push(["rect", ...args]),
    roundRect: (...args: unknown[]) => calls.push(["roundRect", ...args]),
    fill: () => calls.push(["fill"]),
  };
  const canvas = { width: 0, height: 0, getContext: () => context };
  return { canvas: canvas as unknown as QrCanvas, calls, fills };
}

const qr = encodeQr("canvas");
let darkModules = 0;
for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) if (qr.getModule(x, y)) darkModules++;

describe("drawToCanvas", () => {
  test("resizes the canvas and paints background then modules", () => {
    const { canvas, calls, fills } = fakeCanvas();
    drawToCanvas(qr, canvas, { scale: 2, dark: "#111", light: "#eee" });
    const pixels = (qr.size + 8) * 2;
    expect([canvas.width, canvas.height]).toEqual([pixels, pixels]);
    expect(fills).toEqual(["#eee", "#111"]);
    expect(calls[0]).toEqual(["fillRect", 0, 0, pixels, pixels]);
    expect(calls.filter(([name]) => name === "rect")).toHaveLength(darkModules);
    expect(calls.at(-1)).toEqual(["fill"]);
  });

  test("uses size over scale and offsets by the border", () => {
    const { canvas, calls } = fakeCanvas();
    drawToCanvas(qr, canvas, { size: (qr.size + 2) * 10, scale: 99, border: 1 });
    expect(canvas.width).toBe((qr.size + 2) * 10);
    // Top-left finder module sits one border module in.
    expect(calls.find(([name]) => name === "rect")).toEqual(["rect", 10, 10, 10, 10]);
  });

  test("rounds modules with roundRect when a radius is set", () => {
    const { canvas, calls } = fakeCanvas();
    drawToCanvas(qr, canvas, { radius: 0.5, style: "dots", scale: 4 });
    const rounded = calls.filter(([name]) => name === "roundRect");
    expect(rounded).toHaveLength(darkModules);
    expect(rounded[0][5]).toEqual([2, 2, 2, 2]);
  });

  test("validates options and context", () => {
    expect(() => drawToCanvas(qr, fakeCanvas().canvas, { radius: 1 })).toThrow(RangeError);
    const broken = { width: 0, height: 0, getContext: () => null } as unknown as QrCanvas;
    expect(() => drawToCanvas(qr, broken)).toThrow("2D canvas context");
  });
});
