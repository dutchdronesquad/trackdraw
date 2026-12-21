import { CeilingOutline } from "@/components/canvas/preview3d/CeilingOutline";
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
import type { CameraTransition } from "@/components/canvas/preview3d/usePreviewTransition";
import { PreviewEnvironment } from "@/components/canvas/preview3d/preview-environment";
import { useSceneryQuality } from "@/store/presentation";
import { PreviewViewControl } from "@/components/canvas/preview3d/presentation-control";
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
    { active = true, onFlyModeChange }: TrackPreview3DProps,
    ref
  ) {
    usePerfMetric("render:viewer/TrackPreview3D");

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

    const [flyMode, setFlyMode] = useState(false);
    const [playing, setPlaying] = useState(false);
    const fpvSettings = useFpvSettings((state) => state.settings);
    const finishFlyThrough = useCallback(() => setPlaying(false), []);
    const unavailableFlyThrough = useCallback(() => {
      setFlyMode(false);
      setPlaying(false);
    }, []);
    const screenshotFnRef = useRef<(() => string) | null>(null);
    const orbitControlsRef = useRef<OrbitControlsImpl | null>(null);
    const frameTrackRef = useRef<FrameTrack | null>(null);
    const frameCamera = useCallback<FrameTrack>(
      (itemId, view) => frameTrackRef.current?.(itemId, view),
      []
    );
    const cameraTransitionRef = useRef<CameraTransition | null>(null);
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
      startFlyThrough: () => {
        if (!hasPath) return;
        setFlyMode(true);
        setPlaying(true);
      },
      stopFlyThrough: () => {
        setFlyMode(false);
        setPlaying(false);
      },
    }));

    const handleScreenshotReady = useCallback((fn: () => string) => {
      screenshotFnRef.current = fn;
    }, []);

    const startFlyThrough = useCallback(() => {
      if (!hasPath) return;
      setFlyMode(true);
      setPlaying(true);
    }, [hasPath]);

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
          {!flyMode && field.ceilingHeight !== undefined && (
            <CeilingOutline
              dark={theme === "dark"}
              width={field.width}
              depth={field.height}
              height={field.ceilingHeight}
            />
          )}
          <PreviewEnvironment
            cameraTransitionRef={cameraTransitionRef}
            field={field}
            theme={t}
            sceneryQuality={sceneryQuality}
            onGroundClick={clearPickedItem}
          />

          <FlagMotion playing={active && (!flyMode || playing)}>
            {shapeNodes}
          </FlagMotion>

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
                transitionRef={cameraTransitionRef}
                shapes={shapes}
                playing={playing}
                settings={fpvSettings}
                onFinish={finishFlyThrough}
                onUnavailable={unavailableFlyThrough}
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
        </Canvas>

        {!flyMode && (
          <CameraFramingOverlay
            active={active}
            disabled={false}
            focusItemId={focusItemId}
            onFrame={frameCamera}
          />
        )}
        {!flyMode && <PreviewViewControl />}

        <FlyThroughControlsOverlay
          flyMode={flyMode}
          playing={playing}
          setFlyMode={setFlyMode}
          setPlaying={setPlaying}
        />

        {hasPath && !flyMode && !isMobile && (
          <StartFlyThroughButton onClick={startFlyThrough} />
        )}
      </div>
    );
  }
);

export default TrackPreview3D;
