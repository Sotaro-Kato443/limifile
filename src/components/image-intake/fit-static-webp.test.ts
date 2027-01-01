import { describe, expect, it } from "vitest";
import { fitWebp } from "../../../test/fixtures/fit-webp";
import { fixtureBytes } from "../../../test/fixtures/fit-images";
import { detectStaticFitWebp } from "./fit-static-webp";

describe("STEP 5B static WebP header gate", () => {
  it.each(["lossy", "lossless", "transparent"] as const)("accepts %s", (kind) =>
    expect(detectStaticFitWebp(fixtureBytes(fitWebp[kind]))).toBe("static"),
  );
  it("rejects a genuine animated WebP", () => {
    expect(detectStaticFitWebp(fixtureBytes(fitWebp.animated))).toBe("animated");
  });
  it("rejects a one-byte RIFF truncation and a non-WebP", () => {
    expect(detectStaticFitWebp(fixtureBytes(fitWebp.lossy).slice(0, -1))).toBe("invalid");
    expect(detectStaticFitWebp(new Uint8Array([0xff, 0xd8, 0xff]))).toBe("invalid");
  });
  it("rejects an oversized extended canvas before decode", () => {
    const bytes = fixtureBytes(fitWebp.transparent);
    bytes[26] = 0xff;
    expect(detectStaticFitWebp(bytes)).toBe("unsafe");
  });
  it("rejects a canvas that contradicts the frame dimensions", () => {
    const bytes = fixtureBytes(fitWebp.transparent);
    bytes[24] += 1;
    expect(detectStaticFitWebp(bytes)).toBe("invalid");
  });
  it("rejects an oversized compressed frame concealed behind a small canvas", () => {
    const bytes = fixtureBytes(fitWebp.transparent);
    const tag = new TextDecoder().decode(bytes).indexOf("VP8 ");
    expect(tag).toBeGreaterThan(0);
    // Locate the chunk using byte positions, not UTF-8 decoded lengths.
    const offset =
      bytes.findIndex((v, i) => v === 86 && bytes.slice(i, i + 4).join() === "86,80,56,32") + 8;
    bytes.set([0xff, 0x3f, 0xff, 0x3f], offset + 6);
    expect(detectStaticFitWebp(bytes)).toBe("unsafe");
  });
});
