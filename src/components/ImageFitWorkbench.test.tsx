import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ImageFitWorkbench } from "./ImageFitWorkbench";
import { syntheticCandidate } from "../../test/fixtures/fit-candidate";
import { fitWebp } from "../../test/fixtures/fit-webp";
import { fitFixture, fixtureBytes } from "../../test/fixtures/fit-images";
import type {
  TargetFitWorkerRequestMessage,
  TargetFitWorkerResultMessage,
} from "./image-intake/target-fit.worker";

let workers: MockWorker[] = [];
class MockWorker extends EventTarget {
  tasks: TargetFitWorkerRequestMessage[] = [];
  terminated = false;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  constructor() {
    super();
    workers.push(this);
  }
  postMessage(message: TargetFitWorkerRequestMessage) {
    this.tasks.push(message);
  }
  terminate() {
    this.terminated = true;
  }
  emit(result: TargetFitWorkerResultMessage) {
    this.dispatchEvent(new MessageEvent("message", { data: result }));
  }
}
const decoder = vi.fn();
const URL_MAP = new Map<string, Blob>();
let nextUrl: number;
const startLabel = "Resize and compress to JPG";
function jpeg(name = "same.jpg") {
  return new File([fixtureBytes(fitFixture.oriented)], name, { type: "image/jpeg" });
}
function choose(container: Element, files: File[]) {
  const input = container.querySelector('input[type="file"]');
  if (!input) throw new Error("file selection absent");
  fireEvent.change(input, { target: { files } });
}
function fill(form: HTMLElement, width: string, height: string, cap: string) {
  const w = within(form);
  fireEvent.input(w.getByLabelText("Exact width (px)"), { target: { value: width } });
  fireEvent.input(w.getByLabelText("Exact height (px)"), { target: { value: height } });
  fireEvent.input(w.getByLabelText("Maximum file size"), { target: { value: cap } });
}
function response(
  worker: MockWorker,
  taskNumber: number,
  size: number,
  status: "done" | "unreachable",
) {
  const task = worker.tasks[taskNumber];
  const c = syntheticCandidate(size, task.targetWidth, task.targetHeight);
  worker.emit(
    status === "done"
      ? { id: task.id, type: "result", status, candidate: c, encodeCount: 2, elapsedMs: 5 }
      : { id: task.id, type: "result", status, bestCandidate: c, encodeCount: 2, elapsedMs: 5 },
  );
}

beforeEach(() => {
  workers = [];
  nextUrl = 0;
  URL_MAP.clear();
  decoder.mockReset();
  decoder.mockImplementation(async (blob: Blob) => ({
    width: blob.type === "image/png" ? 5 : 200,
    height: blob.type === "image/png" ? 3 : 400,
    close: vi.fn(),
  }));
  vi.stubGlobal("Worker", MockWorker);
  vi.stubGlobal("createImageBitmap", decoder);
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      convertToBlob() {}
    },
  );
  vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
    const url = `blob:fit-${++nextUrl}`;
    if (!(blob instanceof Blob)) throw new TypeError("expected an image Blob");
    URL_MAP.set(url, blob);
    return url;
  });
  vi.spyOn(URL, "revokeObjectURL").mockImplementation((url) => {
    URL_MAP.delete(url);
  });
  window.history.replaceState({}, "", "/resize-and-compress-image/");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState({}, "", "/");
});

describe("experimental resize + compress island with mocked browser primitives", () => {
  it.each([
    ["en", "Exact width (px)", "Exact height (px)", "Maximum file size", "Capacity unit"],
    ["ja", "指定する幅（px）", "指定する高さ（px）", "最大ファイル容量", "容量の単位"],
  ] as const)(
    "converts a valid cap independently of dimensions and consent (%s)",
    async (locale, width, height, cap, unit) => {
      const { container } = render(<ImageFitWorkbench locale={locale} />);
      choose(container, [jpeg()]);
      const form = within(await screen.findByRole("form"));
      const enter = (label: string, value: string) =>
        fireEvent.input(form.getByLabelText(label), { target: { value } });
      const switchTo = (value: string) =>
        fireEvent.change(form.getByLabelText(unit), { target: { value } });

      for (const [w, h, kb, mb] of [
        ["", "", "1", "0.001"],
        ["0", "400", "0.001", "0.000001"],
        ["200", "", "50000", "50"],
        ["400", "800", "1000", "1"],
        ["200", "400", "1.001", "0.001001"],
      ]) {
        enter(width, w);
        enter(height, h);
        enter(cap, kb);
        switchTo("MB");
        expect(form.getByLabelText(cap)).toHaveValue(mb);
        switchTo("KB");
        expect(form.getByLabelText(cap)).toHaveValue(kb);
      }
    },
  );

  it("keeps an empty cap empty and clears invalid amounts when changing units", async () => {
    const { container } = render(<ImageFitWorkbench locale="en" />);
    choose(container, [jpeg()]);
    const form = within(await screen.findByRole("form"));
    const cap = form.getByLabelText("Maximum file size");
    const unit = form.getByLabelText("Capacity unit");
    fireEvent.change(unit, { target: { value: "MB" } });
    expect(cap).toHaveValue("");
    expect(form.queryByRole("status")).not.toBeInTheDocument();
    fireEvent.input(cap, { target: { value: "51" } });
    fireEvent.change(unit, { target: { value: "KB" } });
    expect(cap).toHaveValue("");
    expect(form.getByRole("status")).toHaveTextContent("re-enter the file size");
    fireEvent.input(cap, { target: { value: "0.000001" } });
    expect(form.queryByRole("status")).not.toBeInTheDocument();
    fireEvent.change(unit, { target: { value: "MB" } });
    expect(cap).toHaveValue("");
    expect(form.getByRole("status")).toHaveTextContent("re-enter the file size");
  });

  it("converts the minimum independently before dimensions are entered", async () => {
    const { container } = render(<ImageFitWorkbench locale="en" />);
    choose(container, [jpeg()]);
    const form = within(await screen.findByRole("form"));
    fireEvent.input(form.getByLabelText("Minimum file size (optional)"), {
      target: { value: "1.001" },
    });
    fireEvent.change(form.getByLabelText("Minimum size unit"), { target: { value: "MB" } });
    expect(form.getByLabelText("Minimum file size (optional)")).toHaveValue("0.001001");
    expect(form.getByLabelText("Capacity unit")).toHaveValue("KB");
    fireEvent.input(form.getByLabelText("Minimum file size (optional)"), {
      target: { value: "0.0000001" },
    });
    fireEvent.change(form.getByLabelText("Minimum size unit"), { target: { value: "KB" } });
    expect(form.getByLabelText("Minimum file size (optional)")).toHaveValue("");
    expect(form.getByRole("status")).toHaveTextContent("previous minimum was invalid");
  });

  it("shows verified below-minimum candidate only, with a distinct name and invalidation", async () => {
    const { container } = render(<ImageFitWorkbench locale="en" />);
    choose(container, [jpeg()]);
    const form = await screen.findByRole("form");
    const fields = within(form);
    const item = within(form.closest("li")!);
    fill(form, "100", "200", "10");
    fireEvent.input(fields.getByLabelText("Minimum file size (optional)"), {
      target: { value: "1" },
    });
    fireEvent.change(fields.getByLabelText("Upper limit comparison"), { target: { value: "lt" } });
    fireEvent.click(fields.getByRole("button", { name: startLabel }));
    await waitFor(() => expect(workers[0]?.tasks).toHaveLength(1));
    expect(workers[0].tasks[0]).toMatchObject({
      maxBytes: 10000,
      minBytes: 1000,
      upperComparator: "lt",
    });
    response(workers[0], 0, 999, "unreachable");
    expect(await item.findByRole("link")).toHaveAttribute("download", "same-under-minimum.jpg");
    expect(item.getByText(/Short by 1 B/)).toBeInTheDocument();
    expect(item.getByText(/Maximum: 999 B \/ < 10000 B/)).toBeInTheDocument();
    const url = item.getByRole("link").getAttribute("href")!;
    fireEvent.change(fields.getByLabelText("Minimum size unit"), { target: { value: "MB" } });
    expect(item.getByRole("link")).toHaveAttribute("href", url);
    fireEvent.change(fields.getByLabelText("Upper limit comparison"), { target: { value: "lte" } });
    expect(item.queryByRole("link")).not.toBeInTheDocument();
    expect(URL_MAP.has(url)).toBe(false);
  });

  it("reads actual JPEG magic and uses decoded (EXIF-oriented) dimensions for consent, not raw SOF dimensions", async () => {
    const { container } = render(<ImageFitWorkbench locale="en" />);
    choose(container, [
      new File([fixtureBytes(fitFixture.oriented)], "portrait.png", { type: "image/png" }),
    ]);
    const form = await screen.findByRole("form", { name: "Image 1: portrait.png" });
    expect(decoder).toHaveBeenCalledTimes(1);
    expect(decoder.mock.calls[0][0].type).toBe("image/jpeg");
    expect(decoder.mock.calls[0][1]).toEqual({ imageOrientation: "from-image" });
    expect(screen.getByText(/Original: 200×400 px/)).toBeInTheDocument();
    fill(form, "800", "800", "100");
    const f = within(form);
    expect(f.getByText(/White margins/)).toBeInTheDocument();
    expect(f.getByText(/enlarged to fit/)).toBeInTheDocument();
    fireEvent.click(f.getByRole("button", { name: startLabel }));
    expect(f.getByRole("alert")).toHaveTextContent("Confirm the listed adjustments");
    expect(workers).toHaveLength(0);
    fireEvent.click(f.getByRole("checkbox", { name: "Allow these adjustments" }));
    fireEvent.click(f.getByRole("button", { name: startLabel }));
    await waitFor(() => expect(workers[0]?.tasks).toHaveLength(1));
    expect(workers[0].tasks[0]).toMatchObject({
      sourceFormat: "jpeg",
      targetWidth: 800,
      targetHeight: 800,
      maxBytes: 100_000,
      fitMode: "contain",
      background: { r: 255, g: 255, b: 255 },
      containApproval: { sourceWidth: 200, sourceHeight: 400, padding: true, upscaling: true },
    });
  });

  it("retains the same byte cap across equivalent edits, then revokes only the edited image and never resurrects it", async () => {
    const { container } = render(<ImageFitWorkbench locale="en" />);
    choose(container, [jpeg(), jpeg()]);
    const a = await screen.findByRole("form", { name: "Image 1: same.jpg" });
    const b = await screen.findByRole("form", { name: "Image 2: same.jpg" });
    fill(a, "100", "200", "100");
    fill(b, "100", "200", "100");
    fireEvent.click(within(a).getByRole("button", { name: startLabel }));
    fireEvent.click(within(b).getByRole("button", { name: startLabel }));
    await waitFor(() => expect(workers[0]?.tasks).toHaveLength(1));
    response(workers[0], 0, 100_000, "done");
    await waitFor(() => expect(workers[0].tasks).toHaveLength(2));
    response(workers[0], 1, 99_999, "done");
    const imageA = within(a.closest("li")!);
    const imageB = within(b.closest("li")!);
    await waitFor(() =>
      expect(imageB.getByText("Meets the specified file conditions.")).toBeInTheDocument(),
    );
    expect(imageA.getByText("Size: 100000 B / limit 100000 B")).toBeInTheDocument();
    const aLink = imageA.getByRole("link").getAttribute("href")!;
    const bLink = imageB.getByRole("link").getAttribute("href")!;
    expect(URL_MAP.get(aLink)?.size).toBe(100_000);
    expect(URL_MAP.get(bLink)?.size).toBe(99_999);
    fireEvent.input(within(a).getByLabelText("Maximum file size"), {
      target: { value: "100.000" },
    });
    expect(imageA.getByRole("link")).toHaveAttribute("href", aLink);
    fireEvent.change(within(a).getByLabelText("Capacity unit"), { target: { value: "MB" } });
    expect(within(a).getByLabelText("Maximum file size")).toHaveValue("0.1");
    expect(imageA.getByRole("link")).toHaveAttribute("href", aLink);
    fireEvent.input(within(a).getByLabelText("Maximum file size"), {
      target: { value: "0.0000001" },
    });
    expect(imageA.queryByRole("link")).not.toBeInTheDocument();
    expect(imageA.queryByRole("button", { name: "Preview JPG" })).not.toBeInTheDocument();
    expect(URL_MAP.has(aLink)).toBe(false);
    fireEvent.input(within(a).getByLabelText("Maximum file size"), { target: { value: "0.1" } });
    expect(imageA.queryByRole("link")).not.toBeInTheDocument();
    expect(imageB.getByRole("link")).toHaveAttribute("href", bLink);
    expect(URL_MAP.has(bLink)).toBe(true);
    fireEvent.click(imageB.getByRole("button", { name: /Remove Image 2: same.jpg/ }));
    expect(URL_MAP.has(bLink)).toBe(false);
    expect(screen.queryByRole("form", { name: "Image 2: same.jpg" })).not.toBeInTheDocument();
  });

  it("rejects animated PNG before decode, then accepts a static transparent PNG and labels the over-cap JPG candidate", async () => {
    const { container } = render(<ImageFitWorkbench locale="en" />);
    choose(container, [
      new File([fixtureBytes(fitFixture.animated)], "animated.png", { type: "image/png" }),
      new File([fixtureBytes(fitFixture.transparent)], "static.png", { type: "image/png" }),
    ]);
    expect(await screen.findByText("Animated PNG (APNG) is not supported.")).toBeInTheDocument();
    const f = within(await screen.findByRole("form", { name: "Image 2: static.png" }));
    expect(decoder).toHaveBeenCalledTimes(1);
    const form = screen.getByRole("form", { name: "Image 2: static.png" });
    fill(form, "5", "3", "100");
    fireEvent.click(f.getByRole("button", { name: startLabel }));
    await waitFor(() => expect(workers[0]?.tasks).toHaveLength(1));
    response(workers[0], 0, 100_001, "unreachable");
    const entry = within(form.closest("li")!);
    expect(await entry.findByRole("alert")).toHaveTextContent(
      "Do not use this candidate for submission.",
    );
    expect(entry.getByRole("link", { name: "Download over-limit candidate" })).toHaveAttribute(
      "download",
      "static-over-limit.jpg",
    );
    expect(entry.queryByText("Meets the specified file conditions.")).not.toBeInTheDocument();
  });

  it("blocks edits while processing, cancellation and late output do not restore a URL", async () => {
    const { container } = render(<ImageFitWorkbench locale="en" />);
    choose(container, [jpeg()]);
    const form = await screen.findByRole("form", { name: "Image 1: same.jpg" });
    fill(form, "100", "200", "100");
    fireEvent.click(within(form).getByRole("button", { name: startLabel }));
    await waitFor(() => expect(workers[0]?.tasks).toHaveLength(1));
    expect(within(form).getByLabelText("Exact width (px)")).toBeDisabled();
    const row = within(form.closest("li")!);
    fireEvent.click(row.getByRole("button", { name: "Cancel" }));
    expect(workers[0].terminated).toBe(true);
    response(workers[0], 0, 100_000, "done");
    await waitFor(() => expect(within(form).getByLabelText("Exact width (px)")).toBeEnabled());
    expect(row.queryByRole("link")).not.toBeInTheDocument();
    expect(URL_MAP.size).toBe(1);
  });

  it("rejects a forged success payload without minting an output URL", async () => {
    const { container } = render(<ImageFitWorkbench locale="en" />);
    choose(container, [jpeg()]);
    const f = await screen.findByRole("form", { name: "Image 1: same.jpg" });
    fill(f, "100", "200", "100");
    fireEvent.click(within(f).getByRole("button", { name: startLabel }));
    await waitFor(() => expect(workers[0]?.tasks).toHaveLength(1));
    response(workers[0], 0, 100_001, "done");
    const row = within(f.closest("li")!);
    expect(await row.findByRole("alert")).toBeInTheDocument();
    expect(row.queryByRole("link")).not.toBeInTheDocument();
    expect(URL_MAP.size).toBe(1);
  });
});

function heic(name = "same.heic") {
  // Only the intake magic is faked. The existing separate WASM fixture test performs actual HEIC decode.
  return new File(
    [
      Uint8Array.from([
        0, 0, 0, 20, 102, 116, 121, 112, 104, 101, 105, 99, 0, 0, 0, 0, 104, 101, 105, 99,
      ]),
    ],
    name,
    { type: "image/heic" },
  );
}

function heicReply(worker: MockWorker, data: Record<string, unknown>) {
  worker.dispatchEvent(new MessageEvent("message", { data: { id: worker.tasks[0].id, ...data } }));
}

describe("STEP 5B inputs: HEIC intermediates and static WebP", () => {
  it("handles mixed HEIC and falsely labelled static WebP independently, without an intermediate save", async () => {
    const { container } = render(<ImageFitWorkbench locale="en" />);
    const original = heic("mixed.heic");
    choose(container, [
      original,
      new File([fixtureBytes(fitWebp.transparent)], "mixed.png", { type: "image/png" }),
    ]);
    await waitFor(() => expect(workers[0]?.tasks).toHaveLength(1));
    const middle = fixtureBytes(fitFixture.oriented);
    heicReply(workers[0], {
      status: "done",
      jpegBuffer: middle.buffer,
      jpegType: "image/jpeg",
      width: 400,
      height: 200,
    });
    const h = await screen.findByRole("form", { name: "Image 1: mixed.heic" });
    const w = await screen.findByRole("form", { name: "Image 2: mixed.png" });
    const heicRow = within(h.closest("li")!);
    const webpRow = within(w.closest("li")!);
    expect(heicRow.getByText(/original dimensions unknown/)).toHaveTextContent(
      `Original: HEIC, ${original.size} B`,
    );
    expect(heicRow.getByText(/Intermediate JPG/)).toHaveTextContent(
      `200×400 px, ${middle.byteLength} B`,
    );
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(decoder.mock.calls.some(([blob]) => blob.type === "image/webp")).toBe(true);
    fill(h, "100", "200", "100");
    fill(w, "100", "200", "100");
    for (const form of [h, w])
      fireEvent.click(within(form).getByRole("button", { name: startLabel }));
    await waitFor(() => expect(workers[1]?.tasks).toHaveLength(1));
    expect(workers[1].tasks[0].sourceFormat).toBe("jpeg");
    expect(workers[1].tasks[0].buffer.byteLength).toBe(middle.byteLength);
    response(workers[1], 0, 100_000, "done");
    await waitFor(() => expect(workers[1].tasks).toHaveLength(2));
    expect(workers[1].tasks[1].sourceFormat).toBe("webp");
    response(workers[1], 1, 81_000, "done");
    await waitFor(() => expect(webpRow.getByRole("link")).toBeInTheDocument());
    for (const [row, bytes] of [
      [heicRow, 100_000],
      [webpRow, 81_000],
    ] as const) {
      const link = row.getByRole("link");
      expect(link).toHaveAttribute("download", "mixed.jpg");
      expect(URL_MAP.get(link.getAttribute("href")!)?.size).toBe(bytes);
      expect(URL_MAP.get(link.getAttribute("href")!)?.type).toBe("image/jpeg");
    }
  });

  it("rejects animated, truncated and fake WebP before browser decode", async () => {
    const { container } = render(<ImageFitWorkbench locale="en" />);
    choose(container, [
      new File([fixtureBytes(fitWebp.animated)], "animated.webp", { type: "image/webp" }),
      new File([fixtureBytes(fitWebp.lossy).slice(0, -1)], "truncated.webp", {
        type: "image/webp",
      }),
      new File(["not image"], "fake.webp", { type: "image/webp" }),
    ]);
    await waitFor(() => expect(screen.getAllByRole("alert")).toHaveLength(3));
    expect(screen.getByText("Animated WebP is not supported.")).toBeInTheDocument();
    expect(decoder).not.toHaveBeenCalled();
    expect(workers).toHaveLength(0);
  });

  it("cancels HEIC without restoring stale output, then an independent failure remains unsavable", async () => {
    const { container } = render(<ImageFitWorkbench locale="en" />);
    choose(container, [heic("same.heic"), heic("same.heic")]);
    await waitFor(() => expect(workers[0]?.tasks).toHaveLength(1));
    const row = within(screen.getByText("Image 1: same.heic").closest("li")!);
    fireEvent.click(row.getByRole("button", { name: "Cancel" }));
    heicReply(workers[0], {
      status: "done",
      jpegBuffer: fixtureBytes(fitFixture.oriented).buffer,
      jpegType: "image/jpeg",
    });
    expect(workers[0].terminated).toBe(true);
    await waitFor(() => expect(workers[1]?.tasks).toHaveLength(1));
    heicReply(workers[1], { status: "unsafe-dimensions" });
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(row.getByRole("status")).toHaveTextContent(/cancel/i);
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(decoder).not.toHaveBeenCalled();
  });

  it("rejects a mislabeled HEIC intermediate even if the encoder reports success", async () => {
    const { container } = render(<ImageFitWorkbench locale="en" />);
    choose(container, [heic()]);
    await waitFor(() => expect(workers[0]?.tasks).toHaveLength(1));
    heicReply(workers[0], {
      status: "done",
      jpegBuffer: fixtureBytes(fitFixture.transparent).buffer,
      jpegType: "image/jpeg",
    });
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(decoder).not.toHaveBeenCalled();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});

describe("STEP 5B bounded UI", () => {
  it("distinguishes a user limit, calculated pixels, measured pixels and unspecified limits", async () => {
    const { container } = render(<ImageFitWorkbench locale="en" />);
    choose(container, [jpeg()]);
    const form = await screen.findByRole("form");
    const f = within(form);
    const row = within(form.closest("li")!);
    const mode = f.getByRole("combobox", { name: "Dimension mode" });
    expect(mode).toHaveValue("exact");
    fireEvent.change(mode, { target: { value: "bounds" } });
    fireEvent.input(f.getByLabelText("Maximum file size"), { target: { value: "100" } });
    fireEvent.click(f.getByRole("button", { name: startLabel }));
    expect(f.getByRole("alert")).toHaveTextContent("Enter a maximum width");
    expect(workers).toHaveLength(0);
    fireEvent.input(f.getByLabelText("Maximum height (px)"), { target: { value: "121" } });
    expect(f.getByText("Calculated dimensions: 60×121 px")).toBeInTheDocument();
    expect(f.queryByRole("checkbox")).not.toBeInTheDocument();
    fireEvent.click(f.getByRole("button", { name: startLabel }));
    await waitFor(() =>
      expect(workers[0]?.tasks[0]).toMatchObject({
        targetWidth: 60,
        targetHeight: 121,
        maxBytes: 100000,
        dimensionLimits: { maxWidth: null, maxHeight: 121 },
        containApproval: { sourceWidth: 200, sourceHeight: 400, padding: false, upscaling: false },
      }),
    );
    response(workers[0], 0, 100_000, "done");
    const link = await row.findByRole("link");
    expect(row.getByText("Width: 60 px / no limit set")).toBeInTheDocument();
    expect(row.getByText("Height: 121 px / limit 121 px")).toBeInTheDocument();
    expect(row.getByText("Calculated dimensions: 60×121 px")).toBeInTheDocument();
    expect(row.getByText(/Output: 60×121 px, 100000 B/)).toBeInTheDocument();
    fireEvent.change(f.getByLabelText("Capacity unit"), { target: { value: "MB" } });
    expect(row.getByRole("link")).toHaveAttribute("href", link.getAttribute("href"));
    fireEvent.input(f.getByLabelText("Maximum width (px)"), { target: { value: "100" } });
    expect(row.queryByRole("link")).not.toBeInTheDocument();
    expect(URL_MAP.has(link.getAttribute("href")!)).toBe(false);
    expect(f.getByText("Calculated dimensions: 60×121 px")).toBeInTheDocument();
  });

  it("invalidates a result when switching modes even if dimensions are unchanged", async () => {
    const { container } = render(<ImageFitWorkbench locale="en" />);
    choose(container, [jpeg()]);
    const form = await screen.findByRole("form");
    fill(form, "100", "200", "100");
    const f = within(form);
    fireEvent.click(f.getByRole("button", { name: startLabel }));
    await waitFor(() => expect(workers[0]?.tasks).toHaveLength(1));
    response(workers[0], 0, 99_999, "done");
    const row = within(form.closest("li")!);
    const link = await row.findByRole("link");
    fireEvent.change(f.getByLabelText("Dimension mode"), { target: { value: "bounds" } });
    expect(row.queryByRole("link")).not.toBeInTheDocument();
    expect(URL_MAP.has(link.getAttribute("href")!)).toBe(false);
    fireEvent.click(f.getByRole("button", { name: startLabel }));
    await waitFor(() => expect(workers[0].tasks).toHaveLength(2));
    response(workers[0], 0, 99_999, "done");
    expect(row.queryByRole("link")).not.toBeInTheDocument();
    response(workers[0], 1, 100_001, "unreachable");
    expect(
      await row.findByRole("link", { name: "Download over-limit candidate" }),
    ).toBeInTheDocument();
  });

  it("retains whole-byte cap conversions with an invalid Japanese bound", async () => {
    const { container } = render(<ImageFitWorkbench locale="ja" />);
    choose(container, [jpeg()]);
    const f = within(await screen.findByRole("form"));
    fireEvent.change(f.getByLabelText("寸法の指定方法"), { target: { value: "bounds" } });
    fireEvent.input(f.getByLabelText("幅の上限（px）"), { target: { value: "0" } });
    fireEvent.input(f.getByLabelText("最大ファイル容量"), { target: { value: "0.001" } });
    fireEvent.change(f.getByLabelText("容量の単位"), { target: { value: "MB" } });
    expect(f.getByLabelText("最大ファイル容量")).toHaveValue("0.000001");
    fireEvent.click(f.getByRole("button", { name: "寸法と容量を指定してJPGに調整" }));
    expect(f.getByRole("alert")).toHaveTextContent("幅は1〜8,000 px");
    expect(workers).toHaveLength(0);
  });
});

const compositeFormats = ["jpeg", "png", "webp"] as const;
const compositeInputs = ["jpeg", "heic", "png", "webp"] as const;
const compositeMatrix = compositeInputs.flatMap((input) =>
  compositeFormats.map((output) => [input, output] as const),
);

describe("STEP 5C composite format and file bounds", () => {
  it.each(compositeMatrix)(
    "routes %s input to verified %s result and matching save name",
    async (input, output) => {
      const { container } = render(<ImageFitWorkbench locale="en" />);
      const formats = {
        jpeg: jpeg("sample.jpeg"),
        heic: heic("sample.heic"),
        png: new File([fixtureBytes(fitFixture.transparent)], "sample.png", { type: "image/png" }),
        webp: new File([fixtureBytes(fitWebp.transparent)], "sample.webp", { type: "image/webp" }),
      };
      choose(container, [formats[input]]);
      if (input === "heic") {
        await waitFor(() => expect(workers[0]?.tasks).toHaveLength(1));
        heicReply(workers[0], {
          status: "done",
          jpegBuffer: fixtureBytes(fitFixture.oriented).buffer,
          jpegType: "image/jpeg",
          width: 400,
          height: 200,
        });
      }
      const form = await screen.findByRole("form");
      const fields = within(form);
      const row = within(form.closest("li")!);
      const workerIndex = input === "heic" ? 1 : 0;
      const [width, height] = output === "png" ? [5, 3] : [8, 4];
      fill(form, String(width), String(height), "100");
      fireEvent.change(fields.getByLabelText("Output format"), { target: { value: output } });
      const consent = fields.queryByRole("checkbox", { name: "Allow these adjustments" });
      if (consent) fireEvent.click(consent);
      const label = { jpeg: "JPG", png: "PNG", webp: "WebP" }[output];
      fireEvent.click(fields.getByRole("button", { name: `Resize and compress to ${label}` }));
      await waitFor(() => expect(workers[workerIndex]?.tasks).toHaveLength(1));
      const worker = workers[workerIndex];
      const task = worker.tasks[0];
      expect(task.outputFormat).toBe(output === "jpeg" ? undefined : output);
      expect(task.sourceFormat).toBe(input === "heic" ? "jpeg" : input);
      const mime = `image/${output}`;
      const upscaled = task.containApproval?.upscaling ?? false;
      const packet =
        output === "jpeg"
          ? { ...syntheticCandidate(999, width, height), upscaled }
          : (() => {
              const outputBytes = fixtureBytes(
                output === "png" ? fitFixture.transparent : fitWebp.transparent,
              );
              return {
                outputBuffer: outputBytes.buffer,
                bytes: outputBytes.byteLength,
                width,
                height,
                quality: 0.9,
                mimeType: mime,
                upscaled,
              };
            })();
      worker.emit({
        id: task.id,
        type: "result",
        status: "done",
        candidate: packet,
        encodeCount: 2,
        elapsedMs: 5,
      });
      const link = await row.findByRole("link");
      expect(link).toHaveAttribute("download", `sample.${output === "jpeg" ? "jpg" : output}`);
      expect(URL_MAP.get(link.getAttribute("href")!)?.type).toBe(mime);
      expect(row.getByText(`Format: ${label} (${mime})`)).toBeInTheDocument();
      if (input === "heic") expect(row.getAllByText(/original dimensions unknown/)).toHaveLength(2);
    },
  );
  it("revokes a PNG candidate when format changes, and does not resurrect it", async () => {
    const { container } = render(<ImageFitWorkbench locale="en" />);
    choose(container, [
      new File([fixtureBytes(fitFixture.transparent)], "alpha.png", { type: "image/png" }),
    ]);
    const form = await screen.findByRole("form");
    const row = within(form.closest("li")!);
    const fields = within(form);
    fill(form, "5", "3", "10");
    fireEvent.change(fields.getByLabelText("Output format"), { target: { value: "png" } });
    fireEvent.input(fields.getByLabelText("Minimum file size (optional)"), {
      target: { value: "1" },
    });
    fireEvent.click(fields.getByRole("button", { name: "Resize and compress to PNG" }));
    await waitFor(() => expect(workers[0]?.tasks).toHaveLength(1));
    const bytes = fixtureBytes(fitFixture.transparent);
    const task = workers[0].tasks[0];
    workers[0].emit({
      id: task.id,
      type: "result",
      status: "unreachable",
      bestCandidate: {
        outputBuffer: bytes.buffer,
        bytes: bytes.byteLength,
        width: 5,
        height: 3,
        quality: 1,
        mimeType: "image/png",
        upscaled: false,
      },
      encodeCount: 1,
      elapsedMs: 5,
    });
    const link = await row.findByRole("link");
    expect(link).toHaveAttribute("download", "alpha-under-minimum.png");
    const url = link.getAttribute("href")!;
    fireEvent.change(fields.getByLabelText("Output format"), { target: { value: "webp" } });
    expect(row.queryByRole("link")).not.toBeInTheDocument();
    expect(URL_MAP.has(url)).toBe(false);
    fireEvent.change(fields.getByLabelText("Output format"), { target: { value: "png" } });
    expect(row.queryByRole("link")).not.toBeInTheDocument();
  });
});
