import { validateDeclaredDimensions } from "./decode-safety";
import { readWebpChunkDimensions } from "./image-header-dimensions";
import { readWebpChunks } from "./webp-riff";
import { detectWebpAnimation } from "./webp-animation-detection";

/** STEP5B opt-in: verify both the canvas and the single actual frame before decode. */
export function detectStaticFitWebp(
  bytes: Uint8Array,
): "static" | "animated" | "invalid" | "unsafe" {
  const motion = detectWebpAnimation(bytes);
  if (motion === "animated") return motion;
  if (motion !== "static") return "invalid";
  const chunks = readWebpChunks(bytes);
  if (typeof chunks === "string") return "invalid";
  const frames = chunks.filter(({ fourCC }) => fourCC === "VP8 " || fourCC === "VP8L");
  const canvases = chunks.filter(({ fourCC }) => fourCC === "VP8X");
  if (frames.length !== 1 || canvases.length > 1) return "invalid";
  const [frame] = frames;
  const [canvas] = canvases;
  const measures = readWebpChunkDimensions(bytes, frame);
  if (!measures) return "invalid";
  if (validateDeclaredDimensions(measures)) return "unsafe";
  if (canvas) {
    const { payloadStart: start, payloadEnd: end } = canvas;
    if (
      chunks[0] !== canvas ||
      end - start !== 10 ||
      (bytes[start] & 0xc1) !== 0 ||
      bytes[start + 1] !== 0 ||
      bytes[start + 2] !== 0 ||
      bytes[start + 3] !== 0
    )
      return "invalid";
    const extent = readWebpChunkDimensions(bytes, canvas);
    if (!extent) return "invalid";
    if (validateDeclaredDimensions(extent)) return "unsafe";
    if (extent.width !== measures.width || extent.height !== measures.height) return "invalid";
  }
  // VP8L specifies a version of 0 in the high three bits.
  if (frame.fourCC === "VP8L" && (bytes[frame.payloadStart + 4] & 0xe0) !== 0) return "invalid";
  // Static VP8 must be a key frame; interframes have no standalone raster.
  if (frame.fourCC === "VP8 " && (bytes[frame.payloadStart] & 1) !== 0) return "invalid";
  return "static";
}
