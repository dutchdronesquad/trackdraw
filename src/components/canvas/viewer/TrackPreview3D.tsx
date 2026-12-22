import { useClearanceReview } from "../preview3d/ClearanceReview";
import { ObstacleNumbersVisible } from "../preview3d/items/RaceLineElevation";
import { ObstacleNumbers3D } from "../editor/ObstacleNumbers3D";
import { CeilingOutline } from "@/components/canvas/preview3d/CeilingOutline";
import { useFlyThrough } from "@/components/canvas/preview3d/useFlyThrough";
import { useFpvSettings } from "@/store/fpv-settings";
import { createClientOnlyFn } from "@tanstack/react-start";

import { FlagMotion } from "@/components/canvas/preview3d/flag-motion";

import { browserLazy } from "@/lib/browser-lazy";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  Suspense,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
import { useIsMobileLayout, useIsTouchDevice } from "@/hooks/use-mobile";
import { usePerfMetric } from "@/hooks/usePerfMetric";
import { useTheme } from "@/hooks/useTheme";
import { PRESENTATION_FOV, type CameraFrame } from "@/lib/track/camera-framing";
import {
  OrbitCamera,
  type FrameTrack,
} from "@/components/canvas/preview3d/OrbitCamera";
import { PreviewEnvironment } from "@/components/canvas/preview3d/preview-environment";
import { useSceneryQuality } from "@/store/presentation";

import { GroundMarkers3D } from "@/components/canvas/preview3d/GroundMarkers3D";
import { useGroundMarkerPreview } from "@/components/canvas/preview3d/ground-marker-controls";
import { SCENE_3D_THEME } from "@/components/canvas/preview3d/theme";
import { useEditor } from "@/store/editor";
import { selectDesignShapes, selectHasPath } from "@/store/selectors";
import {
  MemoShape3D,
  ScreenshotHelper,
  useCatalogTextureWarmup,
} from "@/components/canvas/preview3d/shared-scene";
import {
  CameraFramingOverlay,
  FieldWatermark,
  FlyThroughControlsOverlay,
  StartFlyThroughButton,
} from "@/components/canvas/preview3d/overlays";
import type {
  TrackPreview3DHandle,
  TrackPreview3DProps,
} from "@/components/canvas/editor/TrackPreview3D";

const PREVIEW_CAMERA = { fov: PRESENTATION_FOV, near: 0.1, far: 500 };

const DroneCamera = browserLazy<
  Parameters<
    typeof import("@/components/canvas/preview3d/flythrough").DroneCamera
  >[0]
>(
  createClientOnlyFn(() =>
    import("@/components/canvas/preview3d/flythrough").then((mod) => ({
      default: mod.DroneCamera,
    }))
  ),
  {}
);

const TrackPreview3D = forwardRef<TrackPreview3DHandle, TrackPreview3DProps>(
  function TrackPreview3D(
    {
      active = true,
      onFlyModeChange,
      showObstacleNumbers = false,
    }: TrackPreview3DProps,
    ref
  ) {
    usePerfMetric("render:viewer/TrackPreview3D");

    const hasLocation = useEditor((s) => !!s.track.design.location);
    const field = useEditor((state) => state.track.design.field);
    const shapes = useEditor(selectDesignShapes);
    const groundMarkers = useGroundMarkerPreview(shapes, field);
    useCatalogTextureWarmup(shapes);
    const hasPath = useEditor(selectHasPath);
    const theme = useTheme();
    const isMobile = useIsTouchDevice();
    const mobileLayout = useIsMobileLayout();
    const sceneryQuality = useSceneryQuality(isMobile, shapes.length, field);
    const t = SCENE_3D_THEME[theme];

    const {
      flyMode,
      returning,
      playing,
      setPlaying,
      startFlyThrough,
      stopFlyThrough,
      releaseCamera,
      finishFlyThrough,
    } = useFlyThrough(hasPath, active);
    const fpvSettings = useFpvSettings((state) => state.settings);
    const screenshotFnRef = useRef<(() => string) | null>(null);
    const orbitControlsRef = useRef<OrbitControlsImpl | null>(null);
    const frameTrackRef = useRef<FrameTrack | null>(null);
    const frameCamera = useCallback<FrameTrack>(
      (itemId, view) => frameTrackRef.current?.(itemId, view),
      []
    );
    const clearance = useClearanceReview(
      shapes,
      field,
      hasLocation,
      active && !flyMode && hasPath,
      frameCamera,
      true
    );
    const savedOrbitFrame = useRef<CameraFrame | null>(null);

    useEffect(() => {
      onFlyModeChange?.(flyMode);
    }, [flyMode, onFlyModeChange]);

    useImperativeHandle(ref, () => ({
      screenshot: () => screenshotFnRef.current?.() ?? "",
      fitCourse: () => frameTrackRef.current?.(),
      getCameraView: () =>
        orbitControlsRef.current?.object instanceof THREE.PerspectiveCamera
          ? orbitControlsRef.current.object.clone()
          : null,
      startFlyThrough,
      stopFlyThrough,
    }));

    const handleScreenshotReady = useCallback((fn: () => string) => {
      screenshotFnRef.current = fn;
    }, []);

    const [pickedItemId, setPickedItemId] = useState<string>();
    const focusItemId = shapes.some((shape) => shape.id === pickedItemId)
      ? pickedItemId
      : undefined;
    const handleShapeSelect = useCallback(
      (event: ThreeEvent<MouseEvent>, shapeId: string) => {
        event.stopPropagation();
        if (event.delta <= 3) setPickedItemId(shapeId);
      },
      []
    );
    const clearPickedItem = useCallback((event: ThreeEvent<MouseEvent>) => {
      if (event.delta <= 3) setPickedItemId(undefined);
    }, []);

    const shapeNodes = useMemo(
      () =>
        shapes.map((shape) => (
          <Suspense key={shape.id} fallback={null}>
            <MemoShape3D
              isSelected={focusItemId === shape.id}
              onSelect={handleShapeSelect}
              shape={shape}
              theme={t}
            />
          </Suspense>
        )),
      [focusItemId, handleShapeSelect, shapes, t]
    );

    return (
      <div
        className="relative h-full w-full"
        style={{
          background: t.bg,
          overscrollBehaviorX: "none",
          overscrollBehaviorY: "none",
          touchAction: "none",
        }}
      >
        <Canvas
          onPointerMissed={() => setPickedItemId(undefined)}
          shadows="percentage"
          dpr={sceneryQuality === "low" ? 1 : [1, 2]}
          camera={PREVIEW_CAMERA}
          gl={{ antialias: true, preserveDrawingBuffer: true }}
        >
          {!flyMode && !hasLocation && field.ceilingHeight !== undefined && (
            <CeilingOutline
              dark={theme === "dark"}
              width={field.width}
              depth={field.height}
              height={field.ceilingHeight}
            />
          )}
          <PreviewEnvironment
            flyMode={flyMode}
            field={field}
            theme={t}
            sceneryQuality={sceneryQuality}
            onGroundClick={clearPickedItem}
          />

          {active && !flyMode && showObstacleNumbers && (
            <ObstacleNumbers3D shapes={shapes} draft={null} />
          )}
          <ObstacleNumbersVisible value={showObstacleNumbers && !flyMode}>
            <FlagMotion playing={active && (!flyMode || playing)}>
              {shapeNodes}
            </FlagMotion>
          </ObstacleNumbersVisible>

          {groundMarkers.preview && (
            <GroundMarkers3D markers={groundMarkers.preview.markers} />
          )}

          {!sceneryQuality && (
            <FieldWatermark
              fw={field.width}
              fh={field.height}
              isDark={theme === "dark"}
            />
          )}

          <ScreenshotHelper onReady={handleScreenshotReady} />
          {flyMode ? (
            <Suspense fallback={null}>
              <DroneCamera
                shapes={shapes}
                playing={playing}
                settings={fpvSettings}
                onFinish={finishFlyThrough}
                returning={returning}
                onReturned={releaseCamera}
                onUnavailable={releaseCamera}
              />
            </Suspense>
          ) : null}
          <OrbitCamera
            active={active}
            enabled={!flyMode}
            field={field}
            frameRef={frameTrackRef}
            isTouchDevice={isMobile}
            mobileLayout={mobileLayout}
            orbitControlsRef={orbitControlsRef}
            savedFrame={savedOrbitFrame}
            shapes={shapes}
          />
          {clearance.overlay}
        </Canvas>
        {clearance.panel}

        {!flyMode && (
          <CameraFramingOverlay
            active={active}
            disabled={false}
            focusItemId={focusItemId}
            onFrame={frameCamera}
          />
        )}

        <FlyThroughControlsOverlay
          flyMode={flyMode && !returning}
          playing={playing}
          onExit={stopFlyThrough}
          setPlaying={setPlaying}
        />

        {!clearance.open && hasPath && !flyMode && !isMobile && (
          <StartFlyThroughButton onClick={startFlyThrough} />
        )}
      </div>
    );
  }
);

export default TrackPreview3D;
