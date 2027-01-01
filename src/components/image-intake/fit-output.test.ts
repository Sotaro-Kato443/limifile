import { describe, expect, it } from "vitest";
import { fitFixture, fixtureBytes } from "../../../test/fixtures/fit-images";
import { fitWebp } from "../../../test/fixtures/fit-webp";
import { syntheticCandidate } from "../../../test/fixtures/fit-candidate";
import { FIT_OUTPUT, readFitOutputDimensions } from "./fit-output";
import { verifyFitCandidate } from "./verify-fit-candidate";
import { targetFitOutputFileName } from "./target-fit-output-filename";
import type { TargetFitEncodedCandidate, TargetFitRequest } from "./target-fit-types";

const request: TargetFitRequest = {
  targetWidth: 5,
  targetHeight: 3,
  minBytes: 1,
  maxBytes: 50000,
  fitMode: "contain",
  background: { r: 255, g: 255, b: 255 },
  containApproval: { sourceWidth: 5, sourceHeight: 3, padding: false, upscaling: false },
  outputFormat: "png",
};
const png = fixtureBytes(fitFixture.transparent);
const jpg = syntheticCandidate(100, 5, 3);
const candidate: TargetFitEncodedCandidate = {
  outputBuffer: png.buffer,
  width: 5,
  height: 3,
  quality: 1,
  bytes: png.byteLength,
  mimeType: "image/png",
  upscaled: false,
};

describe("composite output verification", () => {
  it.each([
    [png, "png", 5, 3],
    [fixtureBytes(fitWebp.lossy), "webp", 8, 4],
    [fixtureBytes(fitWebp.lossless), "webp", 8, 4],
    [fixtureBytes(fitWebp.transparent), "webp", 8, 4],
    [new Uint8Array(jpg.jpegBuffer), "jpeg", 5, 3],
  ] as const)("reads exact static container and dimensions %#", (bytes, format, width, height) => {
    expect(readFitOutputDimensions(bytes, format)).toMatchObject({ width, height });
  });
  it.each([
    [fixtureBytes(fitFixture.animated), "png"],
    [fixtureBytes(fitWebp.animated), "webp"],
    [png.slice(0, -1), "png"],
    [fixtureBytes(fitWebp.transparent).slice(0, -1), "webp"],
    [new Uint8Array(jpg.jpegBuffer).slice(0, -1), "jpeg"],
    [png, "jpeg"],
    [png, "webp"],
    [fixtureBytes(fitWebp.transparent), "png"],
  ] as const)("rejects mislabeled, animated or incomplete output %#", (bytes, format) => {
    expect(readFitOutputDimensions(bytes, format)).toBeNull();
  });
  it.each([
    { mimeType: "image/webp" },
    { mimeType: "" },
    { bytes: png.byteLength + 1 },
    { width: 4 },
    { upscaled: true },
    { quality: NaN },
    { outputBuffer: fixtureBytes(fitFixture.animated).buffer },
    { jpegBuffer: jpg.jpegBuffer },
  ])("rejects inconsistent result properties %#", (overrides) => {
    expect(
      verifyFitCandidate(
        { ...candidate, ...overrides } as TargetFitEncodedCandidate,
        request,
        "done",
      ),
    ).toBeNull();
  });
  it("requires transmitted classification to agree with measured bytes and format", () => {
    const range = {
      ...request,
      minBytes: png.byteLength,
      maxBytes: png.byteLength + 1,
      upperComparator: "lt" as const,
    };
    expect(verifyFitCandidate(candidate, range, "done")?.blob).toMatchObject({
      size: png.byteLength,
      type: "image/png",
    });
    expect(verifyFitCandidate(candidate, range, "unreachable")).toBeNull();
    const below = { ...range, minBytes: png.byteLength + 1, maxBytes: png.byteLength + 2 };
    expect(verifyFitCandidate(candidate, below, "done")).toBeNull();
    expect(verifyFitCandidate(candidate, below, "unreachable")?.checklist.size.ok).toBe(false);
    expect(verifyFitCandidate(jpg, request, "done")).toBeNull();
  });
  it.each(["jpeg", "png", "webp"] as const)(
    "keeps name extension, preview label and MIME aligned: %s",
    (format) => {
      const { extension, mime, label } = FIT_OUTPUT[format];
      expect(targetFitOutputFileName("folder.photo.heic", format)).toBe(
        `folder.photo.${extension}`,
      );
      expect(mime).toBe(`image/${format}`);
      expect(label).toBe({ jpeg: "JPG", png: "PNG", webp: "WebP" }[format]);
    },
  );
});
