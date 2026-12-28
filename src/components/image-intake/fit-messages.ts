import type { ImplementedLocaleKey } from "../../i18n/get-dictionary";
import type { FitInputError } from "./fit-constraints";

const en = {
  imageName: (number: number, name: string) => `Image ${number}: ${name}`,
  width: "Exact width (px)",
  height: "Exact height (px)",
  cap: "Maximum file size",
  unit: "Capacity unit",
  capCleared: "The previous limit was invalid. Please re-enter the file size in the selected unit.",
  byteNote:
    "1 KB = 1,000 B; 1 MB = 1,000,000 B. Enter a limit of 1–50,000,000 whole bytes; fractional bytes are not accepted.",
  formatNote:
    "Input: JPEG or static PNG, up to 50 MiB each. Output: JPG. Transparent areas become white.",
  padding: "White margins will fill the unused space so the whole image is kept.",
  upscaling: "The image will be enlarged to fit. Enlarging cannot restore original detail.",
  accept: "Allow these adjustments",
  consentError: "Confirm the listed adjustments before processing.",
  errors: {
    width: "Enter a whole width between 1 and 8,000 px.",
    height: "Enter a whole height between 1 and 8,000 px.",
    pixels: "These dimensions exceed the safe pixel limit.",
    cap: "Enter an exact byte limit between 1 and 50,000,000 B using KB or MB.",
  } satisfies Record<FitInputError, string>,
  start: "Resize and compress to JPG",
  original: "Original",
  output: "Output",
  passed: "Meets the specified file conditions.",
  exceeded: "Over the size limit. Do not use this candidate for submission.",
  notGuaranteed: "This checks the file conditions below, not whether a website will accept it.",
  verification: "Measured file conditions",
  quality: (value: string) =>
    `JPG encoder quality setting: ${value}. Dimensions were not reduced to meet the size limit.`,
  widthRow: (actual: number, required: number) => `Width: ${actual} / ${required} px`,
  heightRow: (actual: number, required: number) => `Height: ${actual} / ${required} px`,
  capRow: (actual: number, required: number) => `Size: ${actual} B / limit ${required} B`,
  formatRow: "Format: JPG (image/jpeg)",
  candidatePreview: "Preview over-limit candidate",
  candidateSave: "Save over-limit candidate",
  candidateDownload: "Download over-limit candidate",
  candidateShare: "Share over-limit candidate",
  formatMismatch: "This tool accepts JPEG and static PNG only.",
  animated: "Animated PNG (APNG) is not supported.",
  stale: "Conditions changed. Run again to create a result for the new conditions.",
  invalidRequest:
    "The image or conditions did not match the confirmed request. Check them before trying again.",
};

const ja: typeof en = {
  imageName: (number, name) => `画像 ${number}：${name}`,
  width: "指定する幅（px）",
  height: "指定する高さ（px）",
  cap: "最大ファイル容量",
  unit: "容量の単位",
  capCleared: "変更前の容量上限が無効だったため消去しました。選んだ単位で入力し直してください。",
  byteNote:
    "1 KB＝1,000 B、1 MB＝1,000,000 B。換算後に1〜50,000,000 Bの整数となる値を入力してください。1 B未満の端数は入力できません。",
  formatNote: "入力はJPEGまたは静止PNG（1枚50 MiBまで）、出力はJPGです。透明部分は白になります。",
  padding: "画像全体を残すため、空いた部分に白い余白を付けます。",
  upscaling: "指定寸法に合わせて画像を拡大します。拡大しても元画像の細部は増えません。",
  accept: "上記の調整を許可する",
  consentError: "処理前に、表示された調整内容を確認して許可してください。",
  errors: {
    width: "幅は1〜8,000 pxの整数で入力してください。",
    height: "高さは1〜8,000 pxの整数で入力してください。",
    pixels: "指定寸法の総画素数が安全上限を超えています。",
    cap: "KBまたはMBで、1〜50,000,000 Bの整数に換算できる上限を入力してください。",
  },
  start: "寸法と容量を指定してJPGに調整",
  original: "元画像",
  output: "出力",
  passed: "指定したファイル条件を満たしています。",
  exceeded: "容量上限を超えています。この候補は提出には使わないでください。",
  notGuaranteed:
    "以下のファイル条件を確認する機能です。提出先での受理を保証するものではありません。",
  verification: "実測したファイル条件",
  quality: (value) =>
    `JPGエンコードの品質設定：${value}。容量のために指定寸法を縮めることはありません。`,
  widthRow: (actual, required) => `幅：${actual} / ${required} px`,
  heightRow: (actual, required) => `高さ：${actual} / ${required} px`,
  capRow: (actual, required) => `容量：${actual} B / 上限 ${required} B`,
  formatRow: "形式：JPG（image/jpeg）",
  candidatePreview: "容量超過候補を確認",
  candidateSave: "容量超過候補を保存",
  candidateDownload: "容量超過候補をダウンロード",
  candidateShare: "容量超過候補を共有",
  formatMismatch: "このツールはJPEGと静止PNGのみ対応しています。",
  animated: "アニメーションPNG（APNG）は処理できません。",
  stale: "条件が変更されました。新しい条件で再度処理してください。",
  invalidRequest:
    "元画像か条件が確認時と一致しなかったため、処理を中止しました。入力を確認してください。",
};

export type FitMessages = typeof en;
export function getFitMessages(locale: ImplementedLocaleKey): FitMessages {
  return locale === "ja" ? ja : en;
}
