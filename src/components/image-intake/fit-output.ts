import { detectStaticFitWebp } from "./fit-static-webp";
import { readDeclaredDimensions } from "./image-header-dimensions";
import { readPngChunks } from "./png-chunks";

export type FitOutputFormat = "jpeg" | "png" | "webp";

export const FIT_OUTPUT = {
  jpeg: { mime: "image/jpeg", extension: "jpg", label: "JPG" },
  png: { mime: "image/png", extension: "png", label: "PNG" },
  webp: { mime: "image/webp", extension: "webp", label: "WebP" },
} as const;

/** Check the transferred file's exact kind and container before trusting any dimensions.
 * A header is not a full decode: the worker also independently decodes the actual Blob.
 */
export function readFitOutputDimensions(bytes: Uint8Array, format: FitOutputFormat) {
  if (format === "jpeg") {
    if (
      bytes.length < 6 ||
      bytes[0] !== 0xff ||
      bytes[1] !== 0xd8 ||
      bytes[2] !== 0xff ||
      bytes.at(-2) !== 0xff ||
      bytes.at(-1) !== 0xd9
    )
      return null;
  } else if (format === "png") {
    const chunks = readPngChunks(bytes);
    if (
      typeof chunks === "string" ||
      chunks.some(({ type }) => type === "acTL" || type === "fcTL" || type === "fdAT") ||
      !chunks.some(({ type, dataStart, dataEnd }) => type === "IDAT" && dataEnd > dataStart)
    )
      return null;
  } else if (detectStaticFitWebp(bytes) !== "static") {
    return null;
  }
  return readDeclaredDimensions(bytes, format);
}
