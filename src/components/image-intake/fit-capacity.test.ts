import { describe, expect, it } from "vitest";
import {
  effectiveFitMax,
  fitCapacityMiss,
  isValidFitCapacity,
  rangeFitProbes,
} from "./fit-capacity";
import { parseFitInput, sameFitConditions, type FitInput } from "./fit-constraints";

const initial: FitInput = { width: "20", height: "10", cap: "1", unit: "KB" };

describe("composite target byte conditions", () => {
  it.each([
    [{ maxBytes: 1 }, true],
    [{ maxBytes: 1, upperComparator: "lt" }, false],
    [{ maxBytes: 2, minBytes: 1, upperComparator: "lt" }, true],
    [{ maxBytes: 2, minBytes: 2, upperComparator: "lt" }, false],
    [{ maxBytes: 2, minBytes: 2 }, true],
    [{ maxBytes: 1, minBytes: 2 }, false],
    [{ maxBytes: 1.5 }, false],
    [{ maxBytes: 0 }, false],
    [{ maxBytes: 50_000_000 }, true],
    [{ maxBytes: 50_000_001 }, false],
    [{ maxBytes: 50, minBytes: 0 }, false],
    [{ maxBytes: 50, minBytes: 2.5 }, false],
  ] as const)("validates exact whole-byte conditions %j (%s)", (input, valid) => {
    expect(isValidFitCapacity(input)).toBe(valid);
  });
  it("keeps strict input threshold separate from the integer search bound", () => {
    const req = parseFitInput({ ...initial, min: "0.000999", minUnit: "MB", comparison: "lt" });
    expect(req.ok).toBe(true);
    if (!req.ok) return;
    expect(req.request).toMatchObject({ minBytes: 999, maxBytes: 1000, upperComparator: "lt" });
    expect(effectiveFitMax(req.request)).toBe(999);
    expect(fitCapacityMiss(req.request, 998)).toEqual({ kind: "under", bytes: 1 });
    expect(fitCapacityMiss(req.request, 999)).toBeNull();
    expect(fitCapacityMiss(req.request, 1000)).toEqual({ kind: "over", bytes: 1 });
  });
  it.each([
    [{ cap: "0.001", comparison: "lt" }, "capacityRange"],
    [{ min: "1.001" }, "capacityRange"],
    [{ min: "1", comparison: "lt" }, "capacityRange"],
    [{ min: "0.0001" }, "minimum"],
    [{ min: "-1" }, "minimum"],
    [{ min: "50001" }, "minimum"],
    [{ cap: "" }, "cap"],
  ] as const)("rejects contradictory or non-integer form inputs %j", (patch, error) => {
    expect(parseFitInput({ ...initial, ...patch })).toEqual({ ok: false, error });
  });
  it("normalizes empty minimum and equivalent units without collapsing < and ≤", () => {
    const original = parseFitInput(initial);
    const blank = parseFitInput({ ...initial, min: "  ", minUnit: "MB" });
    const minA = parseFitInput({ ...initial, min: "0.999", comparison: "lt" });
    const minB = parseFitInput({
      ...initial,
      min: "0.000999",
      minUnit: "MB",
      cap: "0.001",
      unit: "MB",
      comparison: "lt",
    });
    const atMost = parseFitInput({ ...initial, min: "0.999", cap: "0.999", comparison: "lte" });
    if (!original.ok || !blank.ok || !minA.ok || !minB.ok || !atMost.ok)
      throw new Error("bad fixture");
    expect(sameFitConditions(original.request, blank.request)).toBe(true);
    expect(sameFitConditions(minA.request, minB.request)).toBe(true);
    expect(sameFitConditions(minB.request, atMost.request)).toBe(false);
  });
  it("probes descending qualities with no more interior attempts than the existing budget", () => {
    const proposals = [...rangeFitProbes(0.35, 0.92, 8)];
    expect(proposals).toHaveLength(8);
    for (const [i, value] of proposals.entries()) {
      expect(value).toBeGreaterThan(0.35);
      expect(value).toBeLessThan(i === 0 ? 0.92 : proposals[i - 1]);
    }
  });
});
