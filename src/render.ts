import { assertBorder } from "./encode";
import type { QrCode } from "./qrcodegen";

/** How `radius` is applied to modules. */
export type ModuleStyle = "smooth" | "dots";

export interface RenderOptions {
  /** Quiet zone width in modules. The spec requires at least 4. Default 4. */
  border?: number;
  /** Pixels per module. Default 8. */
  scale?: number;
  /** Total image size in pixels, quiet zone included. Overrides `scale` when set. */
  size?: number;
  /** Background color. Default `"#ffffff"`. */
  light?: string;
  /** Foreground color. Default `"#000000"`. */
  dark?: string;
  /** Corner radius of each module, 0 (square) to 0.5 (circle). Default 0. */
  radius?: number;
  /** `"smooth"` keeps neighboring modules joined, `"dots"` rounds every module on its own. Default `"smooth"`. */
  style?: ModuleStyle;
}

/** @internal Render options with defaults applied and ranges checked. */
export interface ResolvedRenderOptions extends Required<Omit<RenderOptions, "size">> {
  /** Edge length of the whole image in pixels. */
  pixels: number;
  /** Edge length of the whole image in modules, quiet zone included. */
  side: number;
}

/** @internal */
export function resolveRenderOptions(qr: QrCode, options: RenderOptions): ResolvedRenderOptions {
  const {
    border = 4,
    scale = 8,
    size,
    light = "#ffffff",
    dark = "#000000",
    radius = 0,
    style = "smooth",
  } = options;
  assertBorder(border);
  if (!(scale > 0)) throw new RangeError("Scale must be positive");
  if (size !== undefined && !(size > 0)) throw new RangeError("Size must be positive");
  if (!(radius >= 0 && radius <= 0.5)) throw new RangeError("Radius must be between 0 and 0.5");
  if (style !== "smooth" && style !== "dots") throw new RangeError(`Unknown module style: ${style}`);

  const side = qr.size + border * 2;
  return {
    border,
    scale,
    light,
    dark,
    radius,
    style,
    side,
    pixels: Math.round(size ?? side * scale),
  };
}

/** @internal Corner radii in `[top-left, top-right, bottom-right, bottom-left]` order. */
export type Corners = [number, number, number, number];

/**
 * @internal
 * In "smooth" mode a corner is only rounded where both of its edges face light
 * modules, so runs stay solid; in "dots" mode every module is rounded on its own.
 */
export function moduleCorners(
  qr: QrCode,
  x: number,
  y: number,
  radius: number,
  style: ModuleStyle,
): Corners {
  if (radius === 0) return [0, 0, 0, 0];
  if (style === "dots") return [radius, radius, radius, radius];
  const top = qr.getModule(x, y - 1);
  const right = qr.getModule(x + 1, y);
  const bottom = qr.getModule(x, y + 1);
  const left = qr.getModule(x - 1, y);
  return [
    top || left ? 0 : radius,
    top || right ? 0 : radius,
    bottom || right ? 0 : radius,
    bottom || left ? 0 : radius,
  ];
}
