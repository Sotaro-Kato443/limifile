import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ImageFitWorkbench } from "./ImageFitWorkbench";
import { syntheticCandidate } from "../../test/fixtures/fit-candidate";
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
