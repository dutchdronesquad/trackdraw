import { CanvasViewControl } from "../CanvasViewControl";
import { createClientOnlyFn } from "@tanstack/react-start";

import { browserLazy } from "@/lib/browser-lazy";
import { useCurrentPath, useUrlSearchParams } from "@/hooks/use-url-location";
import { useNavigate } from "@tanstack/react-router";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ForwardRefExoticComponent,
  type RefAttributes,
} from "react";
import { useTranslations } from "use-intl";
import type {
  TrackCanvasHandle,
  TrackCanvasProps,
} from "@/components/canvas/editor/TrackCanvas";
import type {
  TrackPreview3DHandle,
  TrackPreview3DProps,
} from "@/components/canvas/editor/TrackPreview3D";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePerfMetric } from "@/hooks/usePerfMetric";
import { useSyncedEditorView } from "@/hooks/editor/useSyncedEditorView";
import type { EditorView } from "@/lib/editor/view";
import { useEditor } from "@/store/editor";
import { selectHasPath } from "@/store/selectors";
import { MobileDrawer } from "@/components/MobileDrawer";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { TrackInfo } from "./TrackInfo";

/** Track info panel for shared links: a side panel on desktop, a sheet on mobile. */
export interface ViewerTrackInfoOptions {
  /** Open the mobile sheet on load, e.g. on a first visit to a share link. */
  mobileInitiallyOpen?: boolean;
  /** Called when the mobile sheet is closed. */
  onMobileClose?: () => void;
}

function loadTrackPreview3D() {
  return import("@/components/canvas/viewer/TrackPreview3D");
}

function Loading3DPlaceholder() {
  const t = useTranslations("editor.shell");
  return (
    <div className="text-muted-foreground flex h-full items-center justify-center text-xs">
      {t("loading3d")}
    </div>
  );
}

const TrackPreview3D = browserLazy<TrackPreview3DProps>(
  createClientOnlyFn(() => loadTrackPreview3D()),
  {
    fallback: Loading3DPlaceholder,
  }
) as ForwardRefExoticComponent<
  TrackPreview3DProps & RefAttributes<TrackPreview3DHandle>
>;

const TrackCanvas = browserLazy<TrackCanvasProps>(
  createClientOnlyFn(() => import("@/components/canvas/viewer/TrackCanvas")),
  {}
) as ForwardRefExoticComponent<
  TrackCanvasProps & RefAttributes<TrackCanvasHandle>
>;

const ShareDialog = browserLazy(
  createClientOnlyFn(() => import("@/components/dialogs/ShareDialog")),
  {}
);

const FeedbackDialog = browserLazy(
  createClientOnlyFn(() => import("@/components/dialogs/FeedbackDialog")),
  {}
);

const Header = browserLazy(
  createClientOnlyFn(() => import("./Header")),
  {}
);

const MobilePanels = browserLazy(
  createClientOnlyFn(() => import("./MobilePanels")),
  {}
);

export default function EditorShell({
  initialTab = "2d",
  embedMode = false,
  privateProject = false,
  title,
  studioHref,
  existingShareMode = false,
  trackInfo,
}: {
  initialTab?: EditorView;
  embedMode?: boolean;
  privateProject?: boolean;
  title?: string;
  studioHref?: string;
  existingShareMode?: boolean;
  trackInfo?: ViewerTrackInfoOptions;
}) {
  usePerfMetric("render:viewer/EditorShell");

  const t = useTranslations("editor.shell");
  const hasPath = useEditor(selectHasPath);
  const designLoadVersion = useEditor((state) => state.ui.designLoadVersion);
  const designTitle = useEditor((state) => state.track.design.title);
  const effectiveTitle = title ?? (designTitle || t("untitledTrack"));
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const pathname = useCurrentPath();
  const searchParams = useUrlSearchParams();
  const canvasRef = useRef<TrackCanvasHandle>(null);
  const preview3DRef = useRef<TrackPreview3DHandle>(null);
  const [tab, setTab] = useSyncedEditorView(initialTab);
  const [hasVisited3D, setHasVisited3D] = useState(initialTab === "3d");
  const [readOnlyMenuOpen, setReadOnlyMenuOpen] = useState(false);
  const [mobileRulersEnabled, setMobileRulersEnabled] = useState(false);
  const [showObstacleNumbers, setShowObstacleNumbers] = useState(true);
  const [pendingFlyThroughStart, setPendingFlyThroughStart] = useState(false);
  const [mobileFlyModeActive, setMobileFlyModeActive] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [trackInfoOpen, setTrackInfoOpen] = useState(true);
  const mobileTrackInfoInitiallyOpen = trackInfo?.mobileInitiallyOpen ?? false;
  const [mobileTrackInfoOpen, setMobileTrackInfoOpen] = useState(
    mobileTrackInfoInitiallyOpen
  );
  // Storage is read after hydration, so the first-visit flag can arrive late.
  const [seenInitiallyOpen, setSeenInitiallyOpen] = useState(
    mobileTrackInfoInitiallyOpen
  );
  if (mobileTrackInfoInitiallyOpen !== seenInitiallyOpen) {
    setSeenInitiallyOpen(mobileTrackInfoInitiallyOpen);
    if (mobileTrackInfoInitiallyOpen) setMobileTrackInfoOpen(true);
  }
  const showTrackInfoPanel = Boolean(trackInfo) && isMobile === false;
  const showMobileTrackInfo = Boolean(trackInfo) && isMobile === true;

  useEffect(() => {
    if (hasVisited3D) return;

    const timeoutId = window.setTimeout(() => {
      void loadTrackPreview3D();
    }, 800);

    return () => window.clearTimeout(timeoutId);
  }, [hasVisited3D]);

  useEffect(() => {
    if (!pendingFlyThroughStart || tab !== "3d") return;

    let frameId = 0;

    const tryStart = () => {
      if (preview3DRef.current) {
        preview3DRef.current.startFlyThrough();
        setPendingFlyThroughStart(false);
        return;
      }
      frameId = window.requestAnimationFrame(tryStart);
    };

    frameId = window.requestAnimationFrame(tryStart);
    return () => window.cancelAnimationFrame(frameId);
  }, [pendingFlyThroughStart, tab]);

  const handleTabChange = useCallback(
    (nextTab: EditorView) => {
      if (tab === "3d" || nextTab === "3d") {
        setHasVisited3D(true);
      }
      setTab(nextTab);
      const params = new URLSearchParams(searchParams.toString());
      params.set("view", nextTab);
      const nextQuery = params.toString();
      const nextUrl = nextQuery ? `${pathname}?${nextQuery}` : pathname;
      navigate({ href: nextUrl, replace: true, resetScroll: false });
    },
    [pathname, navigate, searchParams, setTab, tab]
  );

  const startFlyThrough = useCallback(() => {
    // Opening the view that is already open reloads it and ends the flight.
    if (tab !== "3d") handleTabChange("3d");
    setPendingFlyThroughStart(true);
  }, [handleTabChange, tab]);

  const handleMobileTrackInfoChange = useCallback(
    (open: boolean) => {
      setMobileTrackInfoOpen(open);
      if (!open) trackInfo?.onMobileClose?.();
    },
    [trackInfo]
  );

  return (
    <>
      <div className="bg-background text-foreground relative flex h-full min-h-0 overflow-hidden">
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <Header
            embedMode={embedMode || privateProject}
            contextLabel={privateProject ? t("privateTeamPreview") : undefined}
            title={effectiveTitle}
            studioHref={studioHref}
            onShare={privateProject ? undefined : () => setShareOpen(true)}
            onFeedback={() => setFeedbackOpen(true)}
            trackInfoOpen={showTrackInfoPanel ? trackInfoOpen : undefined}
          />

          <div className="relative flex min-h-0 flex-1 overflow-hidden">
            {showTrackInfoPanel ? (
              <aside
                id="viewer-track-info-panel"
                aria-label={t("trackInfo")}
                className={cn(
                  "border-border bg-background flex shrink-0 flex-col border-r",
                  trackInfoOpen ? "w-72 lg:w-80" : "w-12"
                )}
              >
                {trackInfoOpen ? (
                  <TrackInfo
                    showObstacleNumbers={showObstacleNumbers}
                    layout="panel"
                    title={effectiveTitle}
                    studioHref={studioHref ?? "/studio"}
                    onStartFlyThrough={hasPath ? startFlyThrough : undefined}
                    headerAction={
                      <button
                        type="button"
                        aria-controls="viewer-track-info-panel"
                        aria-expanded
                        aria-label={t("hideTrackInfo")}
                        title={t("hideTrackInfo")}
                        onClick={() => setTrackInfoOpen(false)}
                        className="text-muted-foreground hover:bg-muted hover:text-foreground -mr-1.5 inline-flex size-8 items-center justify-center rounded-md transition-colors"
                      >
                        <PanelLeftClose className="size-4" />
                      </button>
                    }
                  />
                ) : (
                  <>
                    <div className="border-border/60 flex h-12 shrink-0 items-center justify-center border-b px-2">
                      <button
                        type="button"
                        aria-controls="viewer-track-info-panel"
                        aria-expanded={false}
                        aria-label={t("showTrackInfo")}
                        title={t("showTrackInfo")}
                        onClick={() => setTrackInfoOpen(true)}
                        className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex size-8 items-center justify-center rounded-md transition-colors"
                      >
                        <PanelLeftOpen className="size-4" />
                      </button>
                    </div>
                    <div className="flex min-h-0 flex-1 items-start justify-center overflow-hidden px-2 py-4">
                      <span className="text-muted-foreground font-mono text-[10px] tracking-[0.18em] uppercase [writing-mode:vertical-rl]">
                        {t("trackInfo")}
                      </span>
                    </div>
                  </>
                )}
              </aside>
            ) : null}
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="bg-canvas relative min-h-0 flex-1 overflow-hidden">
                {!mobileFlyModeActive && (
                  <CanvasViewControl
                    tab={tab}
                    onTabChange={handleTabChange}
                    showNumbers={showObstacleNumbers}
                    onShowNumbers={setShowObstacleNumbers}
                    readOnly
                  />
                )}
                <div
                  className="absolute inset-0"
                  style={{
                    visibility: tab === "2d" ? "visible" : "hidden",
                    pointerEvents: tab === "2d" ? "auto" : "none",
                  }}
                >
                  <TrackCanvas
                    ref={canvasRef}
                    mobileRulersEnabled={mobileRulersEnabled}
                    showObstacleNumbers={showObstacleNumbers}
                  />
                </div>
                {hasVisited3D || tab === "3d" ? (
                  <div
                    className="absolute inset-0"
                    style={{ display: tab === "3d" ? "block" : "none" }}
                  >
                    <TrackPreview3D
                      key={designLoadVersion}
                      ref={preview3DRef}
                      active={tab === "3d"}
                      showObstacleNumbers={showObstacleNumbers}
                      onFlyModeChange={setMobileFlyModeActive}
                      readOnly
                    />
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {isMobile ? (
          <MobilePanels
            hasPath={hasPath}
            mobileFlyModeActive={mobileFlyModeActive}
            mobileObstacleNumbersEnabled={showObstacleNumbers}
            mobileRulersEnabled={mobileRulersEnabled}
            embedMode={embedMode || privateProject}
            onFitView={() => {
              if (tab === "3d") preview3DRef.current?.fitCourse();
              else canvasRef.current?.fitToWindow();
            }}
            onSetMobileObstacleNumbersEnabled={setShowObstacleNumbers}
            onSetMobileRulersEnabled={setMobileRulersEnabled}
            onShare={() => {
              setShareOpen(true);
              setReadOnlyMenuOpen(false);
            }}
            onFeedback={() => setFeedbackOpen(true)}
            onStartFlyThrough={startFlyThrough}
            onOpenTrackInfo={
              showMobileTrackInfo
                ? () => handleMobileTrackInfoChange(true)
                : undefined
            }

            onSetReadOnlyMenuOpen={setReadOnlyMenuOpen}
            readOnlyMenuOpen={readOnlyMenuOpen}
            saveStatusLabel={
              privateProject
                ? t("privateTeamPreview")
                : embedMode
                  ? t("embeddedTrack")
                  : t("sharedPreview")
            }
            studioHref={studioHref}
            tab={tab}
          />
        ) : null}
      </div>

      {showMobileTrackInfo ? (
        <MobileDrawer
          open={mobileTrackInfoOpen && !mobileFlyModeActive}
          onOpenChange={handleMobileTrackInfoChange}
          title={t("trackInfo")}
          headerless
          bodyClassName="flex flex-col px-0 pt-2 pb-0"
        >
          <TrackInfo
            showObstacleNumbers={showObstacleNumbers}
            layout="sheet"
            title={effectiveTitle}
            studioHref={studioHref ?? "/studio"}
            onStartFlyThrough={
              hasPath
                ? () => {
                    handleMobileTrackInfoChange(false);
                    startFlyThrough();
                  }
                : undefined
            }
          />
        </MobileDrawer>
      ) : null}

      {shareOpen && !embedMode && !privateProject ? (
        <ShareDialog
          open={shareOpen}
          onOpenChange={setShareOpen}
          hasPath={hasPath}
          existingShareMode={existingShareMode}
        />
      ) : null}
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </>
  );
}
