import { useEffect, useState } from "preact/hooks";
import { ImageDropZone } from "./image-intake/image-drop-zone";
import { ImageFitPanel } from "./image-intake/image-fit-panel";
import { getFitMessages } from "./image-intake/fit-messages";
import { useImageIntake } from "./image-intake/use-image-intake";
import { useTargetFit } from "./image-intake/use-target-fit";
import { PrivacyNotice } from "./privacy-notice";
import { getDictionary, type ImplementedLocaleKey } from "../i18n/get-dictionary";

const FORMATS = ["jpeg", "png", "heic", "webp"] as const;

export function ImageFitWorkbench({ locale }: { locale: ImplementedLocaleKey }) {
  const { items, addFiles, removeItem, clearAll, cancelFitHeic } = useImageIntake({
    allowedFormats: FORMATS,
    enableRasterPreDecodeSafety: true,
    staticOrientedRaster: true,
  });
  const dictionary = getDictionary(locale);
  const ui = dictionary.ui;
  const labels = getFitMessages(locale);
  const fit = useTargetFit(ui.signatureResizer.panel.errors, FORMATS, true);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return (
    <div class="image-workbench">
      <ImageDropZone
        onFiles={addFiles}
        disabled={!hydrated || !fit.isSupported}
        formatsHint="JPEG / PNG / HEIC / WebP"
        accept="image/jpeg,image/png,image/heic,image/heif,image/webp,.jpg,.jpeg,.png,.heic,.heif,.webp"
        messages={ui.dropZone}
      />
      <p class="signature-resizer-workbench__note">{labels.formatNote}</p>
      <PrivacyNotice text={dictionary.privacyNotice} />
      {hydrated && !fit.isSupported && (
        <p role="alert" class="signature-resizer-workbench__unsupported">
          {ui.signatureResizer.unsupportedBrowser}
        </p>
      )}
      {items.length > 0 && (
        <div class="image-list">
          <div class="image-list__header">
            <p class="image-list__count">{ui.imageList.selectedCount(items.length)}</p>
            <button
              type="button"
              class="image-list__clear-all"
              onClick={() => {
                fit.clearJobs();
                clearAll();
              }}
            >
              {ui.common.removeAll}
            </button>
          </div>
          <ul class="image-list__items">
            {items.map((item, index) => {
              const imageLabel = labels.imageName(index + 1, item.file.name);
              const status = item.status;
              const eligibility = fit.eligibilityFor(item);
              const heic = status.kind === "heic-done" ? status.result : undefined;
              const thumbnail =
                heic?.objectUrl ?? (status.kind === "ready" ? item.objectUrl : null);
              const heicWorking =
                status.kind === "heic-pending" || status.kind === "heic-converting";
              const errors = {
                "unsupported-format": labels.formatMismatch,
                "raster-animated-png": labels.animated,
                "raster-animated-webp": labels.animatedWebp,
                "heic-error": ui.intakeErrors.heicConvertFailed,
                "heic-too-large": ui.intakeErrors.heicTooLarge,
                "heic-unsupported-browser": ui.intakeErrors.heicUnsupportedBrowser,
                "raster-too-large": ui.intakeErrors.rasterTooLarge,
                "raster-unsafe-dimensions": ui.intakeErrors.rasterUnsafeDimensions,
                "raster-decode-failed": ui.intakeErrors.rasterDecodeFailed,
                error: ui.intakeErrors.analyzeFailed,
              };
              const error =
                status.kind in errors ? errors[status.kind as keyof typeof errors] : null;
              return (
                <li key={item.id} class="image-list-item fit-list-item">
                  {thumbnail && <img class="image-list-item__thumbnail" src={thumbnail} alt="" />}
                  <div class="image-list-item__details">
                    <p class="image-list-item__name">{imageLabel}</p>
                    {status.kind === "analyzing" && <p role="status">{ui.listItem.analyzing}</p>}
                    {heicWorking && (
                      <div>
                        <p role="status">
                          {status.kind === "heic-pending"
                            ? ui.listItem.heicQueued
                            : ui.listItem.heicConverting}
                        </p>
                        <button
                          type="button"
                          class="btn-secondary"
                          onClick={() => cancelFitHeic(item.id)}
                        >
                          {ui.common.cancel}
                        </button>
                      </div>
                    )}
                    {status.kind === "heic-cancelled" && <p role="status">{ui.common.cancelled}</p>}
                    {error && (
                      <p role="alert" class="image-list-item__status--error">
                        {error}
                      </p>
                    )}
                    {eligibility.kind === "ready" && (
                      <ImageFitPanel
                        imageLabel={imageLabel}
                        source={eligibility.source}
                        sourceFormat={heic ? "heic" : eligibility.source.format}
                        intermediateBytes={heic?.jpegBytes}
                        originalBytes={item.file.size}
                        job={fit.jobs[item.id]}
                        labels={labels}
                        ui={ui}
                        onStart={(request) => fit.startTargetFit(item, request)}
                        onCancel={() => fit.cancelTargetFit(item.id)}
                        onInvalidate={() => fit.removeJob(item.id)}
                      />
                    )}
                  </div>
                  <button
                    type="button"
                    class="image-list-item__remove"
                    aria-label={ui.listItem.removeAriaLabel(imageLabel)}
                    onClick={() => {
                      fit.removeJob(item.id);
                      removeItem(item.id);
                    }}
                  >
                    {ui.common.remove}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
