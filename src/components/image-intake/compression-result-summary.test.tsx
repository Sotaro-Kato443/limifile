// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { getDictionary } from "../../i18n/get-dictionary";
import { CompressionResultSummary } from "./compression-result-summary";

afterEach(cleanup);

describe.each(["en", "ja"] as const)("compression result in %s", (locale) => {
  const messages = getDictionary(locale).ui.compressionResult;
  const newOutput = (size: number, reportedSize = size) => ({
    blob: new Blob([new Uint8Array(size)], { type: "image/png" }),
    outputBytes: reportedSize,
    outputWidth: 1200,
    outputHeight: 800,
  });

  it.each([
    [500_000, 499_999, "within"],
    [500_000, 500_000, "exact"],
    [500_000, 500_001, "over"],
    [1_000_000, 999_999, "within"],
    [1_000_000, 1_000_000, "exact"],
    [1_000_000, 1_000_001, "over"],
  ] as const)(
    "limit %i, actual bytes %i shows %s without rounding",
    (targetBytes, size, verdict) => {
      const saved = (
        <a href="blob:verified" download="sample.png">
          Save
        </a>
      );
      render(
        <CompressionResultSummary
          fileName="sample.png"
          imageNumber={1}
          output={newOutput(size)}
          targetBytes={targetBytes}
          outcome={verdict === "over" ? "candidate" : "done"}
          formatLabel="PNG"
          messages={messages}
        >
          {saved}
        </CompressionResultSummary>,
      );
      const panel = screen.getByRole("region", {
        name: messages.heading(messages[verdict], "sample.png", 1),
      });
      const number = new Intl.NumberFormat("en-US");
      expect(panel).toHaveTextContent(messages.bytes(number.format(size), false));
      expect(panel).toHaveTextContent(messages.bytes(number.format(targetBytes), false));
      expect(panel).toHaveTextContent("PNG · 1,200 × 800 px");
      expect(panel).toHaveTextContent(messages.sizeOnly);
      expect(within(panel).getByRole("link", { name: "Save" })).toHaveAttribute(
        "download",
        "sample.png",
      );
      if (verdict === "over") {
        expect(panel).toHaveTextContent(messages.overBy);
        expect(panel).toHaveTextContent(messages.bytes("1", true));
        expect(within(panel).getByRole("group")).toHaveAccessibleDescription(
          messages.candidateWarning,
        );
      } else {
        expect(panel).not.toHaveTextContent(messages.candidateWarning);
      }
    },
  );

  it("names headings and regions for different and duplicate image names", () => {
    const names = ["<img>.png", "same.png", "same.png"];
    render(
      <>
        {names.map((fileName, index) => (
          <CompressionResultSummary
            key={index}
            fileName={fileName}
            imageNumber={index + 1}
            output={newOutput(100)}
            targetBytes={500_000}
            outcome="done"
            formatLabel="PNG"
            messages={messages}
          >
            <button>Save</button>
          </CompressionResultSummary>
        ))}
      </>,
    );

    const headingIds = names.map((fileName, index) => {
      const name =
        locale === "ja"
          ? `容量上限を満たしています。画像${index + 1}、${fileName}`
          : `File size is within the limit. Image ${index + 1}, ${fileName}`;
      const region = screen.getByRole("region", { name });
      const heading = within(region).getByRole("heading", { name, level: 3 });
      expect(heading).toHaveTextContent(messages.within);
      expect(heading).not.toHaveTextContent(fileName);
      expect(region).toHaveAttribute("aria-labelledby", heading.id);
      expect(region.querySelector("img")).toBeNull();
      return heading.id;
    });
    expect(new Set(headingIds).size).toBe(names.length);
    expect(headingIds.every(Boolean)).toBe(true);
  });

  it("rejects generated MIME mismatch but does not reinterpret original file MIME metadata", () => {
    const output = { ...newOutput(100), blob: new Blob([new Uint8Array(100)]) };
    const { rerender } = render(
      <CompressionResultSummary
        fileName="sample.png"
        imageNumber={1}
        output={output}
        targetBytes={500_000}
        outcome="done"
        formatLabel="JPG"
        messages={messages}
      >
        <button>Save</button>
      </CompressionResultSummary>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(messages.invalidOutput);
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
    rerender(
      <CompressionResultSummary
        fileName="sample.png"
        imageNumber={1}
        output={output}
        targetBytes={500_000}
        outcome="done"
        formatLabel="JPG"
        messages={messages}
        sourceMimeCanDiffer
      >
        <button>Save</button>
      </CompressionResultSummary>,
    );
    expect(
      screen.getByRole("heading", { name: messages.heading(messages.within, "sample.png", 1) }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it.each([
    { size: 500_001, reported: 499_999, outcome: "done", target: 500_000 },
    { size: 500_001, reported: 500_001, outcome: "done", target: 500_000 },
    { size: 500_000, reported: 500_000, outcome: "candidate", target: 500_000 },
    { size: 499_999, reported: 499_999, outcome: "done", target: 600_000 },
    { size: 0, reported: 0, outcome: "done", target: 500_000 },
  ] as const)("does not expose invalid output: %j", ({ size, reported, outcome, target }) => {
    render(
      <CompressionResultSummary
        fileName="sample.png"
        imageNumber={1}
        output={newOutput(size, reported)}
        targetBytes={target}
        expectedTargetBytes={500_000}
        outcome={outcome}
        formatLabel="PNG"
        messages={messages}
      >
        <button>Save</button>
      </CompressionResultSummary>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(messages.invalidOutput);
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});
