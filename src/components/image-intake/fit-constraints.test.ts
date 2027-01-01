import { describe, expect, it } from "vitest";
import {
  computeBoundedFit,
  parseFitCap,
  parseFitInput,
  sameFitConditions,
  fitAdjustments,
  type FitInput,
} from "./fit-constraints";
import { syntheticCandidate } from "../../../test/fixtures/fit-candidate";
import { verifyFitCandidate } from "./verify-fit-candidate";
import type { TargetFitCandidate, TargetFitRequest } from "./target-fit-types";

const valid: FitInput = { width: "200", height: "100", cap: "100", unit: "KB" };
const parsed = parseFitInput(valid);
if (!parsed.ok) throw new Error("fixture must be valid");
const request = parsed.request;

describe("exact input and white containment", () => {
  it.each(["", "NaN", "Infinity", "-1", "0", "1.2", "1e3", "8001", "１２"])(
    "rejects invalid width %j",
    (width) => {
      expect(parseFitInput({ ...valid, width })).toEqual({ ok: false, error: "width" });
    },
  );
  it.each(["", "0", "-11", "9000", "39.5"])("rejects invalid height %j", (height) => {
    expect(parseFitInput({ ...valid, height })).toEqual({ ok: false, error: "height" });
  });
  it("accepts exactly 1 and 8,000 px per side", () => {
    expect(parseFitInput({ ...valid, width: "1", height: "8000" })).toMatchObject({
      ok: true,
      request: { targetWidth: 1, targetHeight: 8000 },
    });
    expect(parseFitInput({ ...valid, width: "8000", height: "8000" })).toMatchObject({ ok: true });
  });
  it.each([
    ["100", "KB", 100_000],
    ["99.999", "KB", 99_999],
    ["100.001", "KB", 100_001],
    [".000001", "MB", 1],
    ["0.0010000", "KB", 1],
    ["0.100001", "MB", 100_001],
    ["50", "MB", 50_000_000],
  ] as const)("parses %s %s as exactly %d bytes", (value, unit, expected) => {
    expect(parseFitCap(value, unit)).toBe(expected);
  });
  it.each([
    "",
    "NaN",
    "Infinity",
    "-1",
    "1e2",
    ".",
    "0",
    "0.0000005",
    "50.000001",
    "1,2",
    "0x10",
    "1000000000000",
  ])("rejects invalid cap %j", (value) => {
    expect(parseFitCap(value, "MB")).toBeNull();
  });
  it("treats equivalent spelling or KB/MB values as the same request", () => {
    const equivalent = parseFitInput({
      width: "0200",
      height: "00100",
      cap: "0.100000",
      unit: "MB",
    });
    expect(equivalent.ok && sameFitConditions(equivalent.request, request)).toBe(true);
    const oneMore = parseFitInput({ ...valid, cap: "100.001" });
    expect(oneMore.ok && sameFitConditions(oneMore.request, request)).toBe(false);
  });
  it.each([
    [{ width: 400, height: 200 }, false, false],
    [{ width: 100, height: 50 }, false, true],
    [{ width: 400, height: 400 }, true, false],
    [{ width: 50, height: 50 }, true, true],
  ] as const)("derives explicit consent requirements from %o", (source, padding, upscaling) => {
    expect(fitAdjustments(source, request)).toEqual({ padding, upscaling });
  });
});

describe("post-message guard using transferred bytes", () => {
  it.each([
    [99_999, "done", true],
    [100_000, "done", true],
    [100_001, "unreachable", false],
  ] as const)("checks a real Blob of exactly %d bytes", (bytes, status, ok) => {
    const result = verifyFitCandidate(syntheticCandidate(bytes), request, status);
    expect(result?.blob.size).toBe(bytes);
    expect(result?.checklist).toEqual({
      width: { ok: true, actual: 200, target: 200 },
      height: { ok: true, actual: 100, target: 100 },
      size: { ok, actualBytes: bytes, maxBytes: 100_000 },
      format: { ok: true, actual: "image/jpeg" },
    });
  });
  const badCases: [string, TargetFitCandidate, TargetFitRequest, "done" | "unreachable"][] = [
    ["claimed byte count", { ...syntheticCandidate(100_000), bytes: 99_999 }, request, "done"],
    ["claimed MIME", { ...syntheticCandidate(100_000), mimeType: "image/png" }, request, "done"],
    [
      "fake JPEG",
      { ...syntheticCandidate(100_000), jpegBuffer: new ArrayBuffer(100_000) },
      request,
      "done",
    ],
    [
      "missing EOI",
      {
        ...syntheticCandidate(100_000),
        jpegBuffer: syntheticCandidate(100_001).jpegBuffer.slice(0, 100_000),
      },
      request,
      "done",
    ],
    ["falsified width", { ...syntheticCandidate(100_000, 199), width: 200 }, request, "done"],
    ["falsified height", { ...syntheticCandidate(100_000, 200, 99), height: 100 }, request, "done"],
    ["wrong actual width", syntheticCandidate(100_001, 199), request, "unreachable"],
    ["wrong actual height", syntheticCandidate(100_001, 200, 99), request, "unreachable"],
    ["false pass", syntheticCandidate(100_001), request, "done"],
    ["false overflow", syntheticCandidate(100_000), request, "unreachable"],
  ];
  it.each(badCases)("rejects %s", (_label, candidate, requested, status) => {
    expect(verifyFitCandidate(candidate, requested, status)).toBeNull();
  });
});

describe("STEP 5B bounded output", () => {
  it.each([
    [800, 400, 301, null, 301, 150],
    [400, 800, null, 301, 150, 301],
    [800, 400, 300, 80, 160, 80],
    [800, 800, 101, 99, 99, 99],
    [200, 100, 8000, 8000, 200, 100],
    [1, 1, 1, null, 1, 1],
    [8000, 8000, null, 8000, 8000, 8000],
    [5, 3, 3, null, 3, 1],
  ] as const)("fits %d×%d within %s×%s → %d×%d", (width, height, maxWidth, maxHeight, w, h) => {
    expect(computeBoundedFit({ width, height }, { maxWidth, maxHeight })).toEqual({
      width: w,
      height: h,
    });
  });

  it.each([
    [800, 400, null, null],
    [800, 400, 0, 100],
    [800, 400, NaN, 100],
    [800, 400, Infinity, null],
    [800, 400, 1.1, null],
    [800, 400, null, 8001],
    [16384, 1, 1, null],
    [16384, 100, null, 100],
    [16384, 16384, 1, 1],
    [0, 1, 1, null],
  ] as const)(
    "refuses invalid or impossible %d×%d with %s×%s",
    (width, height, maxWidth, maxHeight) => {
      expect(computeBoundedFit({ width, height }, { maxWidth, maxHeight })).toBeNull();
    },
  );

  const source = { width: 200, height: 100 };
  const bounded = { mode: "bounds", width: "200", height: "", cap: "0.001", unit: "KB" } as const;

  it("parses one or both bounds, retaining exact integer bytes", () => {
    const parsed = parseFitInput(bounded, source);
    expect(parsed).toMatchObject({
      ok: true,
      request: {
        targetWidth: 200,
        targetHeight: 100,
        maxBytes: 1,
        dimensionLimits: { maxWidth: 200, maxHeight: null },
      },
    });
    const one = parseFitInput({ ...bounded, width: "", height: "50" }, source);
    expect(one).toMatchObject({
      ok: true,
      request: {
        targetWidth: 100,
        targetHeight: 50,
        dimensionLimits: { maxWidth: null, maxHeight: 50 },
      },
    });
  });

  it("distinguishes missing, invalid, bound geometry and noninteger bytes", () => {
    expect(parseFitInput({ ...bounded, width: "" }, source)).toEqual({
      ok: false,
      error: "bounds",
    });
    expect(parseFitInput({ ...bounded, height: "0" }, source)).toEqual({
      ok: false,
      error: "height",
    });
    expect(parseFitInput({ ...bounded, width: "1" }, { width: 800, height: 1 })).toEqual({
      ok: false,
      error: "proportion",
    });
    expect(parseFitInput({ ...bounded, cap: "0.0001" }, source)).toEqual({
      ok: false,
      error: "cap",
    });
  });

  it("includes the original limits and mode in condition identity, not only output dimensions", () => {
    const a = parseFitInput({ ...bounded, cap: "100" }, source);
    const b = parseFitInput({ ...bounded, cap: "0.1", unit: "MB" }, source);
    const relaxed = parseFitInput({ ...bounded, width: "201", cap: "100" }, source);
    if (!a.ok || !b.ok || !relaxed.ok) throw new Error("fixture invalid");
    expect(sameFitConditions(a.request, b.request)).toBe(true);
    expect(sameFitConditions(a.request, relaxed.request)).toBe(false);
    expect(sameFitConditions(a.request, request)).toBe(false);
  });

  it("requires measured output to match the calculated dimensions even if otherwise under the limits", () => {
    const limits = { maxWidth: 100, maxHeight: null };
    const approval = { sourceWidth: 200, sourceHeight: 100, padding: false, upscaling: false };
    const resize = {
      ...request,
      targetWidth: 100,
      targetHeight: 50,
      dimensionLimits: limits,
      containApproval: approval,
    };
    expect(verifyFitCandidate(syntheticCandidate(100_000, 100, 50), resize, "done")).not.toBeNull();
    expect(
      verifyFitCandidate(syntheticCandidate(100_001, 100, 50), resize, "unreachable"),
    ).not.toBeNull();
    expect(verifyFitCandidate(syntheticCandidate(100_000, 99, 49), resize, "done")).toBeNull();
    expect(
      verifyFitCandidate(
        syntheticCandidate(100_000, 100, 50),
        { ...resize, targetWidth: 99 },
        "done",
      ),
    ).toBeNull();
    expect(
      verifyFitCandidate(
        syntheticCandidate(100_000, 100, 50),
        { ...resize, dimensionLimits: { ...limits, maxWidth: 99 } },
        "done",
      ),
    ).toBeNull();
    expect(
      verifyFitCandidate(
        syntheticCandidate(100_000, 100, 50),
        { ...resize, containApproval: undefined },
        "done",
      ),
    ).toBeNull();
  });
});
