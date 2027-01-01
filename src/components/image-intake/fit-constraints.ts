import { isValidFitCapacity, MAX_FIT_OUTPUT_BYTES } from "./fit-capacity";
import { validateDeclaredDimensions } from "./decode-safety";
import { computeContainLayout } from "./target-fit-geometry";
import { DEFAULT_RASTER_BACKGROUND } from "./raster-convert-types";
import type { FitDimensionLimits, TargetFitRequest } from "./target-fit-types";
import type { FitOutputFormat } from "./fit-output";
import type { ImageDimensions } from "./types";

export const MAX_FIT_EDGE = 8000;
export { MAX_FIT_OUTPUT_BYTES };
export type SizeUnit = "KB" | "MB";
export type DimensionMode = "exact" | "bounds";
const CAP_DECIMAL_PLACES = { KB: 3, MB: 6 } as const;
export interface FitInput {
  mode?: DimensionMode;
  width: string;
  height: string;
  cap: string;
  unit: SizeUnit;
  min?: string;
  minUnit?: SizeUnit;
  comparison?: "lte" | "lt";
  output?: FitOutputFormat;
}
export type FitInputError =
  "width" | "height" | "pixels" | "cap" | "bounds" | "proportion" | "minimum" | "capacityRange";
export type FitInputResult =
  { ok: true; request: TargetFitRequest } | { ok: false; error: FitInputError };

function parsePixels(raw: string): number | null {
  const value = raw.trim();
  if (!/^\d{1,12}$/.test(value)) return null;
  const px = Number(value);
  return px >= 1 && px <= MAX_FIT_EDGE ? px : null;
}

/** Convert decimal units to exact integer bytes without floating point rounding. */
export function parseFitCap(raw: string, unit: SizeUnit): number | null {
  if (unit !== "KB" && unit !== "MB") return null;
  const match = /^(\d{0,12})(?:\.(\d{1,12}))?$/.exec(raw.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const places = CAP_DECIMAL_PLACES[unit];
  const fraction = match[2] ?? "";
  if (/[1-9]/.test(fraction.slice(places))) return null;
  const bytes =
    Number(match[1]) * 10 ** places + Number(fraction.slice(0, places).padEnd(places, "0"));
  return Number.isSafeInteger(bytes) && bytes >= 1 && bytes <= MAX_FIT_OUTPUT_BYTES ? bytes : null;
}

/** Format an already validated whole-byte cap without fractional arithmetic. */
export function formatFitCap(bytes: number, unit: SizeUnit): string {
  const places = CAP_DECIMAL_PLACES[unit];
  const digits = String(bytes).padStart(places + 1, "0");
  const whole = digits.slice(0, -places);
  const fraction = digits.slice(-places).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}

/**
 * Choose the largest scale <= 1 satisfying the supplied bounds. With validated integers,
 * cross-products are exact, and floor introduces less than one pixel of rounding per side.
 */
export function computeBoundedFit(
  source: ImageDimensions,
  limits: FitDimensionLimits,
): ImageDimensions | null {
  if (!source || validateDeclaredDimensions(source) || !limits) return null;
  const { maxWidth, maxHeight } = limits;
  const valid = (n: number | null) =>
    n === null || (Number.isInteger(n) && n >= 1 && n <= MAX_FIT_EDGE);
  if ((maxWidth === null && maxHeight === null) || !valid(maxWidth) || !valid(maxHeight)) {
    return null;
  }

  let numerator = 1;
  let denominator = 1;
  if (maxWidth !== null && maxWidth < source.width) {
    numerator = maxWidth;
    denominator = source.width;
  }
  if (maxHeight !== null && maxHeight * denominator < numerator * source.height) {
    numerator = maxHeight;
    denominator = source.height;
  }
  const width = Math.floor((source.width * numerator) / denominator);
  const height = Math.floor((source.height * numerator) / denominator);
  if (
    width > MAX_FIT_EDGE ||
    height > MAX_FIT_EDGE ||
    validateDeclaredDimensions({ width, height })
  ) {
    return null;
  }
  return { width, height };
}

export function parseFitInput(input: FitInput, source?: ImageDimensions): FitInputResult {
  const bounded = input.mode === "bounds";
  const widthBlank = input.width.trim() === "";
  const heightBlank = input.height.trim() === "";
  const limitWidth = parsePixels(input.width);
  const limitHeight = parsePixels(input.height);
  if (limitWidth === null && !(bounded && widthBlank)) return { ok: false, error: "width" };
  if (limitHeight === null && !(bounded && heightBlank)) return { ok: false, error: "height" };

  const limits = bounded ? { maxWidth: limitWidth, maxHeight: limitHeight } : undefined;
  if (limits && widthBlank && heightBlank) return { ok: false, error: "bounds" };
  const size = limits
    ? source && computeBoundedFit(source, limits)
    : { width: limitWidth!, height: limitHeight! };
  if (!size) return { ok: false, error: "proportion" };
  if (validateDeclaredDimensions(size)) return { ok: false, error: "pixels" };

  const maxBytes = parseFitCap(input.cap, input.unit);
  if (maxBytes === null) return { ok: false, error: "cap" };
  const min = input.min?.trim() ?? "";
  const minBytes = min ? parseFitCap(min, input.minUnit ?? "KB") : undefined;
  if (minBytes === null) return { ok: false, error: "minimum" };
  const capacity = {
    maxBytes,
    ...(minBytes === undefined ? {} : { minBytes }),
    ...(input.comparison === "lt" ? { upperComparator: "lt" as const } : {}),
  };
  if (!isValidFitCapacity(capacity)) return { ok: false, error: "capacityRange" };
  return {
    ok: true,
    request: {
      targetWidth: size.width,
      targetHeight: size.height,
      ...capacity,
      ...(input.output === "png" || input.output === "webp" ? { outputFormat: input.output } : {}),
      fitMode: "contain",
      background: DEFAULT_RASTER_BACKGROUND,
      ...(limits ? { dimensionLimits: limits } : {}),
    },
  };
}

export function sameFitConditions(a: TargetFitRequest, b: TargetFitRequest): boolean {
  return (
    a.targetWidth === b.targetWidth &&
    a.targetHeight === b.targetHeight &&
    a.maxBytes === b.maxBytes &&
    a.minBytes === b.minBytes &&
    a.upperComparator === b.upperComparator &&
    a.outputFormat === b.outputFormat &&
    a.fitMode === b.fitMode &&
    a.dimensionLimits?.maxWidth === b.dimensionLimits?.maxWidth &&
    a.dimensionLimits?.maxHeight === b.dimensionLimits?.maxHeight &&
    a.background.r === b.background.r &&
    a.background.g === b.background.g &&
    a.background.b === b.background.b
  );
}

export function fitAdjustments(source: ImageDimensions, request: TargetFitRequest) {
  if (request.dimensionLimits) return { padding: false, upscaling: false };
  const { targetWidth, targetHeight } = request;
  const layout = computeContainLayout(source.width, source.height, targetWidth, targetHeight);
  return {
    padding: layout.drawWidth !== targetWidth || layout.drawHeight !== targetHeight,
    upscaling: layout.upscaled,
  };
}
