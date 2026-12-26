import { buildLocalizedPagePath } from "../../config/public-pages";
import {
  CompressionResultSummary,
  compressionVerdict,
} from "../image-intake/compression-result-summary";
import { CompressTargetInput } from "../image-intake/compress-target-input";
import { formatBytes } from "../image-intake/format-bytes";
import { ImagePreviewAndSave } from "../image-intake/image-preview-and-save";
import { trackToolEvent } from "../../analytics/tool-events";
import { useTrackProcessingOutcome } from "../../analytics/use-track-processing-outcome";
import type { CompressionTarget } from "../image-intake/compression-types";
import type {
  PngCompressionJob,
  PngCompressionUiResult,
  PngCompressionUnreachableUiResult,
} from "./png-compression-ui-types";
import type { ImplementedLocaleKey } from "../../i18n/get-dictionary";
import type { UiDictionary } from "../../i18n/schema";

function reductionPercent(originalBytes: number, outputBytes: number): number {
  return originalBytes > 0 ? Math.round((1 - outputBytes / originalBytes) * 100) : 0;
}

/**
 * done結果の表示。/compress-pngの通常パネルと、固定容量ページ(20/50/100/200/500KB)の
 * 固定targetパネル(FixedTargetCompressionWorkbench)の両方から再利用するためexportする。
 */
export function PngCompressionDoneView({
  fileName,
  imageNumber,
  result,
  messages,
  expectedTargetBytes,
}: {
  fileName: string;
  imageNumber: number;
  result: PngCompressionUiResult;
  messages: UiDictionary;
  expectedTargetBytes?: number;
}) {
  const dimensionsChanged =
    result.originalWidth !== result.outputWidth || result.originalHeight !== result.outputHeight;
  const r = messages.pngCompression.result;
  return (
    <div class="png-compression-result png-compression-result--success">
      <CompressionResultSummary
        fileName={fileName}
        imageNumber={imageNumber}
        output={result}
        targetBytes={result.targetBytes}
        expectedTargetBytes={expectedTargetBytes}
        formatLabel="PNG"
        outcome="done"
        messages={messages.compressionResult}
      >
        {result.originalReturned && (
          <p class="compression-result-summary__note">
            {messages.compressionResult.originalUnchanged}
          </p>
        )}
        <ul class="png-compression-result__stats">
          <li>
            {r.originalLabel}
            {formatBytes(result.originalBytes)}
          </li>
          {!result.originalReturned && (
            <li>
              {r.reductionLabel}
              {reductionPercent(result.originalBytes, result.outputBytes)}%
            </li>
          )}
          <li>
            {r.originalDimensionsLabel}
            {result.originalWidth}×{result.originalHeight}px
          </li>
          {dimensionsChanged && (
            <li class="png-compression-result__resized-note">
              {r.resizedNote(
                result.originalWidth,
                result.originalHeight,
                result.outputWidth,
                result.outputHeight,
              )}
            </li>
          )}
        </ul>
        {result.colorCount !== null && (
          <details class="png-compression-result__details">
            <summary>{r.details}</summary>
            <ul class="png-compression-result__stats">
              <li>{r.colorCount(result.colorCount)}</li>
              <li>
                {r.encodeAttemptsLabel}
                {result.encodeCount}
              </li>
            </ul>
          </details>
        )}
        <ImagePreviewAndSave
          fileName={fileName}
          objectUrl={result.objectUrl}
          blob={result.blob}
          outputFileName={result.outputFileName}
          width={result.outputWidth}
          height={result.outputHeight}
          formatLabel="PNG"
          messages={messages.previewAndSave}
        />
      </CompressionResultSummary>
    </div>
  );
}

export function PngCompressionUnreachableView({
  fileName,
  imageNumber,
  result,
  messages,
  locale,
  expectedTargetBytes,
}: {
  fileName: string;
  imageNumber: number;
  result: PngCompressionUnreachableUiResult;
  messages: UiDictionary;
  locale: ImplementedLocaleKey;
  expectedTargetBytes?: number;
}) {
  const candidate = result.bestCandidate;
  const r = messages.pngCompression.result;
  const validLimit =
    Number.isSafeInteger(result.targetBytes) &&
    result.targetBytes > 0 &&
    (expectedTargetBytes === undefined || result.targetBytes === expectedTargetBytes);
  if (!validLimit)
    return (
      <p class="compress-panel__status compress-panel__status--error" role="alert">
        {messages.compressionResult.invalidOutput}
      </p>
    );
  return (
    <div class="png-compression-result png-compression-result--unreachable">
      {candidate ? (
        <CompressionResultSummary
          fileName={fileName}
          imageNumber={imageNumber}
          output={candidate}
          targetBytes={result.targetBytes}
          expectedTargetBytes={expectedTargetBytes}
          formatLabel="PNG"
          outcome="candidate"
          messages={messages.compressionResult}
        >
          <ImagePreviewAndSave
            fileName={fileName}
            objectUrl={candidate.objectUrl}
            blob={candidate.blob}
            outputFileName={candidate.outputFileName}
            width={candidate.outputWidth}
            height={candidate.outputHeight}
            formatLabel="PNG"
            messages={messages.previewAndSave}
          />
        </CompressionResultSummary>
      ) : (
        <>
          <h3 class="png-compression-result__summary png-compression-result__summary--unreachable">
            {r.unreachable}
          </h3>
          <p>
            {messages.compressionResult.limit}:{" "}
            {messages.compressionResult.bytes(
              new Intl.NumberFormat("en-US").format(result.targetBytes),
              result.targetBytes === 1,
            )}
          </p>
          <p class="png-compression-result__note">{messages.compressionResult.noOutput}</p>
        </>
      )}
      <p class="png-compression-result__note">{messages.compressionResult.nextAction}</p>
      <p class="png-compression-result__webp-hint">
        {r.webpHintPrefix}
        <a href={buildLocalizedPagePath(locale, "png-to-webp")}>{r.webpHintLinkLabel}</a>
        {r.webpHintSuffix}
      </p>
    </div>
  );
}

/** Keep the live region mounted and announce terminal state rather than every progress update. */
export function PngCompressionAnnouncement({
  job,
  messages,
  expectedTargetBytes,
}: {
  job: PngCompressionJob | undefined;
  messages: UiDictionary;
  expectedTargetBytes?: number;
}) {
  const status = job?.status;
  const panel = messages.pngCompression.panel;
  const result = messages.compressionResult;
  let text = "";
  let visible = false;
  if (status?.kind === "done") {
    const verdict = compressionVerdict(
      status.result.targetBytes,
      status.result,
      "done",
      expectedTargetBytes,
      "PNG",
    );
    if (verdict) text = result[verdict];
  } else if (status?.kind === "unreachable") {
    if (status.result.bestCandidate) {
      const verdict = compressionVerdict(
        status.result.targetBytes,
        status.result.bestCandidate,
        "candidate",
        expectedTargetBytes,
        "PNG",
      );
      if (verdict) text = result[verdict];
    } else if (
      Number.isSafeInteger(status.result.targetBytes) &&
      status.result.targetBytes > 0 &&
      (expectedTargetBytes === undefined || status.result.targetBytes === expectedTargetBytes)
    ) {
      text = messages.pngCompression.result.unreachable;
    }
  } else if (status?.kind === "cancelled") {
    text = messages.common.cancelled;
    visible = true;
  } else if (status?.kind === "needs-reprocess") {
    text = panel.needsReprocess;
    visible = true;
  }
  return (
    <p
      class={visible ? "png-compression-panel__status" : "compression-result-announcement"}
      role="status"
    >
      {text}
    </p>
  );
}

export interface PngCompressionPanelProps {
  fileName: string;
  imageNumber: number;
  locale: ImplementedLocaleKey;
  job: PngCompressionJob | undefined;
  onCompress: (target: CompressionTarget) => void;
  onCancel: () => void;
  onTargetChange: () => void;
  messages: UiDictionary;
}

/**
 * 1アイテム分のPNG指定容量圧縮UI。既存のCompressPanel(image-intake/compress-panel.tsx)と
 * 同じ構成方針を踏襲する: 目標容量入力は常に表示したまま、処理中はdisabledにして
 * (target変更後の古い結果の再利用を構造上防ぐ)、成功/未達/失敗をそれぞれ個別に表示する。
 * done/unreachableの結果表示後に目標容量が変更された場合はonTargetChange経由でフック側が
 * needs-reprocessへ遷移させ、古い結果を新しい目標の結果であるかのように見せ続けない。
 */
export function PngCompressionPanel({
  fileName,
  imageNumber,
  locale,
  job,
  onCompress,
  onCancel,
  onTargetChange,
  messages,
}: PngCompressionPanelProps) {
  const isProcessing = job?.status.kind === "queued" || job?.status.kind === "processing";
  const panelMessages = messages.pngCompression.panel;
  useTrackProcessingOutcome(job?.status);

  const handleCompress = (target: CompressionTarget) => {
    trackToolEvent({ name: "process_start" });
    onCompress(target);
  };

  return (
    <div class="png-compression-panel">
      <CompressTargetInput
        disabled={isProcessing}
        onCompress={handleCompress}
        onTargetChange={onTargetChange}
        messages={messages.compressionPanel}
      />

      <PngCompressionAnnouncement job={job} messages={messages} />

      {job?.status.kind === "queued" && (
        <div class="png-compression-panel__processing">
          <p class="png-compression-panel__status">{panelMessages.queued}</p>
          <button
            type="button"
            class="btn-secondary png-compression-panel__cancel"
            onClick={onCancel}
          >
            {messages.common.cancel}
          </button>
        </div>
      )}

      {job?.status.kind === "processing" && (
        <div class="png-compression-panel__processing">
          <p class="png-compression-panel__status">{panelMessages.processing}</p>
          <button
            type="button"
            class="btn-secondary png-compression-panel__cancel"
            onClick={onCancel}
          >
            {messages.common.cancel}
          </button>
        </div>
      )}

      {job?.status.kind === "done" && (
        <PngCompressionDoneView
          fileName={fileName}
          imageNumber={imageNumber}
          result={job.status.result}
          messages={messages}
        />
      )}

      {job?.status.kind === "unreachable" && (
        <PngCompressionUnreachableView
          fileName={fileName}
          imageNumber={imageNumber}
          locale={locale}
          result={job.status.result}
          messages={messages}
        />
      )}

      {job?.status.kind === "error" && (
        <p class="png-compression-panel__status png-compression-panel__status--error" role="alert">
          <span>
            {job.status.reason === "too-large"
              ? messages.pngCompression.inputLimit
              : job.status.message}
          </span>{" "}
          {messages.compressionResult.noOutput}
        </p>
      )}
    </div>
  );
}
