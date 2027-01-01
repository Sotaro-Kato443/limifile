import type { ImplementedLocaleKey } from "../../i18n/get-dictionary";
import type { FitInputError } from "./fit-constraints";

const en = {
  imageName: (number: number, name: string) => `Image ${number}: ${name}`,
  dimensionMode: "Dimension mode",
  exactMode: "Exact width and height",
  boundsMode: "Within limits (keep proportions)",
  maxWidth: "Maximum width (px)",
  maxHeight: "Maximum height (px)",
  boundsNote: "Enter at least one limit. No enlargement, padding or cropping.",
  planned: (width: number, height: number) => `Calculated dimensions: ${width}×${height} px`,
  widthLimitRow: (actual: number, bound: number | null) =>
    `Width: ${actual} px / ${bound === null ? "no limit set" : `limit ${bound} px`}`,
  heightLimitRow: (actual: number, bound: number | null) =>
    `Height: ${actual} px / ${bound === null ? "no limit set" : `limit ${bound} px`}`,
  width: "Exact width (px)",
  height: "Exact height (px)",
  cap: "Maximum file size",
  unit: "Capacity unit",
  minUnit: "Minimum size unit",
  minimum: "Minimum file size (optional)",
  minimumCleared: "The previous minimum was invalid. Re-enter it in the selected unit.",
  comparison: "Upper limit comparison",
  atMost: "At most (≤)",
  lessThan: "Less than (<)",
  capCleared: "The previous limit was invalid. Please re-enter the file size in the selected unit.",
  byteNote:
    "1 KB = 1,000 B; 1 MB = 1,000,000 B. Enter a limit of 1–50,000,000 whole bytes; fractional bytes are not accepted.",
  formatNote:
    "Input: JPEG, HEIC, static PNG or static WebP, up to 50 MiB each. Output: JPG, PNG or WebP.",
  outputFormat: "Output format",
  jpegOutputNote: "JPG fills transparent areas with white.",
  pngOutputNote:
    "PNG keeps transparency. Lossless encoding at fixed dimensions may not meet the size range.",
  webpOutputNote: "WebP keeps transparency, but lossy encoding can change colors.",
  heicOutputNote:
    "HEIC is decoded through an intermediate JPG, so the original detail is not preserved losslessly.",
  fixedDimensions: "Dimensions were not reduced to meet the size limit.",
  invalidOutput:
    "The browser could not produce a verified file in the selected format and dimensions.",
  padding: "White margins will fill the unused space so the whole image is kept.",
  upscaling: "The image will be enlarged to fit. Enlarging cannot restore original detail.",
  accept: "Allow these adjustments",
  consentError: "Confirm the listed adjustments before processing.",
  errors: {
    width: "Enter a whole width between 1 and 8,000 px.",
    height: "Enter a whole height between 1 and 8,000 px.",
    pixels: "These dimensions exceed the safe pixel limit.",
    bounds: "Enter a maximum width, a maximum height, or both.",
    proportion:
      "These limits would make one side smaller than 1 px or exceed safe output dimensions.",
    cap: "Enter an exact byte limit between 1 and 50,000,000 B using KB or MB.",
    minimum: "Leave the minimum empty or enter 1–50,000,000 whole bytes.",
    capacityRange: "No whole-byte size meets both limits. Change the range or comparison.",
  } satisfies Record<FitInputError, string>,
  start: "Resize and compress to JPG",
  startAlternate: (format: string) => `Resize and compress to ${format}`,
  original: "Original",
  output: "Output",
  passed: "Meets the specified file conditions.",
  exceeded: "Over the size limit. Do not use this candidate for submission.",
  below: "Below the minimum size. Do not use this candidate for submission.",
  missNote: (kind: "under" | "over", bytes: number) =>
    `No match among the measured candidates. ${kind === "under" ? "Short by" : "Over by"} ${bytes} B.`,
  minimumRow: (actual: number, required: number) => `Minimum: ${actual} B / ≥ ${required} B`,
  strictCapRow: (actual: number, required: number) => `Maximum: ${actual} B / < ${required} B`,
  belowPreview: "Preview under-minimum candidate",
  belowSave: "Save under-minimum candidate",
  belowDownload: "Download under-minimum candidate",
  belowShare: "Share under-minimum candidate",
  notGuaranteed: "This checks the file conditions below, not whether a website will accept it.",
  verification: "Measured file conditions",
  quality: (value: string) =>
    `JPG encoder quality setting: ${value}. Dimensions were not reduced to meet the size limit.`,
  widthRow: (actual: number, required: number) => `Width: ${actual} / ${required} px`,
  heightRow: (actual: number, required: number) => `Height: ${actual} / ${required} px`,
  capRow: (actual: number, required: number) => `Size: ${actual} B / limit ${required} B`,
  formatRow: (label: string, mime: string) => `Format: ${label} (${mime})`,
  candidatePreview: "Preview over-limit candidate",
  candidateSave: "Save over-limit candidate",
  candidateDownload: "Download over-limit candidate",
  candidateShare: "Share over-limit candidate",
  formatMismatch: "Choose a JPEG, HEIC, static PNG or static WebP image.",
  animated: "Animated PNG (APNG) is not supported.",
  animatedWebp: "Animated WebP is not supported.",
  unknownDimensions: "original dimensions unknown",
  intermediate: "Intermediate JPG (for processing)",
  stale: "Conditions changed. Run again to create a result for the new conditions.",
  invalidRequest:
    "The image or conditions did not match the confirmed request. Check them before trying again.",
};

const ja: typeof en = {
  imageName: (number, name) => `画像 ${number}：${name}`,
  dimensionMode: "寸法の指定方法",
  exactMode: "幅と高さを厳密に指定",
  boundsMode: "縦横比を維持して上限以内に収める",
  maxWidth: "幅の上限（px）",
  maxHeight: "高さの上限（px）",
  boundsNote: "幅・高さの少なくとも一方を入力してください。拡大・余白・切り抜きはありません。",
  planned: (width, height) => `算出寸法：${width}×${height} px`,
  widthLimitRow: (actual, bound) =>
    `幅：${actual} px / ${bound === null ? "上限指定なし" : `上限 ${bound} px`}`,
  heightLimitRow: (actual, bound) =>
    `高さ：${actual} px / ${bound === null ? "上限指定なし" : `上限 ${bound} px`}`,
  width: "指定する幅（px）",
  height: "指定する高さ（px）",
  cap: "最大ファイル容量",
  unit: "容量の単位",
  minUnit: "容量下限の単位",
  minimum: "最小ファイル容量（任意）",
  minimumCleared:
    "変更前の容量下限が無効だったため消去しました。選んだ単位で入力し直してください。",
  comparison: "容量上限の条件",
  atMost: "以下（≤）",
  lessThan: "未満（<）",
  capCleared: "変更前の容量上限が無効だったため消去しました。選んだ単位で入力し直してください。",
  byteNote:
    "1 KB＝1,000 B、1 MB＝1,000,000 B。換算後に1〜50,000,000 Bの整数となる値を入力してください。1 B未満の端数は入力できません。",
  formatNote:
    "入力はJPEG・HEIC・静止PNG・静止WebP（1枚50 MiBまで）、出力はJPG・PNG・WebPを選べます。",
  outputFormat: "出力形式",
  jpegOutputNote: "JPGでは透明部分が白になります。",
  pngOutputNote:
    "PNGは透明部分を保ちます。寸法を固定して可逆圧縮するため、指定容量に収まらないことがあります。",
  webpOutputNote: "WebPは透明部分を保ちます。非可逆圧縮のため色が変わることがあります。",
  heicOutputNote: "HEICは中間JPGを経由するため、元画像の画質を無損失では保持できません。",
  fixedDimensions: "容量のために出力寸法を縮めることはありません。",
  invalidOutput: "選んだ形式・寸法のファイルを生成できなかったか、安全に確認できませんでした。",
  padding: "画像全体を残すため、空いた部分に白い余白を付けます。",
  upscaling: "指定寸法に合わせて画像を拡大します。拡大しても元画像の細部は増えません。",
  accept: "上記の調整を許可する",
  consentError: "処理前に、表示された調整内容を確認して許可してください。",
  errors: {
    width: "幅は1〜8,000 pxの整数で入力してください。",
    height: "高さは1〜8,000 pxの整数で入力してください。",
    pixels: "指定寸法の総画素数が安全上限を超えています。",
    bounds: "幅・高さの少なくとも一方の上限を入力してください。",
    proportion: "この上限では、一辺が1 px未満になるか、安全な出力寸法を超えます。",
    cap: "KBまたはMBで、1〜50,000,000 Bの整数に換算できる上限を入力してください。",
    minimum: "下限は空欄にするか、1〜50,000,000 Bの整数に換算できる値を入力してください。",
    capacityRange:
      "両方の条件を満たす整数バイトがありません。容量の範囲または上限の条件を変更してください。",
  },
  start: "寸法と容量を指定してJPGに調整",
  startAlternate: (format) => `寸法と容量を指定して${format}に調整`,
  original: "元画像",
  output: "出力",
  passed: "指定したファイル条件を満たしています。",
  exceeded: "容量上限を超えています。この候補は提出には使わないでください。",
  below: "容量下限に届きません。この候補は提出には使わないでください。",
  missNote: (kind, bytes) =>
    `測定した候補の中では条件を満たせませんでした。${kind === "under" ? "不足" : "超過"}：${bytes} B。`,
  minimumRow: (actual, required) => `下限：${actual} B / ${required} B 以上`,
  strictCapRow: (actual, required) => `上限：${actual} B / ${required} B 未満`,
  belowPreview: "容量不足候補を確認",
  belowSave: "容量不足候補を保存",
  belowDownload: "容量不足候補をダウンロード",
  belowShare: "容量不足候補を共有",
  notGuaranteed:
    "以下のファイル条件を確認する機能です。提出先での受理を保証するものではありません。",
  verification: "実測したファイル条件",
  quality: (value) =>
    `JPGエンコードの品質設定：${value}。容量のために指定寸法を縮めることはありません。`,
  widthRow: (actual, required) => `幅：${actual} / ${required} px`,
  heightRow: (actual, required) => `高さ：${actual} / ${required} px`,
  capRow: (actual, required) => `容量：${actual} B / 上限 ${required} B`,
  formatRow: (label, mime) => `形式：${label}（${mime}）`,
  candidatePreview: "容量超過候補を確認",
  candidateSave: "容量超過候補を保存",
  candidateDownload: "容量超過候補をダウンロード",
  candidateShare: "容量超過候補を共有",
  formatMismatch: "JPEG・HEIC・静止PNG・静止WebPを選んでください。",
  animated: "アニメーションPNG（APNG）は処理できません。",
  animatedWebp: "アニメーションWebPは処理できません。",
  unknownDimensions: "元の寸法は不明",
  intermediate: "処理用の中間JPG",
  stale: "条件が変更されました。新しい条件で再度処理してください。",
  invalidRequest:
    "元画像か条件が確認時と一致しなかったため、処理を中止しました。入力を確認してください。",
};

export type FitMessages = typeof en;
export function getFitMessages(locale: ImplementedLocaleKey): FitMessages {
  return locale === "ja" ? ja : en;
}
