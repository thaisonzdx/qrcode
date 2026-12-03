import { Ecc, QrCode, QrSegment } from "./qrcodegen";

/** Error correction level. Higher levels survive more damage but hold less data. */
export type EccLevel = "low" | "medium" | "quartile" | "high";

const ECC: Record<EccLevel, Ecc> = {
  low: Ecc.LOW,
  medium: Ecc.MEDIUM,
  quartile: Ecc.QUARTILE,
  high: Ecc.HIGH,
};

const ECC_NAMES: readonly EccLevel[] = ["low", "medium", "quartile", "high"];

export interface EncodeOptions {
  /** Error correction level. Default `"medium"`. */
  ecc?: EccLevel;
  /** Smallest QR version (size) to consider, 1 to 40. Default 1. */
  minVersion?: number;
  /** Largest QR version (size) to consider, 1 to 40. Default 40. */
  maxVersion?: number;
  /** Mask pattern 0 to 7, or -1 to pick automatically. Default -1. */
  mask?: number;
  /** Raise the error correction level for free when the data still fits. Default true. */
  boostEcc?: boolean;
}

/** Data payloads accepted by the generator. Strings are encoded as UTF-8 when needed. */
export type QrInput = string | Uint8Array | ReadonlyArray<number>;

/**
 * Encodes data into a QR Code. Pure computation, so it runs in browsers,
 * Node.js, edge runtimes and React Server Components alike.
 *
 * @throws RangeError when the data does not fit in `maxVersion`, or an option is out of range.
 */
export function encodeQr(data: QrInput, options: EncodeOptions = {}): QrCode {
  const {
    ecc = "medium",
    minVersion = QrCode.MIN_VERSION,
    maxVersion = QrCode.MAX_VERSION,
    mask = -1,
    boostEcc = true,
  } = options;

  const level = ECC[ecc];
  if (level === undefined)
    throw new RangeError(`Unknown error correction level: ${ecc}`);

  const segments =
    typeof data === "string"
      ? QrSegment.makeSegments(data)
      : [QrSegment.makeBytes(Array.from(data))];

  return QrCode.encodeSegments(segments, level, minVersion, maxVersion, mask, boostEcc);
}

/** Name of the error correction level a symbol was actually encoded with (may exceed the request when `boostEcc` is on). */
export function eccLevelOf(qr: QrCode): EccLevel {
  return ECC_NAMES[qr.errorCorrectionLevel.ordinal];
}

/**
 * Returns the modules as a row-major grid (`true` = dark), including the quiet
 * zone. Useful for rendering with any UI toolkit.
 */
export function toMatrix(qr: QrCode, border: number = 4): boolean[][] {
  assertBorder(border);
  const side = qr.size + border * 2;
  const matrix: boolean[][] = [];
  for (let y = 0; y < side; y++) {
    const row: boolean[] = [];
    for (let x = 0; x < side; x++) row.push(qr.getModule(x - border, y - border));
    matrix.push(row);
  }
  return matrix;
}

/** @internal */
export function assertBorder(border: number): void {
  if (border < 0 || !Number.isInteger(border))
    throw new RangeError("Border must be a non-negative integer");
}
