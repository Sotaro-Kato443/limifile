import { validateDeclaredDimensions } from "./decode-safety";
import { computeContainLayout } from "./target-fit-geometry";
import { DEFAULT_RASTER_BACKGROUND } from "./raster-convert-types";
import type { TargetFitRequest } from "./target-fit-types";
import type { ImageDimensions } from "./types";

export const MAX_FIT_EDGE = 8000;
export const MAX_FIT_OUTPUT_BYTES = 50_000_000;
export type SizeUnit = "KB" | "MB";
const CAP_DECIMAL_PLACES = { KB: 3, MB: 6 } as const;
export interface FitInput {
  width: string;
  height: string;
  cap: string;
  unit: SizeUnit;
}
export type FitInputError = "width" | "height" | "pixels" | "cap";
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

export function parseFitInput(input: FitInput): FitInputResult {
  const targetWidth = parsePixels(input.width);
  if (targetWidth === null) return { ok: false, error: "width" };
  const targetHeight = parsePixels(input.height);
  if (targetHeight === null) return { ok: false, error: "height" };
  if (validateDeclaredDimensions({ width: targetWidth, height: targetHeight })) {
    return { ok: false, error: "pixels" };
  }
  const maxBytes = parseFitCap(input.cap, input.unit);
  if (maxBytes === null) return { ok: false, error: "cap" };
  return {
    ok: true,
    request: {
      targetWidth,
      targetHeight,
      maxBytes,
      fitMode: "contain",
      background: DEFAULT_RASTER_BACKGROUND,
    },
  };
}

export function sameFitConditions(a: TargetFitRequest, b: TargetFitRequest): boolean {
  return (
    a.targetWidth === b.targetWidth &&
    a.targetHeight === b.targetHeight &&
    a.maxBytes === b.maxBytes &&
    a.fitMode === b.fitMode &&
    a.background.r === b.background.r &&
    a.background.g === b.background.g &&
    a.background.b === b.background.b
  );
}

export function fitAdjustments(source: ImageDimensions, request: TargetFitRequest) {
  const { targetWidth, targetHeight } = request;
  const layout = computeContainLayout(source.width, source.height, targetWidth, targetHeight);
  return {
    padding: layout.drawWidth !== targetWidth || layout.drawHeight !== targetHeight,
    upscaling: layout.upscaled,
  };
}
