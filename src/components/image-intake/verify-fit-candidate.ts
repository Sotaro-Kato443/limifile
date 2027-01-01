import { isValidFitCapacity } from "./fit-capacity";
import { computeBoundedFit } from "./fit-constraints";
import { FIT_OUTPUT, readFitOutputDimensions } from "./fit-output";
import { buildConditionChecklist } from "./target-fit-condition-check";
import type { TargetFitEncodedCandidate, TargetFitRequest } from "./target-fit-types";

/** Verify the transferred bytes before a result can acquire a display or download URL. */
export function verifyFitCandidate(
  candidate: TargetFitEncodedCandidate,
  request: TargetFitRequest,
  classification: "done" | "unreachable",
) {
  const format = request.outputFormat ?? "jpeg";
  const buffer = format === "jpeg" ? candidate?.jpegBuffer : candidate?.outputBuffer;
  const other = format === "jpeg" ? candidate?.outputBuffer : candidate?.jpegBuffer;
  if (
    !FIT_OUTPUT[format] ||
    !isValidFitCapacity(request) ||
    !candidate ||
    !(buffer instanceof ArrayBuffer) ||
    other !== undefined ||
    candidate.mimeType !== FIT_OUTPUT[format].mime ||
    !Number.isFinite(candidate.quality) ||
    candidate.quality < 0 ||
    candidate.quality > 1 ||
    (request.containApproval !== undefined &&
      candidate.upscaled !== request.containApproval.upscaling)
  )
    return null;
  const bytes = new Uint8Array(buffer);
  const measured = readFitOutputDimensions(bytes, format);
  if (
    !measured ||
    measured.width !== candidate.width ||
    measured.height !== candidate.height ||
    candidate.bytes !== bytes.byteLength
  )
    return null;
  if (request.dimensionLimits !== undefined) {
    if (!request.dimensionLimits) return null;
    const approval = request.containApproval;
    const { maxWidth, maxHeight } = request.dimensionLimits;
    const expected =
      approval &&
      computeBoundedFit(
        { width: approval.sourceWidth, height: approval.sourceHeight },
        request.dimensionLimits,
      );
    if (
      !approval ||
      approval.padding ||
      approval.upscaling ||
      !expected ||
      measured.width !== expected.width ||
      measured.height !== expected.height ||
      (maxWidth !== null && measured.width > maxWidth) ||
      (maxHeight !== null && measured.height > maxHeight)
    )
      return null;
  }
  const blob = new Blob([buffer], { type: candidate.mimeType });
  const checklist = buildConditionChecklist(
    {
      ...candidate,
      ...measured,
      bytes: blob.size,
      mimeType: blob.type,
    },
    request,
  );
  if (
    !checklist.width.ok ||
    !checklist.height.ok ||
    !checklist.format.ok ||
    checklist.size.ok !== (classification === "done")
  )
    return null;
  return { blob, checklist };
}
