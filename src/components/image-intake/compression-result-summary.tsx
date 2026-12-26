import { useId } from "preact/hooks";
import { formatBytes } from "./format-bytes";
import type { ComponentChildren } from "preact";
import type { UiDictionary } from "../../i18n/schema";

type ResultMessages = UiDictionary["compressionResult"];
type FormatLabel = "JPG" | "WebP" | "PNG";
const OUTPUT_MIME: Readonly<Record<FormatLabel, string>> = {
  JPG: "image/jpeg",
  WebP: "image/webp",
  PNG: "image/png",
};

interface Output {
  blob: Blob;
  outputBytes: number;
  outputWidth: number;
  outputHeight: number;
}

/** UI-only check: use the bytes of the Blob that the current save action receives. */
export function compressionVerdict(
  targetBytes: number,
  output: Output,
  outcome: "done" | "candidate",
  expectedTargetBytes = targetBytes,
  generatedFormat?: FormatLabel,
): "within" | "exact" | "over" | null {
  const size = output.blob.size;
  if (
    !Number.isSafeInteger(targetBytes) ||
    targetBytes <= 0 ||
    targetBytes !== expectedTargetBytes ||
    !Number.isSafeInteger(size) ||
    size <= 0 ||
    output.outputBytes !== size ||
    (generatedFormat !== undefined && output.blob.type !== OUTPUT_MIME[generatedFormat]) ||
    !Number.isSafeInteger(output.outputWidth) ||
    output.outputWidth <= 0 ||
    !Number.isSafeInteger(output.outputHeight) ||
    output.outputHeight <= 0
  ) {
    return null;
  }
  if (outcome === "candidate") return size > targetBytes ? "over" : null;
  if (size > targetBytes) return null;
  return size === targetBytes ? "exact" : "within";
}

const integer = new Intl.NumberFormat("en-US");
function formatExactBytes(bytes: number, messages: ResultMessages) {
  return messages.bytes(integer.format(bytes), bytes === 1);
}

/** Only result presentation is shared; callers retain their status and save lifecycles. */
export function CompressionResultSummary({
  fileName,
  imageNumber,
  output,
  targetBytes,
  expectedTargetBytes,
  formatLabel,
  sourceMimeCanDiffer = false,
  outcome,
  messages,
  children,
}: {
  fileName: string;
  imageNumber: number;
  output: Output;
  targetBytes: number;
  expectedTargetBytes?: number;
  formatLabel: FormatLabel;
  /** Reused original JPEG/WebP is identified by bytes, not by the browser MIME metadata. */
  sourceMimeCanDiffer?: boolean;
  outcome: "done" | "candidate";
  messages: ResultMessages;
  children: ComponentChildren;
}) {
  const titleId = useId();
  const warningId = useId();
  const verdict = compressionVerdict(
    targetBytes,
    output,
    outcome,
    expectedTargetBytes,
    sourceMimeCanDiffer ? undefined : formatLabel,
  );
  if (verdict === null) {
    return (
      <p class="compress-panel__status compress-panel__status--error" role="alert">
        {messages.invalidOutput}
      </p>
    );
  }
  const isCandidate = verdict === "over";
  return (
    <section class="compression-result-summary" aria-labelledby={titleId}>
      <h3
        id={titleId}
        class="compression-result-summary__heading"
        aria-label={messages.heading(messages[verdict], fileName, imageNumber)}
      >
        {messages[verdict]}
      </h3>
      <dl class="compression-result-summary__facts">
        <div>
          <dt>{isCandidate ? messages.candidateSize : messages.outputSize}</dt>
          <dd>
            {formatExactBytes(output.blob.size, messages)}{" "}
            {messages.approximate(formatBytes(output.blob.size))}
          </dd>
        </div>
        <div>
          <dt>{messages.limit}</dt>
          <dd>{formatExactBytes(targetBytes, messages)}</dd>
        </div>
        {isCandidate && (
          <div>
            <dt>{messages.overBy}</dt>
            <dd>{formatExactBytes(output.blob.size - targetBytes, messages)}</dd>
          </div>
        )}
        <div>
          <dt>{messages.outputDimensionsAndFormat}</dt>
          <dd>
            {formatLabel} · {integer.format(output.outputWidth)} ×{" "}
            {integer.format(output.outputHeight)} px
          </dd>
        </div>
      </dl>
      {isCandidate && (
        <p id={warningId} class="png-compression-result__over-target-note">
          {messages.candidateWarning}
        </p>
      )}
      <p class="compression-result-summary__note">{messages.sizeOnly}</p>
      {isCandidate ? (
        <div role="group" aria-describedby={warningId}>
          {children}
        </div>
      ) : (
        children
      )}
    </section>
  );
}
