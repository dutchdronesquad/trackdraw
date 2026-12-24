// @vitest-environment happy-dom

import React from "react";
import * as THREE from "three";
import type { TrackPreview3DHandle } from "@/components/canvas/editor/TrackPreview3D";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IntlProvider } from "use-intl";
import * as zhCN from "@lang/zh-CN";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import ExportDialog from "@/components/dialogs/ExportDialog";
import type { TrackCanvasHandle } from "@/components/canvas/editor/TrackCanvas";
import { usePresentationStore } from "@/store/presentation";
import { useEditor } from "@/store/editor";

const { originalAnimateDescriptor } = vi.hoisted(() => {
  const originalAnimateDescriptor = Object.getOwnPropertyDescriptor(
    Element.prototype,
    "animate"
  );
  // happy-dom's partial Web Animations implementation can leave AnimatePresence
  // waiting for exit completion. Exercise real Motion's JS/RAF fallback instead.
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value: undefined,
  });
  return { originalAnimateDescriptor };
});

afterAll(() => {
  if (originalAnimateDescriptor) {
    Object.defineProperty(
      Element.prototype,
      "animate",
      originalAnimateDescriptor
    );
  } else {
    Reflect.deleteProperty(Element.prototype, "animate");
  }
});

const mocks = vi.hoisted(() => ({
  downloadJsonFile: vi.fn(),
  exportFlythrough: vi.fn(),
  exportPdf: vi.fn(),
  exportPng: vi.fn(),
  renderTrack3dPng: vi.fn(),
  exportSvg: vi.fn(),
  toastError: vi.fn(),
  toastLoading: vi.fn(),
  toastSuccess: vi.fn(),
  trackProductEvent: vi.fn(),
}));

const viewport = vi.hoisted(() => ({
  isMobile: true,
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => viewport.isMobile,
  useIsTouchDevice: () => viewport.isMobile,
}));

vi.mock("@/hooks/useTheme", () => ({
  useTheme: () => "dark",
}));

vi.mock("@/components/MobileDrawer", () => ({
  MobileDrawer: ({
    children,
    open,
    pinnedContent,
    title,
  }: {
    children: React.ReactNode;
    open: boolean;
    pinnedContent?: React.ReactNode;
    title: string;
  }) =>
    open ? (
      <section aria-label={title}>
        {pinnedContent}
        {children}
      </section>
    ) : null,
}));

vi.mock("@/components/DesktopModal", () => ({
  DesktopModal: ({
    children,
    open,
    title,
  }: {
    children: React.ReactNode;
    open: boolean;
    title: string;
  }) => (open ? <section aria-label={title}>{children}</section> : null),
}));

vi.mock("@/lib/export/download-json", () => ({
  downloadJsonFile: mocks.downloadJsonFile,
}));

vi.mock("@/lib/export/exportPdf", () => ({
  exportPdf: mocks.exportPdf,
}));

vi.mock("@/lib/export/exportPng", () => ({
  exportPng: mocks.exportPng,
}));

vi.mock("@/lib/export/export3dPng", () => ({
  renderTrack3dPng: mocks.renderTrack3dPng,
}));

vi.mock("@/lib/export/exportSvg", () => ({
  exportSvg: mocks.exportSvg,
}));

vi.mock("@/lib/export/exportFlythrough", () => ({
  exportFlythrough: mocks.exportFlythrough,
}));

vi.mock("@/lib/product-events", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/product-events")>()),
  trackProductEvent: mocks.trackProductEvent,
}));

vi.mock("sonner", () => ({
  toast: {
    error: mocks.toastError,
    loading: mocks.toastLoading,
    success: mocks.toastSuccess,
  },
}));

function addRaceLine() {
  useEditor.getState().addShape({
    kind: "polyline",
    x: 0,
    y: 0,
    rotation: 0,
    points: [
      { x: 0, y: 0, z: 0 },
      { x: 8, y: 0, z: 0 },
    ],
  });
}

function addGate() {
  useEditor.getState().addShape({
    kind: "gate",
    x: 10,
    y: 8,
    rotation: 0,
    width: 2,
    height: 2,
  });
}

describe("ExportDialog mobile workflow", () => {
  beforeEach(() => {
    useEditor.getState().newProject();
    useEditor.getState().clearHistory();
    viewport.isMobile = true;
    usePresentationStore.getState().setMode("design");
    usePresentationStore.getState().setOutdoorGrid(false);
    usePresentationStore.getState().setHallGrid(false);
    mocks.downloadJsonFile.mockReset();
    mocks.exportFlythrough.mockReset();
    mocks.exportPdf.mockReset();
    mocks.exportPng.mockReset();
    mocks.exportSvg.mockReset();
    mocks.toastError.mockReset();
    mocks.toastLoading.mockReset();
    mocks.toastSuccess.mockReset();
    mocks.trackProductEvent.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("opens 3D and waits for the scene screenshot in one export action", async () => {
    const user = userEvent.setup();
    const preview3DRef: React.RefObject<TrackPreview3DHandle | null> = {
      current: null,
    };
    const handle: TrackPreview3DHandle = {
      screenshot: vi.fn(() => "data:image/png;base64,scene"),
      getCameraView: vi.fn(() => null),
      fitCourse: vi.fn(),
      startFlyThrough: vi.fn(),
      stopFlyThrough: vi.fn(),
    };
    const onRequest3DView = vi.fn(() => {
      window.setTimeout(() => {
        preview3DRef.current = handle;
      }, 100);
    });
    const download = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    render(
      <ExportDialog
        activeTab="2d"
        canvasRef={React.createRef()}
        preview3DRef={preview3DRef}
        onOpenChange={vi.fn()}
        onRequest3DView={onRequest3DView}
        open
      />
    );
    await user.click(screen.getByRole("button", { name: /3D Render/ }));
    await user.click(screen.getByRole("radio", { name: "Current 3D view" }));
    await user.click(
      screen.getByRole("switch", { name: "Transparent background" })
    );
    expect(
      screen.queryByText("Open the 3D view before exporting this render.")
    ).toBeNull();
    await user.click(screen.getByRole("button", { name: "Export 3D Render" }));
    expect(onRequest3DView).toHaveBeenCalledOnce();
    await waitFor(() => expect(download).toHaveBeenCalled());
    expect(handle.screenshot).toHaveBeenCalledOnce();
    expect(mocks.renderTrack3dPng).not.toHaveBeenCalled();
  });

  it("exports the default transparent overview from 2D without requesting an editor camera", async () => {
    const user = userEvent.setup();
    const onRequest3DView = vi.fn();
    mocks.renderTrack3dPng.mockResolvedValue("data:image/png;base64,test");
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(
      <ExportDialog
        activeTab="2d"
        canvasRef={React.createRef()}
        onOpenChange={vi.fn()}
        onRequest3DView={onRequest3DView}
        open
      />
    );
    await user.click(screen.getByRole("button", { name: /3D Render/ }));
    expect(
      screen
        .getByRole("switch", {
          name: "Transparent background",
        })
        .getAttribute("aria-checked")
    ).toBe("true");
    await user.click(screen.getByRole("button", { name: "Export 3D Render" }));
    await waitFor(() =>
      expect(mocks.renderTrack3dPng).toHaveBeenCalledWith(
        useEditor.getState().track.design,
        "dark",
        undefined,
        true,
        { quality: null, showGrid: false, hall: false }
      )
    );
    expect(onRequest3DView).not.toHaveBeenCalled();
  });

  it("opens 3D and waits for the current camera in one export action", async () => {
    const user = userEvent.setup();
    const camera = new THREE.PerspectiveCamera();
    const preview3DRef: React.RefObject<TrackPreview3DHandle | null> = {
      current: null,
    };
    const handle: TrackPreview3DHandle = {
      screenshot: vi.fn(),
      getCameraView: vi.fn(() => camera),
      fitCourse: vi.fn(),
      startFlyThrough: vi.fn(),
      stopFlyThrough: vi.fn(),
    };
    const onRequest3DView = vi.fn(() => {
      window.setTimeout(() => {
        preview3DRef.current = handle;
      }, 100);
    });
    mocks.renderTrack3dPng.mockResolvedValue("data:image/png;base64,view");
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(
      <ExportDialog
        activeTab="2d"
        canvasRef={React.createRef()}
        preview3DRef={preview3DRef}
        onOpenChange={vi.fn()}
        onRequest3DView={onRequest3DView}
        open
      />
    );
    await user.click(screen.getByRole("button", { name: /3D Render/ }));
    await user.click(screen.getByRole("radio", { name: "Current 3D view" }));
    await user.click(screen.getByRole("button", { name: "Export 3D Render" }));
    expect(onRequest3DView).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(mocks.renderTrack3dPng).toHaveBeenCalledWith(
        useEditor.getState().track.design,
        "dark",
        camera,
        true,
        { quality: null, showGrid: false, hall: false }
      )
    );
  });

  it.each(["outdoor", "hall", "alkmaar"] as const)(
    "exports the active %s quality in an opaque overview from 2D without switching views",
    async (mode) => {
      if (mode === "alkmaar") useEditor.getState().setLocation(mode);
      else usePresentationStore.getState().setMode(mode);
      if (mode === "alkmaar")
        usePresentationStore.getState().setSafetyNets(false);
      if (mode !== "outdoor") usePresentationStore.getState().setHallGrid(true);
      else usePresentationStore.getState().setOutdoorGrid(true);
      const user = userEvent.setup();
      const onRequest3DView = vi.fn();
      mocks.renderTrack3dPng.mockResolvedValue("data:image/png;base64,opaque");
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
        () => {}
      );
      render(
        <ExportDialog
          activeTab="2d"
          canvasRef={React.createRef()}
          onOpenChange={vi.fn()}
          onRequest3DView={onRequest3DView}
          open
        />
      );
      await user.click(screen.getByRole("button", { name: /3D Render/ }));
      await user.click(
        screen.getByRole("switch", { name: "Transparent background" })
      );
      expect(
        screen
          .getByRole("radio", { name: "Entire track" })
          .getAttribute("aria-describedby")
      ).toBeTruthy();
      expect(screen.getByText("PNG · 3200 px longest edge")).toBeTruthy();
      await user.click(
        screen.getByRole("button", { name: "Export 3D Render" })
      );
      await waitFor(() =>
        expect(mocks.renderTrack3dPng).toHaveBeenCalledWith(
          useEditor.getState().track.design,
          "dark",
          undefined,
          false,
          {
            quality: "low",
            showGrid: true,
            hall: mode === "outdoor" ? false : mode,
            ...(mode === "alkmaar" ? { safetyNets: false } : {}),
          }
        )
      );
      expect(onRequest3DView).not.toHaveBeenCalled();
    }
  );

  it("offers camera adjustment without starting an export", async () => {
    const user = userEvent.setup();
    const onRequest3DView = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <ExportDialog
        activeTab="2d"
        canvasRef={React.createRef()}
        onOpenChange={onOpenChange}
        onRequest3DView={onRequest3DView}
        open
      />
    );
    await user.click(screen.getByRole("button", { name: /3D Render/ }));
    await user.click(screen.getByRole("radio", { name: "Current 3D view" }));
    await user.click(screen.getByRole("button", { name: "Adjust view in 3D" }));
    expect(onRequest3DView).toHaveBeenCalledWith({ closeExport: true });
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(mocks.renderTrack3dPng).not.toHaveBeenCalled();
  });

  it("shows an actionable error when transparent rendering fails", async () => {
    const user = userEvent.setup();
    mocks.renderTrack3dPng.mockRejectedValue(new Error("WebGL unavailable"));
    render(
      <ExportDialog
        activeTab="2d"
        canvasRef={React.createRef()}
        onOpenChange={vi.fn()}
        open
      />
    );
    await user.click(screen.getByRole("button", { name: /3D Render/ }));
    await user.click(screen.getByRole("button", { name: "Export 3D Render" }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
    expect(JSON.stringify(mocks.toastError.mock.calls)).toContain(
      "Check that WebGL is available and artwork can load"
    );
  });

  it("passes the selected camera to transparent rendering", async () => {
    const user = userEvent.setup();
    const camera = new THREE.PerspectiveCamera();
    const handle: TrackPreview3DHandle = {
      screenshot: vi.fn(),
      getCameraView: vi.fn(() => camera),
      fitCourse: vi.fn(),
      startFlyThrough: vi.fn(),
      stopFlyThrough: vi.fn(),
    };
    mocks.renderTrack3dPng.mockResolvedValue("data:image/png;base64,test");
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(
      <ExportDialog
        activeTab="3d"
        canvasRef={React.createRef()}
        preview3DRef={{ current: handle }}
        onOpenChange={vi.fn()}
        open
      />
    );
    await user.click(screen.getByRole("button", { name: /3D Render/ }));
    await user.click(screen.getByRole("radio", { name: "Current 3D view" }));
    await user.click(screen.getByRole("button", { name: "Export 3D Render" }));
    await waitFor(() =>
      expect(mocks.renderTrack3dPng).toHaveBeenCalledWith(
        useEditor.getState().track.design,
        "dark",
        camera,
        true,
        { quality: null, showGrid: false, hall: false }
      )
    );
    expect(handle.screenshot).not.toHaveBeenCalled();
  });

  it("retains the normal 3D screenshot when transparency is disabled", async () => {
    const user = userEvent.setup();
    const handle: TrackPreview3DHandle = {
      screenshot: vi.fn(() => "data:image/png;base64,test"),
      getCameraView: vi.fn(),
      fitCourse: vi.fn(),
      startFlyThrough: vi.fn(),
      stopFlyThrough: vi.fn(),
    };
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(
      <ExportDialog
        activeTab="3d"
        canvasRef={React.createRef()}
        preview3DRef={{ current: handle }}
        onOpenChange={vi.fn()}
        open
      />
    );
    await user.click(screen.getByRole("button", { name: /3D Render/ }));
    await user.click(screen.getByRole("radio", { name: "Current 3D view" }));
    await user.click(
      screen.getByRole("switch", { name: "Transparent background" })
    );
    await user.click(screen.getByRole("button", { name: "Export 3D Render" }));
    await waitFor(() => expect(handle.screenshot).toHaveBeenCalledOnce());
    expect(mocks.renderTrack3dPng).not.toHaveBeenCalled();
  });

  it("supports keyboard camera selection and explains the selected composition", async () => {
    const user = userEvent.setup();
    render(
      <ExportDialog
        activeTab="3d"
        canvasRef={React.createRef()}
        onOpenChange={vi.fn()}
        open
      />
    );
    await user.click(screen.getByRole("button", { name: /3D Render/ }));
    const overview = screen.getByRole("radio", {
      name: "Entire track",
    }) as HTMLInputElement;
    const current = screen.getByRole("radio", {
      name: "Current 3D view",
    }) as HTMLInputElement;
    expect(overview.checked).toBe(true);
    expect(
      document.getElementById(overview.getAttribute("aria-describedby")!)
        ?.textContent
    ).toBe("Fit the whole course in a clean overview.");
    expect(
      screen.getByText(
        "Keep the floor plate and remove the surrounding background."
      )
    ).toBeTruthy();
    await user.click(overview);
    await user.keyboard("{ArrowRight}");
    expect(current.checked).toBe(true);
    expect(
      document.getElementById(current.getAttribute("aria-describedby")!)
        ?.textContent
    ).toBe("Keep the angle and framing of your 3D view.");
    expect(overview.checked).toBe(false);
    expect(
      screen.getByText(
        "Keep the floor plate and remove the surrounding background."
      )
    ).toBeTruthy();
    await user.click(
      screen.getByRole("switch", { name: "Transparent background" })
    );
    expect(screen.getByRole("radio", { name: "Entire track" })).toBeTruthy();
    expect(current.checked).toBe(true);
    expect(
      screen.getByText("Includes the background from your current 3D view.")
    ).toBeTruthy();
  });

  it("labels mobile export rows by their action", async () => {
    const user = userEvent.setup();

    render(
      <ExportDialog
        activeTab="3d"
        canvasRef={React.createRef()}
        onOpenChange={vi.fn()}
        open
      />
    );

    expect(screen.getByRole("button", { name: "Export Image" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Vector/ }));
    expect(
      await screen.findByRole("button", { name: "Export Vector" })
    ).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /^Race Day$/ }));

    expect(
      await screen.findByRole("button", { name: "Export Race Pack" })
    ).toBeTruthy();
    expect(screen.getByText("Route numbers")).toBeTruthy();
  });

  it("passes the active locale and localized title fallback to PNG and SVG exports", async () => {
    const user = userEvent.setup();

    render(
      <ExportDialog
        activeTab="3d"
        canvasRef={React.createRef()}
        onOpenChange={vi.fn()}
        open
      />,
      {
        wrapper: ({ children }) => (
          <IntlProvider locale="zh-CN" messages={{ ...zhCN }}>
            {children}
          </IntlProvider>
        ),
      }
    );

    await user.click(screen.getByRole("button", { name: /导出.*图片/ }));

    await waitFor(() =>
      expect(mocks.exportPng).toHaveBeenCalledWith(
        expect.any(Object),
        expect.stringMatching(/\.png$/),
        "dark",
        3,
        expect.objectContaining({
          locale: "zh-CN",
          titleFallback: "未命名赛道",
        })
      )
    );

    await user.click(screen.getByRole("button", { name: /^矢量图 SVG$/ }));
    await user.click(screen.getByRole("button", { name: /导出.*矢量图/ }));

    await waitFor(() =>
      expect(mocks.exportSvg).toHaveBeenCalledWith(
        expect.any(Object),
        expect.stringMatching(/\.svg$/),
        "dark",
        expect.objectContaining({
          locale: "zh-CN",
          titleFallback: "未命名赛道",
        })
      )
    );
  });

  it("uses sidebar navigation to select export-specific settings", async () => {
    const user = userEvent.setup();

    render(
      <ExportDialog
        activeTab="3d"
        canvasRef={React.createRef()}
        onOpenChange={vi.fn()}
        open
      />
    );

    expect(screen.getByRole("button", { name: /^Visuals$/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Race Day$/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Project Data$/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Video$/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Experimental$/ })).toBeTruthy();
    expect(
      screen.getAllByText(
        "High-res 2D map for print, slides, chat, or quick review."
      ).length
    ).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: /^Race Day$/ }));

    expect(
      (
        await screen.findAllByText(
          "Race-day setup handoff with map, materials, sequence, and QR."
        )
      ).length
    ).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: /^Project Data$/ }));

    expect(
      (
        await screen.findAllByText(
          "Editable backup for reopening, sharing, or archiving in TrackDraw."
        )
      ).length
    ).toBeGreaterThan(0);
    expect(screen.queryByText("Theme")).toBeNull();
    expect(screen.queryByText("Route numbers")).toBeNull();

    await user.click(screen.getByRole("button", { name: /^Video$/ }));

    expect(
      (
        await screen.findAllByText(
          "One-loop route video for reviewing the flow or sharing the lap."
        )
      ).length
    ).toBeGreaterThan(0);
    expect(screen.getByText("Theme")).toBeTruthy();
    expect(screen.queryByText("Route numbers")).toBeNull();
    expect(
      screen.queryByText(
        "Experimental Velocidrone track file for testing in the simulator; check the layout after import."
      )
    ).toBeNull();

    await user.click(screen.getByRole("button", { name: /^Experimental$/ }));

    expect(
      (
        await screen.findAllByText(
          "Experimental Velocidrone track file for testing in the simulator; check the layout after import."
        )
      ).length
    ).toBeGreaterThan(0);
  });

  it("blocks Cinematic FPV export until a race line exists", async () => {
    const user = userEvent.setup();

    render(
      <ExportDialog
        activeTab="3d"
        canvasRef={React.createRef()}
        onOpenChange={vi.fn()}
        open
      />
    );

    await user.click(screen.getByRole("button", { name: /^Video$/ }));

    expect(
      await screen.findByText(
        "Add a race line before exporting a cinematic FPV video."
      )
    ).toBeTruthy();
    const exportMp4 = (await screen.findByRole("button", {
      name: "Export Cinematic FPV",
    })) as HTMLButtonElement;
    expect(exportMp4.disabled).toBe(true);
  });

  it("blocks Race Pack export until the track has content", async () => {
    const user = userEvent.setup();
    const canvasRef = {
      current: {
        getStage: () => ({ id: "stage-1" }),
      } as unknown as TrackCanvasHandle,
    };

    render(
      <ExportDialog
        activeTab="3d"
        canvasRef={canvasRef}
        onOpenChange={vi.fn()}
        open
      />
    );

    await user.click(screen.getByRole("button", { name: /^Race Day$/ }));

    expect(
      await screen.findByText(
        "Add at least one item to the track before exporting a Race Pack."
      )
    ).toBeTruthy();
    const exportRacePack = (await screen.findByRole("button", {
      name: "Export Race Pack",
    })) as HTMLButtonElement;
    expect(exportRacePack.disabled).toBe(true);
  });

  it("blocks Race Pack export until the 2D canvas is ready", async () => {
    const user = userEvent.setup();
    addGate();

    render(
      <ExportDialog
        activeTab="3d"
        canvasRef={React.createRef()}
        onOpenChange={vi.fn()}
        open
      />
    );

    await user.click(screen.getByRole("button", { name: /^Race Day$/ }));

    expect(
      await screen.findByText(
        "The 2D canvas is still loading; try again in a moment."
      )
    ).toBeTruthy();
    const exportRacePack = (await screen.findByRole("button", {
      name: "Export Race Pack",
    })) as HTMLButtonElement;
    expect(exportRacePack.disabled).toBe(true);
  });

  it("enables Race Pack export when the 2D stage becomes ready after opening", async () => {
    const user = userEvent.setup();
    addGate();
    const canvasRef: { current: TrackCanvasHandle | null } = { current: null };

    render(
      <ExportDialog
        activeTab="3d"
        canvasRef={canvasRef}
        onOpenChange={vi.fn()}
        open
      />
    );

    await user.click(screen.getByRole("button", { name: /^Race Day$/ }));

    const exportRacePack = (await screen.findByRole("button", {
      name: "Export Race Pack",
    })) as HTMLButtonElement;
    expect(exportRacePack.disabled).toBe(true);

    canvasRef.current = {
      getStage: () => ({ id: "stage-1" }),
    } as unknown as TrackCanvasHandle;

    await waitFor(() => {
      expect(exportRacePack.disabled).toBe(false);
    });
    expect(
      screen.queryByText(
        "The 2D canvas is still loading; try again in a moment."
      )
    ).toBeNull();
  });

  it("blocks Velocidrone export until the track has content", async () => {
    const user = userEvent.setup();

    render(
      <ExportDialog
        activeTab="3d"
        canvasRef={React.createRef()}
        onOpenChange={vi.fn()}
        open
      />
    );

    await user.click(screen.getByRole("button", { name: /^Experimental$/ }));

    expect(
      await screen.findByText(
        "Add at least one item to the track before exporting a Velocidrone file."
      )
    ).toBeTruthy();
    const exportVelocidrone = (await screen.findByRole("button", {
      name: "Export Velocidrone",
    })) as HTMLButtonElement;
    expect(exportVelocidrone.disabled).toBe(true);
  });

  it("warns that Velocidrone export is experimental without blocking track content", async () => {
    const user = userEvent.setup();
    addGate();

    render(
      <ExportDialog
        activeTab="3d"
        canvasRef={React.createRef()}
        onOpenChange={vi.fn()}
        open
      />
    );

    await user.click(screen.getByRole("button", { name: /^Experimental$/ }));

    expect(
      await screen.findByText(
        "Some TrackDraw items may import differently in Velocidrone."
      )
    ).toBeTruthy();
    const exportVelocidrone = (await screen.findByRole("button", {
      name: "Export Velocidrone",
    })) as HTMLButtonElement;
    expect(exportVelocidrone.disabled).toBe(false);
  });

  it("remembers seamless export only for closed Race Lines", async () => {
    const user = userEvent.setup();
    const key = "trackdraw.export.seamless";
    localStorage.removeItem(key);
    const editor = useEditor.getState();
    const id = editor.addShape({
      kind: "polyline",
      x: 0,
      y: 0,
      rotation: 0,
      closed: true,
      points: [
        { x: 0, y: 0 },
        { x: 12, y: 0 },
        { x: 10, y: 10 },
      ],
    });
    const openVideo = async () => {
      const view = render(
        <ExportDialog
          canvasRef={React.createRef()}
          onOpenChange={vi.fn()}
          open
        />
      );
      await user.click(screen.getByRole("button", { name: "Video" }));
      return {
        view,
        toggle: await screen.findByRole("switch", { name: "Seamless" }),
      };
    };
    const first = await openVideo();
    expect(first.toggle.getAttribute("aria-checked")).toBe("false");
    await user.click(first.toggle);
    expect(localStorage.getItem(key)).toBe("true");
    first.view.unmount();
    const second = await openVideo();
    expect(second.toggle.getAttribute("aria-checked")).toBe("true");
    await user.click(
      screen.getByRole("button", { name: "Export Cinematic FPV" })
    );
    await waitFor(() =>
      expect(mocks.exportFlythrough.mock.calls[0]?.[6]).toBe(true)
    );
    expect(mocks.exportFlythrough.mock.calls[0]?.[5].quality).toBeNull();
    second.view.unmount();
    editor.updateShape(id, { closed: false });
    const third = await openVideo();
    expect(third.toggle.hasAttribute("disabled")).toBe(true);
    expect(third.toggle.getAttribute("aria-checked")).toBe("false");
    expect(localStorage.getItem(key)).toBe("true");
    localStorage.removeItem(key);
  });

  it.each([
    ["high", "High · 1080p · 60 fps", "hall"],
    ["standard", "Standard · 720p · 60 fps", "outdoor"],
    ["ultra", "Ultra · 4K · 60 fps", "alkmaar"],
  ] as const)(
    "exports %s MP4 with full scenery on touch devices and the selected theme in the filename",
    async (quality, label, mode) => {
      const user = userEvent.setup();
      const presentation = usePresentationStore.getState();
      if (mode === "alkmaar") {
        useEditor.getState().setLocation(mode);
        presentation.setSafetyNets(false);
      } else {
        presentation.setMode(mode);
      }
      if (mode === "outdoor") presentation.setOutdoorGrid(true);
      addRaceLine();

      render(
        <ExportDialog
          activeTab="3d"
          canvasRef={React.createRef()}
          onOpenChange={vi.fn()}
          open
        />
      );

      await user.click(screen.getByRole("button", { name: /^Video$/ }));
      const selector = await screen.findByRole("combobox", {
        name: "Video quality",
      });
      expect(selector.textContent).toContain("High · 1080p · 60 fps");
      if (quality !== "high") {
        await user.click(selector);
        await user.click(await screen.findByRole("option", { name: label }));
      }
      await user.click(await screen.findByRole("button", { name: "Light" }));
      await user.click(
        await screen.findByRole("button", { name: "Export Cinematic FPV" })
      );

      await waitFor(() => {
        expect(mocks.exportFlythrough).toHaveBeenCalledWith(
          expect.objectContaining({ version: 2 }),
          expect.stringMatching(
            /^New_Track_flythrough_light_\d{4}-\d{2}-\d{2}\.mp4$/
          ),
          "light",
          expect.any(Function),
          expect.objectContaining({
            fov: 72,
            uptilt: 0,
            speedMps: 7,
            bankingEnabled: true,
          }),
          {
            quality: "full",
            showGrid: mode === "outdoor",
            hall: mode === "outdoor" ? false : mode,
            ...(mode === "alkmaar" ? { safetyNets: false } : {}),
          },
          false,
          quality
        );
      });
    }
  );

  it("explains unsupported MP4 encoding without exporting another format", async () => {
    const user = userEvent.setup();
    addRaceLine();
    mocks.exportFlythrough.mockRejectedValueOnce(
      new DOMException("H.264 encoding unavailable", "NotSupportedError")
    );
    render(
      <ExportDialog
        activeTab="3d"
        canvasRef={React.createRef()}
        onOpenChange={vi.fn()}
        open
      />
    );
    await user.click(screen.getByRole("button", { name: /^Video$/ }));
    await user.click(
      await screen.findByRole("button", { name: "Export Cinematic FPV" })
    );
    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          description: expect.stringContaining("H.264"),
        })
      )
    );
    expect(mocks.exportFlythrough).toHaveBeenCalledTimes(1);
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.trackProductEvent).toHaveBeenCalledWith(
      "export.failed",
      expect.objectContaining({
        properties: expect.objectContaining({
          format: "mp4",
          reason: "unsupported_browser",
        }),
      })
    );
  });

  it("reports JSON export failures without closing the dialog", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    mocks.downloadJsonFile.mockImplementation(() => {
      throw new Error("JSON payload could not be serialized");
    });

    render(
      <ExportDialog
        activeTab="3d"
        canvasRef={React.createRef()}
        onOpenChange={onOpenChange}
        open
      />
    );

    await user.click(screen.getByRole("button", { name: /^Project Data$/ }));
    await user.click(
      await screen.findByRole("button", { name: "Export Project File" })
    );

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Export failed",
        expect.objectContaining({
          description:
            "JSON payload could not be serialized Try again, switch export format, or export the project JSON as a manual backup.",
        })
      );
    });
    expect(mocks.trackProductEvent).toHaveBeenCalledWith("export.failed", {
      projectId: expect.any(String),
      properties: {
        format: "json",
        category: "unknown",
        reason: "serialization_failed",
        surface: "editor",
      },
    });
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("exports a desktop JSON project with a sanitized project filename", async () => {
    viewport.isMobile = false;
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    render(
      <ExportDialog
        activeTab="3d"
        canvasRef={React.createRef()}
        onOpenChange={onOpenChange}
        open
      />
    );

    await user.click(screen.getByRole("button", { name: /^Project Data$/ }));
    await user.click(
      await screen.findByRole("button", { name: "Export Project File" })
    );

    await waitFor(() => {
      expect(mocks.downloadJsonFile).toHaveBeenCalledWith(
        expect.stringMatching(/^New_Track_\d{4}-\d{2}-\d{2}\.json$/),
        expect.objectContaining({ version: 2 })
      );
    });
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Exported", undefined);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("passes an account-published share URL into desktop Race Pack exports", async () => {
    viewport.isMobile = false;
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    addGate();
    const stage = { id: "stage-1" };
    const canvasRef = {
      current: {
        getStage: () => stage,
      } as unknown as TrackCanvasHandle,
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input) === "/api/shares?projectId=project-1") {
          return Response.json({
            ok: true,
            share: {
              shareType: "published",
              token: "published-token",
            },
          });
        }

        throw new Error(`Unexpected request: ${String(input)}`);
      })
    );

    render(
      <ExportDialog
        activeTab="3d"
        canvasRef={canvasRef}
        onOpenChange={onOpenChange}
        open
        projectId="project-1"
      />
    );

    await user.click(screen.getByRole("button", { name: /^Race Day$/ }));
    await user.click(
      await screen.findByRole("button", { name: "Export Race Pack" })
    );

    await waitFor(() => {
      expect(mocks.exportPdf).toHaveBeenCalledWith(
        stage,
        expect.objectContaining({ version: 2 }),
        expect.stringMatching(
          /^New_Track_race_pack_dark_\d{4}-\d{2}-\d{2}\.pdf$/
        ),
        "dark",
        expect.objectContaining({
          t: expect.any(Function),
          tSetup: expect.any(Function),
          tShapes: expect.any(Function),
        }),
        expect.objectContaining({
          locale: "en",
          preset: "race-day",
          shareUrl: expect.stringMatching(/\/share\/published-token\?view=2d$/),
        })
      );
    });
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Exported", undefined);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
