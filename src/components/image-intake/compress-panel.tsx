import { formatBytes } from "./format-bytes";
import { CompressionResultSummary, compressionVerdict } from "./compression-result-summary";
import { CompressTargetInput } from "./compress-target-input";
import { ImagePreviewAndSave } from "./image-preview-and-save";
import { trackToolEvent } from "../../analytics/tool-events";
import { useTrackProcessingOutcome } from "../../analytics/use-track-processing-outcome";
import type {
  CompressionJob,
  CompressionOutputFormat,
  CompressionResult,
  CompressionSourceKind,
  CompressionTarget,
  SizeUnit,
} from "./compression-types";
import type { UiDictionary } from "../../i18n/schema";

const OUTPUT_FORMAT_LABEL: Record<CompressionOutputFormat, "JPG" | "WebP"> = {
  jpeg: "JPG",
  webp: "WebP",
};

function reusesOriginalFile(result: CompressionResult, sourceKind?: CompressionSourceKind) {
  return result.unchanged && sourceKind !== "heic-derived-jpeg";
}

function CompressResultView({
  fileName,
  imageNumber,
  result,
  messages,
  sourceKind,
  targetBytes,
}: {
  fileName: string;
  imageNumber: number;
  result: CompressionResult;
  messages: UiDictionary;
  sourceKind?: CompressionSourceKind;
  targetBytes: number;
}) {
  const reductionPercent =
    result.originalBytes > 0
      ? Math.round((1 - result.outputBytes / result.originalBytes) * 100)
      : 0;
  const formatLabel = OUTPUT_FORMAT_LABEL[result.outputFormat];

  return (
    <div class="compress-result">
      <CompressionResultSummary
        fileName={fileName}
        imageNumber={imageNumber}
        output={result}
        targetBytes={result.targetBytes}
        expectedTargetBytes={targetBytes}
        formatLabel={formatLabel}
        sourceMimeCanDiffer={reusesOriginalFile(result, sourceKind)}
        outcome="done"
        messages={messages.compressionResult}
      >
        {result.unchanged && (
          <p class="compression-result-summary__note">
            {sourceKind === "heic-derived-jpeg"
              ? messages.compressionResult.convertedJpgUnchanged
              : messages.compressionResult.originalUnchanged}
          </p>
        )}
        <ul class="compress-result__stats">
          <li>
            {messages.compressionPanel.stats.original}
            {formatBytes(result.originalBytes)}
          </li>
          <li>
            {messages.compressionPanel.stats.originalDimensions}
            {result.originalWidth}×{result.originalHeight}px
          </li>
          <li>
            {messages.compressionPanel.stats.reduction}
            {reductionPercent}%
          </li>
          {!result.unchanged && (
            <>
              <li>
                {messages.compressionPanel.stats.encodeCount}
                {result.encodeCount}
              </li>
              <li>
                {messages.compressionPanel.stats.resizeCount}
                {result.resizeCount}
              </li>
              <li>
                {messages.compressionPanel.stats.elapsed}
                {(result.elapsedMs / 1000).toFixed(1)}
                {messages.compressionPanel.stats.secondsSuffix}
              </li>
            </>
          )}
        </ul>
        <ImagePreviewAndSave
          fileName={fileName}
          objectUrl={result.objectUrl}
          blob={result.blob}
          outputFileName={result.outputFileName}
          width={result.outputWidth}
          height={result.outputHeight}
          formatLabel={formatLabel}
          messages={messages.previewAndSave}
        />
      </CompressionResultSummary>
    </div>
  );
}

export interface CompressPanelProps {
  fileName: string;
  imageNumber: number;
  job: CompressionJob | undefined;
  sourceKind?: CompressionSourceKind;
  defaultTargetValue?: number;
  defaultTargetUnit?: SizeUnit;
  onCompress: (target: CompressionTarget) => void;
  onCancel: () => void;
  onTargetChange?: () => void;
  messages: UiDictionary;
  /**
   * 指定した場合、目標容量入力(CompressTargetInput、数値+単位+プリセット)は一切表示せず、
   * 「圧縮する」ボタンのみを表示して押下時に常にこのtargetでonCompressを呼ぶ。
   * /compress-image-to-500kbのように、利用者が変更できるように見えるUIを一切残さず
   * 全形式で固定容量(500,000 bytes)を強制したいページで使う。
   * 未指定時(既存呼び出し)は従来どおりCompressTargetInputを表示し、挙動を一切変えない。
   */
  fixedTarget?: CompressionTarget;
}

/**
 * 1アイテム分の圧縮UI(目標容量入力+圧縮ボタン、圧縮待ち/圧縮中/成功/失敗の各状態表示)。
 * 目標容量入力は常に表示したままにし、失敗後もその場で目標値を変更して再実行できるようにする。
 * fixedTargetを指定した場合は目標容量入力自体を表示しない(下記コンポーネント冒頭を参照)。
 */
export function CompressPanel({
  fileName,
  imageNumber,
  job,
  sourceKind,
  defaultTargetValue,
  defaultTargetUnit,
  onCompress,
  onCancel,
  onTargetChange,
  messages,
  fixedTarget,
}: CompressPanelProps) {
  const isProcessing = job?.status.kind === "queued" || job?.status.kind === "processing";
  const panelMessages = messages.compressionPanel;
  useTrackProcessingOutcome(job?.status);
  const status = job?.status;
  const verdict =
    job?.status.kind === "done"
      ? compressionVerdict(
          job.status.result.targetBytes,
          job.status.result,
          "done",
          (fixedTarget ?? job.target).bytes,
          reusesOriginalFile(job.status.result, sourceKind)
            ? undefined
            : OUTPUT_FORMAT_LABEL[job.status.result.outputFormat],
        )
      : null;
  const statusText =
    status?.kind === "queued"
      ? panelMessages.queued
      : status?.kind === "cancelled"
        ? messages.common.cancelled
        : status?.kind === "needs-reprocess"
          ? panelMessages.needsReprocess
          : verdict
            ? messages.compressionResult[verdict]
            : "";
  const showStatus =
    status?.kind === "queued" || status?.kind === "cancelled" || status?.kind === "needs-reprocess";

  const handleCompress = (target: CompressionTarget) => {
    trackToolEvent({ name: "process_start" });
    onCompress(target);
  };

  return (
    <div class="compress-panel">
      {fixedTarget ? (
        <button
          type="button"
          class="btn-primary compress-target__submit"
          disabled={isProcessing}
          onClick={() => handleCompress(fixedTarget)}
        >
          {panelMessages.compress}
        </button>
      ) : (
        <CompressTargetInput
          defaultValue={defaultTargetValue}
          defaultUnit={defaultTargetUnit}
          disabled={isProcessing}
          onCompress={handleCompress}
          onTargetChange={onTargetChange}
          compareTargetBytes
          messages={panelMessages}
        />
      )}

      <p
        class={showStatus ? "compress-panel__status" : "compression-result-announcement"}
        role="status"
      >
        {statusText}
      </p>

      {job?.status.kind === "processing" && (
        <div class="compress-panel__processing">
          <p class="compress-panel__status">
            {panelMessages.phaseLabel[job.status.progress.phase]}
            {job.status.progress.attempt > 0 &&
              panelMessages.attemptSuffix(
                job.status.progress.attempt,
                job.status.progress.maxAttempts,
              )}
          </p>
          <button type="button" class="btn-secondary compress-panel__cancel" onClick={onCancel}>
            {messages.common.cancel}
          </button>
        </div>
      )}

      {job?.status.kind === "done" && (
        <CompressResultView
          fileName={fileName}
          imageNumber={imageNumber}
          result={job.status.result}
          targetBytes={(fixedTarget ?? job.target).bytes}
          sourceKind={sourceKind}
          messages={messages}
        />
      )}

      {job?.status.kind === "error" && (
        <div class="compress-panel__status compress-panel__status--error">
          <p role="alert">
            {panelMessages.errors[job.status.reason]} {messages.compressionResult.noOutput}
          </p>
          {job.status.reason === "target-unreachable" && (
            <p>{messages.compressionResult.nextAction}</p>
          )}
        </div>
      )}
    </div>
  );
}
