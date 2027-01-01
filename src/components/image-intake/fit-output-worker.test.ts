// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { fitFixture, fixtureBytes } from "../../../test/fixtures/fit-images";
import { fitWebp } from "../../../test/fixtures/fit-webp";
import { syntheticCandidate } from "../../../test/fixtures/fit-candidate";
import { FIT_OUTPUT, type FitOutputFormat } from "./fit-output";
import type { TargetFitWorkerRequestMessage } from "./target-fit.worker";
import "./target-fit.worker";

const source = {
  jpeg: fixtureBytes(fitFixture.oriented),
  png: fixtureBytes(fitFixture.transparent),
  webp: fixtureBytes(fitWebp.transparent),
};
const outputs = {
  jpeg: new Uint8Array(syntheticCandidate(100, 8, 4).jpegBuffer),
  png: source.png,
  webp: source.webp,
};
const sizes = { jpeg: [8, 4], png: [5, 3], webp: [8, 4] } as const;
const formats = ["jpeg", "png", "webp"] as const;
const matrix = formats.flatMap((input) => formats.map((output) => [input, output] as const));

async function run(
  input: FitOutputFormat,
  output: FitOutputFormat,
  options: {
    badType?: boolean;
    badBytes?: boolean;
    wrongDecode?: boolean;
    fakeCount?: boolean;
    pad?: boolean;
    minBytes?: number;
    maxBytes?: number;
    strict?: boolean;
    consent?: boolean;
  } = {},
) {
  const [width, height] = sizes[output];
  const srcWidth = options.pad ? 3 : width;
  const srcHeight = height;
  const paint = vi.fn();
  const draw = vi.fn();
  const converted = vi.fn();
  const pixels = new Uint8Array(width * height);
  const sourceBitmap = { width: srcWidth, height: srcHeight, close: vi.fn() };
  const outBitmap = { width: options.wrongDecode ? width + 1 : width, height, close: vi.fn() };
  const post = vi.spyOn(self, "postMessage").mockImplementation(() => undefined);
  const decoder = vi.fn().mockResolvedValueOnce(sourceBitmap).mockResolvedValueOnce(outBitmap);
  vi.stubGlobal("createImageBitmap", decoder);
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      constructor(
        public width: number,
        public height: number,
      ) {}
      getContext() {
        return {
          fillRect(x: number, y: number, w: number, h: number) {
            paint(x, y, w, h);
            for (let row = y; row < y + h; row++)
              for (let column = x; column < x + w; column++) pixels[row * width + column] = 255;
          },
          drawImage: draw,
        };
      }
      async convertToBlob(optionsSent: ImageEncodeOptions) {
        converted(optionsSent);
        const bytes = options.badBytes ? Uint8Array.from([1, 2, 3]) : outputs[output];
        const type = options.badType ? "image/gif" : FIT_OUTPUT[output].mime;
        if (options.fakeCount) {
          return {
            type,
            size: bytes.byteLength + 1,
            arrayBuffer: () => Promise.resolve(bytes.buffer),
          } as Blob;
        }
        return new Blob([bytes], { type });
      }
    },
  );
  const req: TargetFitWorkerRequestMessage = {
    id: "fixture",
    buffer: source[input].buffer,
    sourceFormat: input,
    targetWidth: width,
    targetHeight: height,
    fitMode: "contain",
    background: { r: 255, g: 255, b: 255 },
    maxBytes: options.maxBytes ?? 10000,
    minBytes: options.minBytes,
    ...(options.strict ? { upperComparator: "lt" as const } : {}),
    ...(output === "jpeg" ? {} : { outputFormat: output }),
    ...(options.consent === false
      ? {}
      : {
          containApproval: {
            sourceWidth: srcWidth,
            sourceHeight: srcHeight,
            padding: Boolean(options.pad),
            upscaling: false,
          },
        }),
  };
  await (self.onmessage as (event: MessageEvent) => Promise<void>)({ data: req } as MessageEvent);
  return {
    result: post.mock.calls[0]?.[0],
    transfer: post.mock.calls[0]?.[1],
    decoder,
    paint,
    draw,
    converted,
    pixels,
    sourceBitmap,
    outBitmap,
  };
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("isolated composite encoder / Worker boundary", () => {
  it.each(matrix)(
    "decodes %s input and verifies a fixed-dimension %s output",
    async (input, output) => {
      const { result, transfer, decoder, converted, paint, draw, sourceBitmap, outBitmap } =
        await run(input, output);
      const [width, height] = sizes[output];
      expect(result).toMatchObject({
        status: "done",
        candidate: {
          width,
          height,
          mimeType: FIT_OUTPUT[output].mime,
          bytes: outputs[output].byteLength,
        },
      });
      expect(transfer).toEqual([result.candidate.jpegBuffer ?? result.candidate.outputBuffer]);
      expect(decoder).toHaveBeenCalledTimes(2);
      expect(decoder.mock.calls[0][0].type).toBe(FIT_OUTPUT[input].mime);
      expect(decoder.mock.calls[1][0].type).toBe(FIT_OUTPUT[output].mime);
      expect(draw).toHaveBeenCalledExactlyOnceWith(sourceBitmap, 0, 0, width, height);
      if (output === "jpeg") expect(paint).toHaveBeenCalledExactlyOnceWith(0, 0, width, height);
      else expect(paint).not.toHaveBeenCalled();
      if (output === "png")
        expect(converted).toHaveBeenCalledExactlyOnceWith({ type: "image/png" });
      else expect(converted).toHaveBeenCalledTimes(2);
      expect(sourceBitmap.close).toHaveBeenCalled();
      expect(outBitmap.close).toHaveBeenCalled();
    },
  );
  it.each(["png", "webp"] as const)(
    "%s preserves transparent source area while painting only approved margins",
    async (format) => {
      const { result, pixels, paint, draw, sourceBitmap } = await run("png", format, { pad: true });
      const [width, height] = sizes[format];
      const left = Math.round((width - 3) / 2);
      expect(result.status).toBe("done");
      expect(paint).toHaveBeenCalledTimes(2);
      expect(draw).toHaveBeenCalledExactlyOnceWith(sourceBitmap, left, 0, 3, height);
      for (let y = 0; y < height; y++) {
        expect([...pixels.slice(y * width, (y + 1) * width)]).toEqual(
          Array.from({ length: width }, (_, x) => (x >= left && x < left + 3 ? 0 : 255)),
        );
      }
    },
  );
  it.each([
    [{ badType: true }, "unsupported-encoder"],
    [{ badBytes: true }, "error"],
    [{ wrongDecode: true }, "unsupported-encoder"],
    [{ fakeCount: true }, "error"],
    [{ minBytes: 100, maxBytes: 100, strict: true }, "invalid-request"],
    [{ consent: false }, "invalid-request"],
  ] as const)("blocks a contradictory or unsafe PNG output %#", async (options, status) => {
    const { result, transfer } = await run("png", "png", options);
    expect(result.status).toBe(status);
    expect(transfer).toBeUndefined();
  });
  it.each(["png", "webp"] as const)(
    "%s exact threshold stays over for strict mode, with a verified candidate",
    async (format) => {
      const maxBytes = outputs[format].byteLength;
      const { result } = await run("png", format, { maxBytes, strict: true });
      expect(result).toMatchObject({
        status: "unreachable",
        bestCandidate: { bytes: maxBytes, mimeType: FIT_OUTPUT[format].mime },
      });
    },
  );
});
