// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDefaultDesign, normalizeDesign } from "@/lib/track/design";
import { designToSvg } from "@/lib/export/exportSvg";

const pdfMock = vi.hoisted(() => ({
  instances: [] as Array<{
    addFileToVFSCalls: unknown[][];
    addFontCalls: unknown[][];
    addImageCalls: unknown[][];
    pages: number;
    rectCalls: unknown[][];
    savedFilenames: string[];
    setFontCalls: unknown[][];
    textCalls: unknown[][];
  }>,
}));

vi.mock("@/lib/export/exportSvg", () => ({
  designToSvg: vi.fn(
    () =>
      '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"></svg>'
  ),
}));

vi.mock("@/lib/vendor/jspdf", () => {
  class MockPdf {
    addFileToVFSCalls: unknown[][] = [];
    addFontCalls: unknown[][] = [];
    addImageCalls: unknown[][] = [];
    pages = 1;
    rectCalls: unknown[][] = [];
    savedFilenames: string[] = [];
    setFontCalls: unknown[][] = [];
    textCalls: unknown[][] = [];
    internal = {
      pageSize: {
        getHeight: () => 297,
        getWidth: () => 210,
      },
    };

    addFileToVFS(...args: unknown[]) {
      this.addFileToVFSCalls.push(args);
    }
    addFont(...args: unknown[]) {
      this.addFontCalls.push(args);
    }
    addImage(...args: unknown[]) {
      this.addImageCalls.push(args);
    }
    addPage() {
      this.pages += 1;
    }
    getNumberOfPages() {
      return this.pages;
    }
    line() {}
    rect(...args: unknown[]) {
      this.rectCalls.push(args);
    }
    roundedRect() {}
    save(filename: string) {
      this.savedFilenames.push(filename);
    }
    setDrawColor() {}
    setFillColor() {}
    setFont(...args: unknown[]) {
      this.setFontCalls.push(args);
    }
    setFontSize() {}
    setLineWidth() {}
    setPage() {}
    setTextColor() {}
    splitTextToSize(text: string | string[]) {
      return Array.isArray(text) ? text : [text];
    }
    text(...args: unknown[]) {
      this.textCalls.push(args);
    }
  }

  function MockJsPdf() {
    const pdf = new MockPdf();
    pdfMock.instances.push(pdf);
    return pdf;
  }

  return {
    jsPDF: vi.fn(MockJsPdf),
  };
});

import { exportPdf } from "@/lib/export/exportPdf";
import {
  createTestTranslate,
  shapesTranslate,
} from "../../helpers/shapes-translate";
import enExportPdf from "@lang/en-US/exportPdf.json";
import enSetupEstimate from "@lang/en-US/setupEstimate.json";
import zhExportPdf from "@lang/zh-CN/exportPdf.json";

const translate = {
  t: createTestTranslate(enExportPdf),
  tSetup: createTestTranslate(enSetupEstimate),
  tShapes: shapesTranslate,
};

const chineseTranslate = {
  ...translate,
  t: createTestTranslate(zhExportPdf),
};

const inventory = {
  gate: 0,
  ladder: 0,
  divegate: 0,
  startfinish: 0,
  flag: 0,
  cone: 0,
  barrier: 0,
};

function createDensePracticalDesign() {
  const routePoints = Array.from({ length: 80 }, (_, index) => ({
    x: 4 + index * 0.75,
    y: 20 + Math.sin(index / 6) * 7,
    z: index % 4 === 0 ? 1 : 0,
  }));

  return normalizeDesign({
    id: "pdf-dense-layout",
    version: 1,
    title: "Dense PDF layout",
    description: "",
    tags: [],
    authorName: "",
    inventory,
    field: { width: 80, height: 60, origin: "tl", gridStep: 0.1, ppm: 15 },
    shapes: [
      {
        id: "long-route",
        kind: "polyline",
        x: 0,
        y: 0,
        rotation: 0,
        points: routePoints,
      },
      ...routePoints.slice(1).map((point, index) => ({
        id: `gate-${String(index + 1).padStart(3, "0")}`,
        kind: "gate" as const,
        x: point.x,
        y: point.y,
        rotation: index % 3 === 0 ? 15 : 0,
        width: 2,
        height: 2,
      })),
    ],
    createdAt: "2026-04-13T10:00:00.000Z",
    updatedAt: "2026-04-13T10:00:00.000Z",
  });
}

class MockImage {
  onerror: (() => void) | null = null;
  onload: (() => void) | null = null;

  set src(_value: string) {
    queueMicrotask(() => this.onload?.());
  }
}

describe("exportPdf", () => {
  beforeEach(() => {
    pdfMock.instances.length = 0;
    vi.stubGlobal("Image", MockImage);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:trackdraw");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage: vi.fn(),
      imageSmoothingEnabled: false,
      imageSmoothingQuality: "low",
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      "data:image/png;base64,trackdraw"
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("smoke-tests Race Pack export with a published share QR block", async () => {
    const design = createDefaultDesign();
    design.title = "Race Pack Smoke";

    await exportPdf(null as never, design, "race-pack.pdf", "dark", translate, {
      preset: "race-day",
      shareUrl: "https://trackdraw.app/share/share-token",
    });

    const pdf = pdfMock.instances[0];
    expect(pdf).toBeTruthy();
    expect(pdf.savedFilenames).toEqual(["race-pack.pdf"]);
    expect(pdf.pages).toBe(3);
    expect(
      pdf.textCalls.some((call) => call.includes("Scan to open the track"))
    ).toBe(true);
    expect(pdf.rectCalls.length).toBeGreaterThan(20);
  });

  it("prints edited hexagon flat-to-flat dimensions and floor clearance in the Race Pack", async () => {
    const design = createDefaultDesign();
    const shape = {
      kind: "gate" as const,
      id: "hex",
      x: 2,
      y: 3,
      rotation: 20,
      frameProfile: "hexagon" as const,
      width: 0.8,
      height: 0.8,
      thick: 0.03,
      elevation: 0.5,
    };
    design.shapeOrder = [shape.id];
    design.shapeById = { [shape.id]: shape };
    await exportPdf(null as never, design, "whoop.pdf", "light", translate, {
      preset: "race-day",
    });
    const texts = JSON.stringify(pdfMock.instances[0].textCalls);
    expect(texts).toContain("Clear flat-to-flat 0.8 m");
    expect(texts).toContain("floor to opening 0.5 m");
    expect(texts).toContain("frame 0.03 m");
  });

  it("smoke-tests standard PDF export with the requested filename", async () => {
    const design = createDefaultDesign();
    design.title = "Standard PDF Smoke";

    await exportPdf(null as never, design, "track-map.pdf", "light", translate);

    const pdf = pdfMock.instances[0];
    expect(pdf).toBeTruthy();
    expect(pdf.savedFilenames).toEqual(["track-map.pdf"]);
    expect(pdf.pages).toBe(1);
    expect(pdf.addImageCalls.length).toBe(1);
    expect(
      pdf.textCalls.some((call) => call.includes("Standard PDF Smoke"))
    ).toBe(true);
    expect(pdf.textCalls.some((call) => call.includes("60 x 40 m"))).toBe(true);
  });

  it("registers and uses Noto Sans SC for Simplified Chinese PDFs", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-22T12:00:00.000Z"));
    const design = createDefaultDesign();
    design.title = "上海竞速赛道";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(new Uint8Array([0, 1, 0, 0])))
    );

    await exportPdf(
      null as never,
      design,
      "chinese-track-map.pdf",
      "light",
      chineseTranslate,
      { locale: "zh-CN" }
    );

    const pdf = pdfMock.instances[0];
    expect(pdf.addFileToVFSCalls).toHaveLength(1);
    expect(pdf.addFontCalls).toContainEqual([
      "NotoSansSC-VF.ttf",
      "NotoSansSC",
      "normal",
      400,
      "Identity-H",
    ]);
    expect(pdf.setFontCalls).toContainEqual(["NotoSansSC", "normal"]);
    expect(pdf.textCalls.some((call) => call.includes("上海竞速赛道"))).toBe(
      true
    );
    expect(pdf.textCalls.some((call) => call.includes("2026年7月22日"))).toBe(
      true
    );
  });

  it.each([undefined, "en", "nl", "de", "zh-CN", "es"] as const)(
    "formats PDF dates for locale %s",
    async (locale) => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-07-22T12:00:00.000Z"));
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response(new Uint8Array([0, 1, 0, 0])))
      );
      await exportPdf(
        null as never,
        createDefaultDesign(),
        "track.pdf",
        "light",
        translate,
        { locale }
      );
      const dateLocale =
        locale === "nl"
          ? "nl-NL"
          : locale === "de"
            ? "de-DE"
            : locale === "zh-CN"
              ? "zh-CN"
              : locale === "es"
                ? "es-ES"
                : "en-GB";
      const date = new Date().toLocaleDateString(dateLocale, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      expect(
        pdfMock.instances[0].textCalls.some((call) => call.includes(date))
      ).toBe(true);
    }
  );

  it("passes dense practical layouts through Race Pack PDF rendering", async () => {
    const design = createDensePracticalDesign();

    await exportPdf(
      null as never,
      design,
      "dense-race-pack.pdf",
      "dark",
      translate,
      {
        includeObstacleNumbers: true,
        preset: "race-day",
        shareUrl: "https://trackdraw.app/share/share-token",
      }
    );

    const pdf = pdfMock.instances[0];
    expect(pdf.savedFilenames).toEqual(["dense-race-pack.pdf"]);
    expect(pdf.pages).toBeGreaterThan(3);
    expect(designToSvg).toHaveBeenCalledWith(
      expect.objectContaining({ id: "pdf-dense-layout" }),
      "dark",
      expect.objectContaining({
        includeObstacleNumbers: true,
        preset: "race-day",
      })
    );
  });
});
