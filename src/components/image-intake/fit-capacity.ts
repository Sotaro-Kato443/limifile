/** Optional extensions are only sent by the composite-condition form. */
export interface FitCapacityCondition {
  maxBytes: number;
  minBytes?: number;
  upperComparator?: "lt";
}

export const MAX_FIT_OUTPUT_BYTES = 50_000_000;

export function effectiveFitMax(condition: FitCapacityCondition): number {
  return condition.maxBytes - Number(condition.upperComparator === "lt");
}

export function isValidFitCapacity(condition: FitCapacityCondition): boolean {
  const wholeBytes = (value: number) =>
    Number.isInteger(value) && value >= 1 && value <= MAX_FIT_OUTPUT_BYTES;
  return (
    wholeBytes(condition.maxBytes) &&
    (condition.upperComparator === undefined || condition.upperComparator === "lt") &&
    effectiveFitMax(condition) >= 1 &&
    (condition.minBytes === undefined ||
      (wholeBytes(condition.minBytes) && condition.minBytes <= effectiveFitMax(condition)))
  );
}

export function fitCapacityMiss(condition: FitCapacityCondition, bytes: number) {
  if (condition.minBytes !== undefined && bytes < condition.minBytes) {
    return { kind: "under" as const, bytes: condition.minBytes - bytes };
  }
  const max = effectiveFitMax(condition);
  return bytes > max ? { kind: "over" as const, bytes: bytes - max } : null;
}

/** Visit the quality interval even when measured sizes are not monotone. The endpoints are
 * already probed, and the shared legacy iteration limit also bounds the number of interiors. */
export function* rangeFitProbes(lo: number, hi: number, iterations: number) {
  for (let i = iterations; i >= 1; i--) yield lo + ((hi - lo) * i) / (iterations + 1);
}
