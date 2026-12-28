import { readDeclaredDimensions } from "./image-header-dimensions";
import { buildConditionChecklist } from "./target-fit-condition-check";
import type { TargetFitCandidate, TargetFitRequest } from "./target-fit-types";

/** Verify the transferred bytes before a result can acquire a display or download URL. */
export function verifyFitCandidate(
  candidate: TargetFitCandidate,
  request: TargetFitRequest,
  classification: "done" | "unreachable",
) {
  if (
    !candidate ||
    !(candidate.jpegBuffer instanceof ArrayBuffer) ||
    candidate.mimeType !== "image/jpeg" ||
    !Number.isFinite(candidate.quality) ||
    candidate.quality < 0 ||
    candidate.quality > 1 ||
    (request.containApproval !== undefined &&
      candidate.upscaled !== request.containApproval.upscaling)
  )
    return null;
  const bytes = new Uint8Array(candidate.jpegBuffer);
  if (
    bytes.length < 6 ||
    bytes[0] !== 0xff ||
    bytes[1] !== 0xd8 ||
    bytes[2] !== 0xff ||
    bytes.at(-2) !== 0xff ||
    bytes.at(-1) !== 0xd9
  )
    return null;
  const measured = readDeclaredDimensions(bytes, "jpeg");
  if (
    !measured ||
    measured.width !== candidate.width ||
    measured.height !== candidate.height ||
    candidate.bytes !== bytes.byteLength
  )
    return null;
  const blob = new Blob([candidate.jpegBuffer], { type: candidate.mimeType });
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
