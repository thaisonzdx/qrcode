import { expect, test } from "vitest";

import * as qrcode from "../src/index";

test("package entry loads", () => {
  expect(qrcode).toBeTypeOf("object");
});
