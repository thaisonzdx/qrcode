/**
 * Cross-checks the vendored encoder against Project Nayuki's upstream
 * TypeScript implementation (namespace-style, not an ES module).
 *
 * The reference lives outside this repo. Point QRCODEGEN_REFERENCE at
 * upstream's `typescript-javascript/qrcodegen.ts`; by default the test looks
 * in `../.local/QR-Code-generator`. It is skipped when the file is missing.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { transformSync } from "esbuild";
import { describe, expect, test } from "vitest";

import { Ecc, QrCode, QrSegment, encodeQr, type EccLevel } from "../src/index";

const referencePath = resolve(
  process.env.QRCODEGEN_REFERENCE ??
    fileURLToPath(new URL("../../.local/QR-Code-generator/typescript-javascript/qrcodegen.ts", import.meta.url)),
);
const hasReference = existsSync(referencePath);

interface ReferenceQr {
  version: number;
  size: number;
  mask: number;
  errorCorrectionLevel: { ordinal: number };
  getModule(x: number, y: number): boolean;
}

interface Reference {
  QrCode: {
    encodeSegments(
      segs: unknown[],
      ecl: unknown,
      minVersion: number,
      maxVersion: number,
      mask: number,
      boostEcl: boolean,
    ): ReferenceQr;
    Ecc: Record<"LOW" | "MEDIUM" | "QUARTILE" | "HIGH", unknown>;
  };
  QrSegment: {
    makeSegments(text: string): unknown[];
    makeBytes(data: number[]): unknown;
    makeEci(assignVal: number): unknown;
  };
}

function loadReference(): Reference {
  const { code } = transformSync(readFileSync(referencePath, "utf8"), { loader: "ts", format: "cjs" });
  return new Function(`${code}\nreturn qrcodegen;`)() as Reference;
}

const LEVELS: [EccLevel, keyof Reference["QrCode"]["Ecc"]][] = [
  ["low", "LOW"],
  ["medium", "MEDIUM"],
  ["quartile", "QUARTILE"],
  ["high", "HIGH"],
];

const TEXTS = [
  "",
  "0",
  "314159265358979323846264338327950288419716939937510",
  "HELLO WORLD $%*+-./:",
  "https://www.nayuki.io/page/qr-code-generator-library",
  "Xin chào thế giới — こんにちは 👋",
  "a".repeat(400),
];

const MASKS = [-1, 0, 1, 2, 3, 4, 5, 6, 7];

function snapshot(qr: ReferenceQr | QrCode) {
  const rows: string[] = [];
  for (let y = 0; y < qr.size; y++) {
    let row = "";
    for (let x = 0; x < qr.size; x++) row += qr.getModule(x, y) ? "1" : "0";
    rows.push(row);
  }
  return {
    version: qr.version,
    size: qr.size,
    mask: qr.mask,
    ecc: qr.errorCorrectionLevel.ordinal,
    rows,
  };
}

describe.skipIf(!hasReference)("parity with the reference implementation", () => {
  const ref = hasReference ? loadReference() : (undefined as never);

  describe.each(LEVELS)("ecc %s", (level, refLevel) => {
    test.each(TEXTS.map((text) => [text.length > 40 ? `${text.slice(0, 37)}...` : text, text]))(
      "text %j matches for every mask, with and without boosting",
      (_label, text) => {
        for (const mask of MASKS) {
          for (const boostEcc of [true, false]) {
            const expected = ref.QrCode.encodeSegments(
              ref.QrSegment.makeSegments(text),
              ref.QrCode.Ecc[refLevel],
              1,
              40,
              mask,
              boostEcc,
            );
            const actual = encodeQr(text, { ecc: level, mask, boostEcc });
            expect(snapshot(actual)).toEqual(snapshot(expected));
          }
        }
      },
    );
  });

  test("raw bytes and forced versions match", () => {
    const bytes = Array.from({ length: 256 }, (_, i) => (i * 37) & 0xff);
    for (const [level, refLevel] of LEVELS) {
      for (const version of [1, 7, 10, 27, 40]) {
        const data = bytes.slice(0, version === 1 ? 7 : 256);
        const expected = ref.QrCode.encodeSegments(
          [ref.QrSegment.makeBytes(data)],
          ref.QrCode.Ecc[refLevel],
          version,
          40,
          -1,
          true,
        );
        const actual = encodeQr(Uint8Array.from(data), { ecc: level, minVersion: version });
        expect(snapshot(actual)).toEqual(snapshot(expected));
      }
    }
  });

  test("hand-built segments match, including ECI", () => {
    const expected = ref.QrCode.encodeSegments(
      [ref.QrSegment.makeEci(26), ...ref.QrSegment.makeSegments("ĐÀ NẴNG 2026")],
      ref.QrCode.Ecc.MEDIUM,
      1,
      40,
      -1,
      true,
    );
    const actual = QrCode.encodeSegments(
      [QrSegment.makeEci(26), ...QrSegment.makeSegments("ĐÀ NẴNG 2026")],
      Ecc.MEDIUM,
    );
    expect(snapshot(actual)).toEqual(snapshot(expected));
  });
});

test.runIf(!hasReference)("reference implementation not found (parity skipped)", () => {
  console.warn(`QR reference not found at ${referencePath}; set QRCODEGEN_REFERENCE to enable parity tests.`);
});
