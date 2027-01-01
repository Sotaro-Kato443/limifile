import { useId, useRef, useState } from "preact/hooks";
import type { TargetedEvent } from "preact";
import type { UiDictionary } from "../../i18n/schema";
import {
  fitAdjustments,
  formatFitCap,
  parseFitCap,
  parseFitInput,
  sameFitConditions,
  type DimensionMode,
  type FitInput,
  type SizeUnit,
} from "./fit-constraints";
import { effectiveFitMax, fitCapacityMiss, isValidFitCapacity } from "./fit-capacity";
import { FIT_OUTPUT, type FitOutputFormat } from "./fit-output";
import type { FitMessages } from "./fit-messages";
import { ImagePreviewAndSave } from "./image-preview-and-save";
import type { TargetFitJob, TargetFitRequest, TargetFitResult } from "./target-fit-types";
import type { ImageDimensions, SupportedImageFormat } from "./types";

interface Props {
  imageLabel: string;
  source: ImageDimensions;
  originalBytes: number;
  sourceFormat: SupportedImageFormat;
  intermediateBytes?: number;
  job?: TargetFitJob;
  labels: FitMessages;
  ui: UiDictionary;
  onStart: (request: TargetFitRequest) => void;
  onCancel: () => void;
  onInvalidate: () => void;
}

const FORMAT_LABELS = { jpeg: "JPEG", png: "PNG", webp: "WebP", heic: "HEIC", avif: "AVIF" };

function SourceInfo({
  labels,
  source,
  bytes,
  format,
  intermediateBytes,
}: {
  labels: FitMessages;
  source: ImageDimensions;
  bytes: number;
  format: SupportedImageFormat;
  intermediateBytes?: number;
}) {
  return intermediateBytes === undefined ? (
    <>
      {labels.original}: {source.width}×{source.height} px, {bytes} B · {FORMAT_LABELS[format]}
    </>
  ) : (
    <>
      {labels.original}: HEIC, {bytes} B · {labels.unknownDimensions}
      <br />
      {labels.intermediate}: {source.width}×{source.height} px, {intermediateBytes} B
    </>
  );
}

const EMPTY_INPUT: FitInput = {
  mode: "exact",
  width: "",
  height: "",
  cap: "",
  unit: "KB",
  min: "",
  minUnit: "KB",
  comparison: "lte",
  output: "jpeg",
};

function FitResult({
  imageLabel,
  result,
  source,
  originalBytes,
  sourceFormat,
  intermediateBytes,
  candidate,
  labels,
  ui,
}: {
  imageLabel: string;
  result: TargetFitResult;
  source: ImageDimensions;
  originalBytes: number;
  sourceFormat: SupportedImageFormat;
  intermediateBytes?: number;
  candidate: boolean;
  labels: FitMessages;
  ui: UiDictionary;
}) {
  const c = result.checklist;
  const format = result.request.outputFormat ?? "jpeg";
  const output = FIT_OUTPUT[format];
  const miss = fitCapacityMiss(result.request, result.blob.size);
  const below = miss?.kind === "under";
  // Defense in depth: no download or preview if the measured output and displayed result disagree.
  if (
    !c.width.ok ||
    !c.height.ok ||
    !c.format.ok ||
    !isValidFitCapacity(result.request) ||
    c.size.ok === candidate ||
    Boolean(miss) !== candidate ||
    !Number.isFinite(result.quality) ||
    result.blob.size !== c.size.actualBytes ||
    result.blob.type !== c.format.actual ||
    result.blob.type !== output.mime
  ) {
    return <p role="alert">{labels.invalidOutput}</p>;
  }
  const bounds = result.request.dimensionLimits;
  const widthOk = bounds
    ? bounds.maxWidth === null
      ? null
      : c.width.actual <= bounds.maxWidth
    : c.width.ok;
  const heightOk = bounds
    ? bounds.maxHeight === null
      ? null
      : c.height.actual <= bounds.maxHeight
    : c.height.ok;
  if (widthOk === false || heightOk === false) {
    return <p role="alert">{labels.invalidOutput}</p>;
  }
  const rows = [
    [
      bounds
        ? labels.widthLimitRow(c.width.actual, bounds.maxWidth)
        : labels.widthRow(c.width.actual, c.width.target),
      widthOk,
    ],
    [
      bounds
        ? labels.heightLimitRow(c.height.actual, bounds.maxHeight)
        : labels.heightRow(c.height.actual, c.height.target),
      heightOk,
    ],
    ...(result.request.minBytes === undefined
      ? []
      : [
          [
            labels.minimumRow(c.size.actualBytes, result.request.minBytes),
            c.size.actualBytes >= result.request.minBytes,
          ] as const,
        ]),
    [
      result.request.upperComparator === "lt"
        ? labels.strictCapRow(c.size.actualBytes, result.request.maxBytes)
        : labels.capRow(c.size.actualBytes, result.request.maxBytes),
      c.size.actualBytes <= effectiveFitMax(result.request),
    ],
    [labels.formatRow(output.label, output.mime), c.format.ok],
  ] as const;
  const save = !candidate
    ? ui.previewAndSave
    : {
        ...ui.previewAndSave,
        previewTrigger: () => (below ? labels.belowPreview : labels.candidatePreview),
        download: () => (below ? labels.belowDownload : labels.candidateDownload),
        save: () => (below ? labels.belowSave : labels.candidateSave),
        share: below ? labels.belowShare : labels.candidateShare,
        secondaryDownload: below ? labels.belowDownload : labels.candidateDownload,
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
        {candidate ? (below ? labels.below : labels.exceeded) : labels.passed}
      </p>
      {miss && (
        <p class="signature-resizer-result__note">{labels.missNote(miss.kind, miss.bytes)}</p>
      )}
      <p class="signature-resizer-result__note">{labels.notGuaranteed}</p>
      <p class="signature-resizer-result__note">
        <SourceInfo
          labels={labels}
          source={source}
          bytes={originalBytes}
          format={sourceFormat}
          intermediateBytes={intermediateBytes}
        />
        <br />
        {labels.output}: {c.width.actual}×{c.height.actual} px, {c.size.actualBytes} B ·{" "}
        {output.label}
      </p>
      {bounds && (
        <p class="signature-resizer-result__note">
          {labels.planned(c.width.target, c.height.target)}
        </p>
      )}
      {result.request.containApproval?.padding && <p>{labels.padding}</p>}
      {result.upscaled && <p>{labels.upscaling}</p>}
      <p class="signature-resizer-result__note">
        {format === "jpeg" ? labels.quality(result.quality.toFixed(2)) : labels.fixedDimensions}
      </p>
      <ul class="signature-resizer-checklist" aria-label={labels.verification}>
        {rows.map(([label, ok]) => (
          <li
            key={label}
            class={`signature-resizer-checklist__item${ok === null ? "" : ` signature-resizer-checklist__item--${ok ? "ok" : "fail"}`}`}
          >
            {ok !== null && (
              <span class="signature-resizer-checklist__badge" aria-hidden="true">
                {ok ? "✓" : "✗"}
              </span>
            )}
            <span class="signature-resizer-checklist__label">{label}</span>
            {ok !== null && (
              <span class="signature-resizer-checklist__status">
                {ok
                  ? ui.signatureResizer.result.conditionOkBadge
                  : ui.signatureResizer.result.conditionFailBadge}
              </span>
            )}
          </li>
        ))}
      </ul>
      <ImagePreviewAndSave
        fileName={imageLabel}
        objectUrl={result.objectUrl}
        blob={result.blob}
        outputFileName={
          candidate
            ? result.outputFileName.replace(
                /(\.[^.]+)$/,
                below ? "-under-minimum$1" : "-over-limit$1",
              )
            : result.outputFileName
        }
        width={c.width.actual}
        height={c.height.actual}
        formatLabel={output.label}
        messages={save}
      />
    </div>
  );
}

export function ImageFitPanel({
  imageLabel,
  source,
  originalBytes,
  sourceFormat,
  intermediateBytes,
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
  const [minCleared, setMinCleared] = useState(false);
  const [invalidated, setInvalidated] = useState(false);
  const id = useId();
  const parsed = parseFitInput(input, source);
  const bounded = input.mode === "bounds";
  const format = input.output ?? "jpeg";
  const formatNote =
    format === "png"
      ? labels.pngOutputNote
      : format === "webp"
        ? labels.webpOutputNote
        : labels.jpegOutputNote;
  const adjustments = parsed.ok ? fitAdjustments(source, parsed.request) : null;
  const needsConsent = adjustments?.padding || adjustments?.upscaling;
  const active = job?.status.kind === "queued" || job?.status.kind === "processing";
  const panel = ui.signatureResizer.panel;

  function update(patch: Partial<FitInput>) {
    if (active) return;
    const previous = parseFitInput(inputRef.current, source);
    const nextInput = { ...inputRef.current, ...patch };
    const next = parseFitInput(nextInput, source);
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
    (field: "width" | "height" | "cap" | "min") => (event: TargetedEvent<HTMLInputElement>) => {
      if (field === "cap") setCapCleared(false);
      if (field === "min") setMinCleared(false);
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

  function changeMinUnit(event: TargetedEvent<HTMLSelectElement>) {
    if (active) return;
    const minUnit = event.currentTarget.value as SizeUnit;
    const current = inputRef.current;
    if (minUnit === current.minUnit) return;
    const raw = current.min ?? "";
    const bytes = parseFitCap(raw, current.minUnit ?? "KB");
    setMinCleared(bytes === null && raw.trim() !== "");
    update({ minUnit, min: bytes === null ? "" : formatFitCap(bytes, minUnit) });
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    setAttempted(true);
    if (active) return;
    const current = parseFitInput(inputRef.current, source);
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
        <SourceInfo
          labels={labels}
          source={source}
          bytes={originalBytes}
          format={sourceFormat}
          intermediateBytes={intermediateBytes}
        />
      </p>
      <form onSubmit={submit} aria-label={imageLabel} noValidate>
        <fieldset class="fit-panel__fields" disabled={active} aria-label={imageLabel}>
          <div class="signature-resizer-panel__field">
            <label for={`${id}-mode`}>{labels.dimensionMode}</label>
            <select
              id={`${id}-mode`}
              value={input.mode}
              onChange={(event) => update({ mode: event.currentTarget.value as DimensionMode })}
            >
              <option value="exact">{labels.exactMode}</option>
              <option value="bounds">{labels.boundsMode}</option>
            </select>
          </div>
          {bounded && (
            <p id={`${id}-bounds`} class="signature-resizer-panel__unit">
              {labels.boundsNote}
            </p>
          )}
          <div class="signature-resizer-panel__field">
            <label for={`${id}-width`}>{bounded ? labels.maxWidth : labels.width}</label>
            <input
              id={`${id}-width`}
              type="text"
              inputmode="numeric"
              value={input.width}
              onInput={readField("width")}
              aria-describedby={bounded ? `${id}-bounds` : undefined}
              required={!bounded}
            />
          </div>
          <div class="signature-resizer-panel__field">
            <label for={`${id}-height`}>{bounded ? labels.maxHeight : labels.height}</label>
            <input
              id={`${id}-height`}
              type="text"
              inputmode="numeric"
              value={input.height}
              onInput={readField("height")}
              aria-describedby={bounded ? `${id}-bounds` : undefined}
              required={!bounded}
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
          <div class="signature-resizer-panel__field">
            <label for={`${id}-comparison`}>{labels.comparison}</label>
            <select
              id={`${id}-comparison`}
              value={input.comparison}
              onChange={(event) =>
                update({ comparison: event.currentTarget.value === "lt" ? "lt" : "lte" })
              }
            >
              <option value="lte">{labels.atMost}</option>
              <option value="lt">{labels.lessThan}</option>
            </select>
          </div>
          <div class="signature-resizer-panel__field">
            <label for={`${id}-minimum`}>{labels.minimum}</label>
            <div class="fit-panel__cap">
              <input
                id={`${id}-minimum`}
                type="text"
                inputmode="decimal"
                value={input.min}
                onInput={readField("min")}
                aria-describedby={minCleared ? `${id}-units ${id}-min-cleared` : `${id}-units`}
              />
              <select aria-label={labels.minUnit} value={input.minUnit} onChange={changeMinUnit}>
                <option value="KB">KB</option>
                <option value="MB">MB</option>
              </select>
            </div>
          </div>
          {minCleared && (
            <p id={`${id}-min-cleared`} role="status">
              {labels.minimumCleared}
            </p>
          )}
          <p id={`${id}-units`} class="signature-resizer-panel__unit">
            {labels.byteNote}
          </p>
          {capCleared && (
            <p id={`${id}-cap-cleared`} role="status">
              {labels.capCleared}
            </p>
          )}
          <div class="signature-resizer-panel__field">
            <label for={`${id}-format`}>{labels.outputFormat}</label>
            <select
              id={`${id}-format`}
              value={format}
              aria-describedby={`${id}-format-note`}
              onChange={(event) => update({ output: event.currentTarget.value as FitOutputFormat })}
            >
              {Object.entries(FIT_OUTPUT).map(([value, output]) => (
                <option key={value} value={value}>
                  {output.label}
                </option>
              ))}
            </select>
          </div>
          <p id={`${id}-format-note`} class="signature-resizer-panel__unit">
            {formatNote} {sourceFormat === "heic" && labels.heicOutputNote}
          </p>
          {bounded && parsed.ok && !visibleResult && (
            <p class="signature-resizer-result__note">
              {labels.planned(parsed.request.targetWidth, parsed.request.targetHeight)}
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
            {format === "jpeg" ? labels.start : labels.startAlternate(FIT_OUTPUT[format].label)}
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
            : job.status.reason === "unsupported-encoder" && format !== "jpeg"
              ? labels.invalidOutput
              : panel.errors[job.status.reason]}
        </p>
      )}
      {invalidated && <p role="status">{labels.stale}</p>}
      {visibleResult && (
        <FitResult
          imageLabel={imageLabel}
          result={visibleResult.result}
          source={source}
          originalBytes={originalBytes}
          sourceFormat={sourceFormat}
          intermediateBytes={intermediateBytes}
          candidate={visibleResult.kind === "unreachable"}
          labels={labels}
          ui={ui}
        />
      )}
    </div>
  );
}
