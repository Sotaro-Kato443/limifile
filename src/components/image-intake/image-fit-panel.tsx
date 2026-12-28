import { useId, useRef, useState } from "preact/hooks";
import type { TargetedEvent } from "preact";
import type { UiDictionary } from "../../i18n/schema";
import {
  fitAdjustments,
  formatFitCap,
  parseFitCap,
  parseFitInput,
  sameFitConditions,
  type FitInput,
  type SizeUnit,
} from "./fit-constraints";
import type { FitMessages } from "./fit-messages";
import { ImagePreviewAndSave } from "./image-preview-and-save";
import type { TargetFitJob, TargetFitRequest, TargetFitResult } from "./target-fit-types";
import type { ImageDimensions } from "./types";

interface Props {
  imageLabel: string;
  source: ImageDimensions;
  originalBytes: number;
  job?: TargetFitJob;
  labels: FitMessages;
  ui: UiDictionary;
  onStart: (request: TargetFitRequest) => void;
  onCancel: () => void;
  onInvalidate: () => void;
}

const EMPTY_INPUT: FitInput = { width: "", height: "", cap: "", unit: "KB" };

function FitResult({
  imageLabel,
  result,
  candidate,
  labels,
  ui,
}: {
  imageLabel: string;
  result: TargetFitResult;
  candidate: boolean;
  labels: FitMessages;
  ui: UiDictionary;
}) {
  const c = result.checklist;
  // Defense in depth: no download or preview if the measured output and displayed result disagree.
  if (
    !c.width.ok ||
    !c.height.ok ||
    !c.format.ok ||
    c.size.ok === candidate ||
    !Number.isFinite(result.quality) ||
    result.blob.size !== c.size.actualBytes ||
    result.blob.type !== c.format.actual
  ) {
    return <p role="alert">{ui.signatureResizer.panel.errors["unsupported-encoder"]}</p>;
  }
  const rows = [
    [labels.widthRow(c.width.actual, c.width.target), c.width.ok],
    [labels.heightRow(c.height.actual, c.height.target), c.height.ok],
    [labels.capRow(c.size.actualBytes, c.size.maxBytes), c.size.ok],
    [labels.formatRow, c.format.ok],
  ] as const;
  const save = !candidate
    ? ui.previewAndSave
    : {
        ...ui.previewAndSave,
        previewTrigger: () => labels.candidatePreview,
        download: () => labels.candidateDownload,
        save: () => labels.candidateSave,
        share: labels.candidateShare,
        secondaryDownload: labels.candidateDownload,
      };
  return (
    <div class="signature-resizer-result">
      <p
        class={
          candidate
            ? "signature-resizer-result__summary signature-resizer-result__summary--partial"
            : "signature-resizer-result__summary"
        }
        role={candidate ? "alert" : "status"}
      >
        {candidate ? labels.exceeded : labels.passed}
      </p>
      <p class="signature-resizer-result__note">{labels.notGuaranteed}</p>
      <p class="signature-resizer-result__note">
        {labels.original}: {result.originalWidth}×{result.originalHeight} px, {result.originalBytes}{" "}
        B{" → "}
        {labels.output}: {c.width.actual}×{c.height.actual} px, {c.size.actualBytes} B
      </p>
      {result.request.containApproval?.padding && <p>{labels.padding}</p>}
      {result.upscaled && <p>{labels.upscaling}</p>}
      <p class="signature-resizer-result__note">{labels.quality(result.quality.toFixed(2))}</p>
      <ul class="signature-resizer-checklist" aria-label={labels.verification}>
        {rows.map(([label, ok]) => (
          <li
            key={label}
            class={`signature-resizer-checklist__item signature-resizer-checklist__item--${ok ? "ok" : "fail"}`}
          >
            <span class="signature-resizer-checklist__badge" aria-hidden="true">
              {ok ? "✓" : "✗"}
            </span>
            <span class="signature-resizer-checklist__label">{label}</span>
            <span class="signature-resizer-checklist__status">
              {ok
                ? ui.signatureResizer.result.conditionOkBadge
                : ui.signatureResizer.result.conditionFailBadge}
            </span>
          </li>
        ))}
      </ul>
      <ImagePreviewAndSave
        fileName={imageLabel}
        objectUrl={result.objectUrl}
        blob={result.blob}
        outputFileName={
          candidate
            ? result.outputFileName.replace(/\.jpg$/, "-over-limit.jpg")
            : result.outputFileName
        }
        width={c.width.actual}
        height={c.height.actual}
        formatLabel="JPG"
        messages={save}
      />
    </div>
  );
}

export function ImageFitPanel({
  imageLabel,
  source,
  originalBytes,
  job,
  labels,
  ui,
  onStart,
  onCancel,
  onInvalidate,
}: Props) {
  const [input, setInput] = useState(EMPTY_INPUT);
  const inputRef = useRef(input);
  const [consent, setConsent] = useState(false);
  const consentRef = useRef(false);
  const [attempted, setAttempted] = useState(false);
  const [capCleared, setCapCleared] = useState(false);
  const [invalidated, setInvalidated] = useState(false);
  const id = useId();
  const parsed = parseFitInput(input);
  const adjustments = parsed.ok ? fitAdjustments(source, parsed.request) : null;
  const needsConsent = adjustments?.padding || adjustments?.upscaling;
  const active = job?.status.kind === "queued" || job?.status.kind === "processing";
  const panel = ui.signatureResizer.panel;

  function update(patch: Partial<FitInput>) {
    if (active) return;
    const previous = parseFitInput(inputRef.current);
    const nextInput = { ...inputRef.current, ...patch };
    const next = parseFitInput(nextInput);
    const equivalent = previous.ok && next.ok && sameFitConditions(previous.request, next.request);
    inputRef.current = nextInput;
    setInput(nextInput);
    if (!equivalent) {
      consentRef.current = false;
      setConsent(false);
      if (job || previous.ok) {
        onInvalidate(); // synchronously revokes result URLs and advances this image's generation
        if (job?.status.kind === "done" || job?.status.kind === "unreachable") setInvalidated(true);
      }
    }
  }
  const readField =
    (field: "width" | "height" | "cap") => (event: TargetedEvent<HTMLInputElement>) => {
      if (field === "cap") setCapCleared(false);
      update({ [field]: event.currentTarget.value });
    };

  function changeUnit(event: TargetedEvent<HTMLSelectElement>) {
    if (active) return;
    const unit = event.currentTarget.value as SizeUnit;
    const current = inputRef.current;
    if (unit === current.unit) return;
    const bytes = parseFitCap(current.cap, current.unit);
    setCapCleared(bytes === null && current.cap.trim() !== "");
    update({ unit, cap: bytes === null ? "" : formatFitCap(bytes, unit) });
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    setAttempted(true);
    if (active) return;
    const current = parseFitInput(inputRef.current);
    if (!current.ok) return;
    const change = fitAdjustments(source, current.request);
    if ((change.padding || change.upscaling) && !consentRef.current) return;
    setInvalidated(false);
    onStart({
      ...current.request,
      containApproval: { sourceWidth: source.width, sourceHeight: source.height, ...change },
    });
  }

  const visibleResult =
    parsed.ok &&
    job &&
    sameFitConditions(parsed.request, job.request) &&
    (job.status.kind === "done" || job.status.kind === "unreachable")
      ? job.status
      : null;
  const error = attempted
    ? !parsed.ok
      ? labels.errors[parsed.error]
      : needsConsent && !consent
        ? labels.consentError
        : null
    : null;

  return (
    <div class="signature-resizer-panel fit-panel">
      <p class="image-list-item__meta">
        {labels.original}: {source.width}×{source.height} px, {originalBytes} B
      </p>
      <form onSubmit={submit} aria-label={imageLabel} noValidate>
        <fieldset class="fit-panel__fields" disabled={active} aria-label={imageLabel}>
          <div class="signature-resizer-panel__field">
            <label for={`${id}-width`}>{labels.width}</label>
            <input
              id={`${id}-width`}
              type="text"
              inputmode="numeric"
              value={input.width}
              onInput={readField("width")}
              required
            />
          </div>
          <div class="signature-resizer-panel__field">
            <label for={`${id}-height`}>{labels.height}</label>
            <input
              id={`${id}-height`}
              type="text"
              inputmode="numeric"
              value={input.height}
              onInput={readField("height")}
              required
            />
          </div>
          <div class="signature-resizer-panel__field">
            <label for={`${id}-cap`}>{labels.cap}</label>
            <div class="fit-panel__cap">
              <input
                id={`${id}-cap`}
                type="text"
                inputmode="decimal"
                value={input.cap}
                onInput={readField("cap")}
                aria-describedby={capCleared ? `${id}-units ${id}-cap-cleared` : `${id}-units`}
                required
              />
              <select aria-label={labels.unit} value={input.unit} onChange={changeUnit}>
                <option value="KB">KB</option>
                <option value="MB">MB</option>
              </select>
            </div>
          </div>
          <p id={`${id}-units`} class="signature-resizer-panel__unit">
            {labels.byteNote}
          </p>
          {capCleared && (
            <p id={`${id}-cap-cleared`} role="status">
              {labels.capCleared}
            </p>
          )}
          {needsConsent && (
            <>
              {adjustments?.padding && (
                <p class="signature-resizer-result__note">{labels.padding}</p>
              )}
              {adjustments?.upscaling && (
                <p class="signature-resizer-result__note">{labels.upscaling}</p>
              )}
              <label class="fit-panel__consent">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => {
                    consentRef.current = event.currentTarget.checked;
                    setConsent(consentRef.current);
                    if (!consentRef.current && visibleResult) {
                      onInvalidate();
                      setInvalidated(true);
                    }
                  }}
                />{" "}
                {labels.accept}
              </label>
            </>
          )}
          {error && (
            <p class="signature-resizer-panel__error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" class="btn-primary signature-resizer-panel__start">
            {labels.start}
          </button>
        </fieldset>
      </form>
      {active && (
        <div class="signature-resizer-panel__processing">
          <p class="signature-resizer-panel__status" role="status">
            {job?.status.kind === "queued" ? panel.queued : panel.processing}
          </p>
          <button type="button" class="btn-secondary" onClick={onCancel}>
            {ui.common.cancel}
          </button>
        </div>
      )}
      {job?.status.kind === "cancelled" && <p role="status">{ui.common.cancelled}</p>}
      {job?.status.kind === "error" && (
        <p role="alert" class="signature-resizer-panel__error">
          {job.status.reason === "invalid-request"
            ? labels.invalidRequest
            : panel.errors[job.status.reason]}
        </p>
      )}
      {invalidated && <p role="status">{labels.stale}</p>}
      {visibleResult && (
        <FitResult
          imageLabel={imageLabel}
          result={visibleResult.result}
          candidate={visibleResult.kind === "unreachable"}
          labels={labels}
          ui={ui}
        />
      )}
    </div>
  );
}
