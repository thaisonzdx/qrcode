import { expect, test } from "vitest";

import { Ecc, QrCode } from "../src/index";

test("encodes text with the vendored core", () => {
  const qr = QrCode.encodeText("HELLO WORLD", Ecc.QUARTILE);
  expect(qr.version).toBe(1);
  expect(qr.size).toBe(21);
});
