import type { TargetFitCandidate } from "../../src/components/image-intake/target-fit-types";

/** Header/length fixture for the post-message guard; actual decodability is independently checked in the worker. */
export function syntheticCandidate(bytes: number, width = 200, height = 100): TargetFitCandidate {
  const jpeg = new Uint8Array(bytes);
  jpeg.set([255, 216, 255, 192, 0, 7, 8, height >> 8, height & 255, width >> 8, width & 255]);
  jpeg.set([255, 217], bytes - 2);
  return {
    jpegBuffer: jpeg.buffer,
    width,
    height,
    quality: 0.8,
    bytes,
    mimeType: "image/jpeg",
    upscaled: false,
  };
}
