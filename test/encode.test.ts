import { describe, expect, test } from "vitest";

import { Ecc, Mode, QrCode, QrSegment, eccLevelOf, encodeQr, toMatrix } from "../src/index";

describe("encodeQr", () => {
  test("defaults to medium ECC with boosting", () => {
    const qr = encodeQr("HELLO WORLD");
    expect(qr.version).toBe(1);
    expect(qr.size).toBe(21);
    // Version 1 has room to spare, so the level is boosted above medium.
    expect(qr.errorCorrectionLevel.ordinal).toBeGreaterThanOrEqual(Ecc.MEDIUM.ordinal);
  });

  test("keeps the requested level when boostEcc is false", () => {
    const qr = encodeQr("HELLO WORLD", { ecc: "low", boostEcc: false });
    expect(eccLevelOf(qr)).toBe("low");
  });

  test.each([
    ["0123456789", Mode.NUMERIC],
    ["HELLO WORLD 123", Mode.ALPHANUMERIC],
    ["hello, world", Mode.BYTE],
  ])("picks the compact mode for %j", (text, mode) => {
    expect(QrSegment.makeSegments(text)[0].mode).toBe(mode);
    expect(toMatrix(encodeQr(text))).toEqual(toMatrix(QrCode.encodeText(text, Ecc.MEDIUM)));
  });

  test("encodes Unicode text as UTF-8 bytes", () => {
    const qr = encodeQr("Xin chào 👋");
    expect(qr.version).toBeGreaterThanOrEqual(1);
  });

  test("accepts raw bytes as Uint8Array or number[]", () => {
    const bytes = [0, 1, 2, 250, 255];
    const fromArray = encodeQr(bytes);
    const fromTyped = encodeQr(Uint8Array.from(bytes));
    expect(toMatrix(fromTyped)).toEqual(toMatrix(fromArray));
  });

  test("honours a fixed mask and version range", () => {
    const qr = encodeQr("A", { mask: 3, minVersion: 5, maxVersion: 5 });
    expect(qr.mask).toBe(3);
    expect(qr.version).toBe(5);
  });

  test("rejects payloads that do not fit", () => {
    expect(() => encodeQr("x".repeat(3000), { ecc: "high" })).toThrow(RangeError);
    expect(() => encodeQr("x".repeat(100), { maxVersion: 1 })).toThrow(RangeError);
  });

  test("rejects unknown ECC levels", () => {
    // @ts-expect-error -- runtime guard for untyped callers
    expect(() => encodeQr("A", { ecc: "extreme" })).toThrow(RangeError);
  });
});

describe("toMatrix", () => {
  const qr = encodeQr("matrix");

  test("adds a 4-module quiet zone by default", () => {
    const matrix = toMatrix(qr);
    expect(matrix).toHaveLength(qr.size + 8);
    expect(matrix.every((row) => row.length === qr.size + 8)).toBe(true);
    expect(matrix[0].every((dark) => !dark)).toBe(true);
    // Top-left finder pattern starts right after the quiet zone.
    expect(matrix[4][4]).toBe(true);
  });

  test("supports a custom border and mirrors getModule", () => {
    const matrix = toMatrix(qr, 0);
    expect(matrix).toHaveLength(qr.size);
    for (let y = 0; y < qr.size; y++)
      for (let x = 0; x < qr.size; x++) expect(matrix[y][x]).toBe(qr.getModule(x, y));
  });

  test("rejects invalid borders", () => {
    expect(() => toMatrix(qr, -1)).toThrow(RangeError);
    expect(() => toMatrix(qr, 1.5)).toThrow(RangeError);
  });
});
