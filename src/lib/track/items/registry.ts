import { isSiteFence } from "../site-fence";
import { getFrameGateLayout } from "@trackdraw/schema/geometry/frame-gate";
import { getTunnelLayout } from "@trackdraw/schema/geometry/tunnel";
import {
  TRACKDRAW_BANNER_ELEMENT_ID,
  TREE_ID,
  HEDGE_ID,
  GYM_BENCH_ID,
  VAULTING_BOX_ID,
  TRACKDRAW_CONE_ELEMENT_ID,
  TRACKDRAW_DIVE_GATE_ELEMENT_ID,
  TRACKDRAW_FLAG_ELEMENT_ID,
  TRACKDRAW_GATE_ELEMENT_ID,
  TRACKDRAW_LABEL_ELEMENT_ID,
  TRACKDRAW_LADDER_ELEMENT_ID,
  TRACKDRAW_START_FINISH_ELEMENT_ID,
  TRACKDRAW_TOWER_ELEMENT_ID,
  TINY_WHOOP_TUNNEL_ELEMENT_ID,
  type TrackElementCatalogId,
} from "@/lib/track/elements/catalog";
import { POLYLINE_3D_HEIGHT_OFFSET } from "@/lib/track/constants";
import {
  getDiveGateVisualSpec,
  getGateVisualSpec,
  getLadderVisualSpec,
  getTowerVisualSpec,
} from "@/lib/track/elements/visual";
import {
  getMultiGpDiveGateArchLayout,
  getMultiGpLaunchGateLayout,
  getPanelFrameLadderLayout,
  getPvcSetGate3DParts,
} from "@/lib/track/render3d-layout";
import type {
  DiveGateShape,
  FlagShape,
  GateShape,
  InventoryShapeKind,
  LadderShape,
  PolylinePoint,
  Shape,
  ShapeKind,
  TowerShape,
  TunnelShape,
} from "@/lib/types";

export type OrientationSurface = "facing" | "canvasGuide" | "previewGuide";

export type TrackItemToolId =
  | "gate"
  | "flag"
  | "tree"
  | "hedge"
  | "gymbench"
  | "vaultingbox"
  | "cone"
  | "label"
  | "polyline"
  | "startfinish"
  | "ladder"
  | "tower"
  | "divegate"
  | "barrier"
  | "tunnel";

export type CatalogPlacementToolId = Exclude<TrackItemToolId, "polyline">;

export type SetupComplexity = "light" | "standard" | "heavy";

export type Translate = (
  key: string,
  values?: Record<string, unknown>
) => string;

export type SetupProfile = {
  priority: number;
  prepMinutes: number;
  placeMinutes: number;
  note: string;
  complexity: SetupComplexity;
};

export type RouteGenerationTraversal = "through" | "around" | "marker" | "none";

export type RouteGenerationProfile = {
  traversal: RouteGenerationTraversal;
  getAnchor?: (shape: Shape) => PolylinePoint;
  getHeadingDeg?: (shape: Shape) => number;
  getApproachDistance?: (shape: Shape) => number;
};

export interface TrackItemAdapter {
  kind: ShapeKind;
  label: string;
  inventory?: boolean;
  tool?: {
    id: TrackItemToolId;
    label: string;
    mobileLabel?: string;
    shortcut?: string;
    defaultCatalogEntryId?: TrackElementCatalogId;
    catalogPlacement?: boolean;
  };
  orientation: Partial<Record<OrientationSurface, number>>;
  frontBack?: boolean;
  numberedObstacle?: boolean;
  timingMarker?: boolean;
  setupHardObstacle?: boolean;
  rotateHandle3d?: boolean;
  generatedRoute?: RouteGenerationProfile;
  catalogPatch?: {
    preserveDiveGateTopY?: boolean;
  };
  canvasRenderRotationOffsetDeg?: number;
  mobileTouchTargetMinScreenPx?: number;
  routeToleranceWidthFactor?: number;
  getSetupProfile: (shape: Shape, t: Translate) => SetupProfile;
}

export type TrackItemToolConfig = NonNullable<TrackItemAdapter["tool"]>;
export type CatalogPlacementToolConfig = TrackItemToolConfig & {
  id: CatalogPlacementToolId;
  catalogPlacement: true;
  defaultCatalogEntryId: TrackElementCatalogId;
};

function getNoSetupProfile(t: Translate): SetupProfile {
  return {
    priority: 99,
    prepMinutes: 0,
    placeMinutes: 0,
    note: t("obstacleNotes.label"),
    complexity: "light",
  };
}

function getShapeAnchorAtElevation(
  shape: Shape,
  targetRouteElevation: number
): PolylinePoint {
  return {
    x: shape.x,
    y: shape.y,
    z: toGeneratedRouteWaypointElevation(targetRouteElevation),
  };
}

function toGeneratedRouteWaypointElevation(targetRouteElevation: number) {
  return Math.max(0, targetRouteElevation - POLYLINE_3D_HEIGHT_OFFSET);
}

function getGateRouteAnchor(shape: Shape): PolylinePoint {
  return getShapeAnchorAtElevation(
    shape,
    getGateRouteElevation(shape as GateShape)
  );
}

function getTowerRouteAnchor(shape: Shape): PolylinePoint {
  return getShapeAnchorAtElevation(
    shape,
    getTowerRouteElevation(shape as TowerShape)
  );
}

function getFlagRouteAnchor(shape: Shape): PolylinePoint {
  return getShapeAnchorAtElevation(shape, getFlagRouteElevation());
}

function getLadderRouteAnchor(shape: Shape): PolylinePoint {
  return getShapeAnchorAtElevation(
    shape,
    getLadderRouteElevation(shape as LadderShape)
  );
}

function getDiveGateRouteAnchor(shape: Shape): PolylinePoint {
  return getShapeAnchorAtElevation(
    shape,
    getDiveGateRouteElevation(shape as DiveGateShape)
  );
}

function getTunnelRouteAnchor(shape: Shape): PolylinePoint {
  return getShapeAnchorAtElevation(
    shape,
    getTunnelLayout(shape as TunnelShape).centerY
  );
}

function getTunnelApproachDistance(shape: Shape): number {
  return Math.max(1, getTunnelLayout(shape as TunnelShape).length / 2 + 0.6);
}

function getGateRouteElevation(shape: GateShape): number {
  if (shape.frameProfile) return getFrameGateLayout(shape).centerY;
  const visual = getGateVisualSpec(shape);
  if (visual.variant === "frame-only") {
    return 0;
  }
  if (visual.variant === "pvc-set") {
    return getPvcSetGate3DParts(shape, visual).openingMidY;
  }

  return Math.max(0.4, shape.height / 2);
}

function getFlagRouteElevation(): number {
  return 0;
}

function getTowerRouteElevation(shape: TowerShape): number {
  const visual = getTowerVisualSpec(shape);
  if (visual?.variant === "panel-frame") {
    // MultiGP tower visuals add a lower banner panel for a single-level tower,
    // but the generated route should target the nominal elevated opening, not
    // drift upward by the banner height.
    return Math.max(0.4, Math.max(shape.elevation ?? 0, 0) + shape.height / 2);
  }

  return Math.max(0.4, (shape.elevation ?? 0) + shape.height / 2);
}

function getLadderRouteElevation(shape: LadderShape): number {
  const visual = getLadderVisualSpec(shape);
  if (visual?.variant === "panel-frame") {
    const layout = getPanelFrameLadderLayout(shape, visual);
    const lowerSection = layout.sections[0];
    return Math.max(
      0.4,
      layout.baseY + (lowerSection?.openingMidY ?? layout.openingH)
    );
  }

  const rungs = Math.max(1, Math.round(shape.rungs ?? 1));
  const openingHeight = shape.height / rungs;
  if (rungs > 1) {
    return Math.max(0.4, (shape.elevation ?? 0) + openingHeight * 1.25);
  }

  return Math.max(0.4, (shape.elevation ?? 0) + openingHeight / 2);
}

function getDiveGateRouteElevation(shape: DiveGateShape): number {
  const visual = getDiveGateVisualSpec(shape);
  if (visual?.variant === "arch") {
    return Math.max(0.4, getMultiGpDiveGateArchLayout(shape).centerY);
  }
  if (visual?.variant === "launch") {
    return Math.max(0.4, getMultiGpLaunchGateLayout(shape).topY);
  }

  return Math.max(0.4, shape.elevation ?? (shape.height ?? shape.width) * 0.5);
}

// Stored waypoint heights sit below the centre of the rendered tube.
export function getOpeningElevations(
  shape: GateShape | LadderShape | DiveGateShape
) {
  if (shape.kind === "gate") {
    const center = getGateRouteElevation(shape);
    return [toGeneratedRouteWaypointElevation(center || shape.height / 2)];
  }
  if (shape.kind === "divegate") {
    const variant = getDiveGateVisualSpec(shape)?.variant;
    const center =
      variant === "arch" || variant === "launch"
        ? getDiveGateRouteElevation(shape)
        : (shape.elevation ?? 3);
    return [toGeneratedRouteWaypointElevation(center)];
  }
  const visual = getLadderVisualSpec(shape);
  if (visual?.variant === "panel-frame") {
    const layout = getPanelFrameLadderLayout(shape, visual);
    return layout.sections.map((section) =>
      toGeneratedRouteWaypointElevation(layout.baseY + section.openingMidY)
    );
  }
  const count = Math.max(1, Math.round(shape.rungs));
  return Array.from({ length: count }, (_, index) =>
    toGeneratedRouteWaypointElevation(
      (shape.elevation ?? 0) + ((index + 0.5) * shape.height) / count
    )
  );
}

function getRouteHeadingDeg(shape: Shape): number {
  return (
    shape.rotation +
    getShapeOrientationBaseOffset(shape.kind, "canvasGuide") +
    (shape.frontOffsetDeg ?? 0) +
    180
  );
}

function getRouteMarkerOffsetHeadingDeg(shape: Shape): number {
  return (
    shape.rotation +
    getShapeOrientationBaseOffset(shape.kind, "canvasGuide") +
    (shape.frontOffsetDeg ?? 0) +
    180
  );
}

function getGateApproachDistance(shape: Shape): number {
  const gate = shape as GateShape;
  return Math.max(2, gate.width * 0.8);
}

function getTowerApproachDistance(shape: Shape): number {
  const tower = shape as TowerShape;
  return Math.max(2.5, tower.width * 0.75);
}

function getLadderApproachDistance(shape: Shape): number {
  const ladder = shape as LadderShape;
  return Math.max(2.5, ladder.width * 0.75);
}

function getDiveGateApproachDistance(shape: Shape): number {
  const diveGate = shape as DiveGateShape;
  return Math.max(3, diveGate.width * 0.75);
}

function getFlagClearanceDistance(shape: Shape): number {
  const flag = shape as FlagShape;
  return Math.max(1, (flag.radius ?? 0.25) + 0.8);
}

export function isOutdoorContext(shape: Shape) {
  return (
    shape.kind === "tree" ||
    shape.kind === "hedge" ||
    (shape.kind === "barrier" && isSiteFence(shape))
  );
}

// Keep course details and their touch targets above authored surroundings.
export function surroundingsFirst(shapes: readonly Shape[]) {
  if (!shapes.some(isOutdoorContext)) return shapes;
  const site: Shape[] = [],
    course: Shape[] = [];
  for (const shape of shapes)
    (isOutdoorContext(shape) ? site : course).push(shape);
  return site.concat(course);
}
function plantAdapter(
  kind: "tree" | "hedge",
  label: string,
  defaultCatalogEntryId: TrackElementCatalogId
): TrackItemAdapter {
  return {
    kind,
    label,
    tool: { id: kind, label, defaultCatalogEntryId, catalogPlacement: true },
    orientation: {},
    rotateHandle3d: true,
    generatedRoute: { traversal: "none" },
    mobileTouchTargetMinScreenPx: 44,
    getSetupProfile: (_, t) => getNoSetupProfile(t),
  };
}
function gymAdapter(
  kind: "gymbench" | "vaultingbox",
  label: string,
  defaultCatalogEntryId: TrackElementCatalogId
): TrackItemAdapter {
  return {
    kind,
    label,
    inventory: true,
    tool: { id: kind, label, defaultCatalogEntryId, catalogPlacement: true },
    orientation: {},
    numberedObstacle: false,
    setupHardObstacle: false,
    rotateHandle3d: true,
    generatedRoute: { traversal: "none" },
    mobileTouchTargetMinScreenPx: 44,
    routeToleranceWidthFactor: 0,
    getSetupProfile: (_shape, t) => ({
      priority: 4,
      prepMinutes: 1,
      placeMinutes: 2,
      note: t("obstacleNotes.gymEquipment"),
      complexity: "standard",
    }),
  };
}

export const trackItemAdapters = [
  {
    kind: "gate",
    label: "Gate",
    inventory: true,
    tool: {
      id: "gate",
      label: "Gate",
      shortcut: "G",
      defaultCatalogEntryId: TRACKDRAW_GATE_ELEMENT_ID,
      catalogPlacement: true,
    },
    orientation: { facing: 0, canvasGuide: 90, previewGuide: 0 },
    frontBack: true,
    numberedObstacle: true,
    timingMarker: true,
    setupHardObstacle: true,
    rotateHandle3d: true,
    generatedRoute: {
      traversal: "through",
      getAnchor: getGateRouteAnchor,
      getHeadingDeg: getRouteHeadingDeg,
      getApproachDistance: getGateApproachDistance,
    },
    canvasRenderRotationOffsetDeg: 180,
    mobileTouchTargetMinScreenPx: 44,
    routeToleranceWidthFactor: 0.42,
    getSetupProfile: (_shape, t) => ({
      priority: 3,
      prepMinutes: 1,
      placeMinutes: 2,
      note: t("obstacleNotes.gate"),
      complexity: "standard" as const,
    }),
  },
  {
    kind: "tower",
    label: "Tower",
    tool: {
      id: "tower",
      label: "Tower",
      shortcut: "T",
      defaultCatalogEntryId: TRACKDRAW_TOWER_ELEMENT_ID,
      catalogPlacement: true,
    },
    orientation: { facing: 0, canvasGuide: 90, previewGuide: 0 },
    frontBack: true,
    numberedObstacle: true,
    setupHardObstacle: true,
    rotateHandle3d: true,
    generatedRoute: {
      traversal: "through",
      getAnchor: getTowerRouteAnchor,
      getHeadingDeg: getRouteHeadingDeg,
      getApproachDistance: getTowerApproachDistance,
    },
    canvasRenderRotationOffsetDeg: 180,
    mobileTouchTargetMinScreenPx: 44,
    routeToleranceWidthFactor: 0.42,
    getSetupProfile: (shape, t) => {
      const s = shape as TowerShape;
      const levelCount = Math.max(1, Math.min(4, Math.round(s.levels ?? 1)));
      const elevationFactor = Math.max(0, Math.round(s.elevation ?? 0));
      return {
        priority: 2,
        prepMinutes: 4 + levelCount,
        placeMinutes: 6 + levelCount + elevationFactor,
        note: t("obstacleNotes.tower"),
        complexity: "heavy" as const,
      };
    },
  },
  {
    kind: "flag",
    label: "Flag",
    inventory: true,
    tool: {
      id: "flag",
      label: "Flag",
      shortcut: "F",
      defaultCatalogEntryId: TRACKDRAW_FLAG_ELEMENT_ID,
      catalogPlacement: true,
    },
    orientation: { facing: 0, canvasGuide: 0, previewGuide: -90 },
    rotateHandle3d: true,
    numberedObstacle: true,
    generatedRoute: {
      traversal: "marker",
      getAnchor: getFlagRouteAnchor,
      getHeadingDeg: getRouteMarkerOffsetHeadingDeg,
      getApproachDistance: getFlagClearanceDistance,
    },
    getSetupProfile: (_shape, t) => ({
      priority: 4,
      prepMinutes: 1,
      placeMinutes: 1,
      note: t("obstacleNotes.flag"),
      complexity: "light" as const,
    }),
  },
  {
    kind: "cone",
    label: "Cone",
    inventory: true,
    tool: {
      id: "cone",
      label: "Cone",
      shortcut: "C",
      defaultCatalogEntryId: TRACKDRAW_CONE_ELEMENT_ID,
    },
    orientation: { facing: 0, canvasGuide: -90, previewGuide: 0 },
    getSetupProfile: (_shape, t) => ({
      priority: 5,
      prepMinutes: 0,
      placeMinutes: 1,
      note: t("obstacleNotes.cone"),
      complexity: "light" as const,
    }),
  },
  {
    kind: "label",
    label: "Label",
    tool: {
      id: "label",
      label: "Label",
      shortcut: "L",
      defaultCatalogEntryId: TRACKDRAW_LABEL_ELEMENT_ID,
    },
    orientation: { facing: 0, canvasGuide: -90, previewGuide: 0 },
    getSetupProfile: (_shape, t) => getNoSetupProfile(t),
  },
  {
    kind: "polyline",
    label: "Race Line",
    tool: { id: "polyline", label: "Path", shortcut: "P" },
    orientation: { facing: 0, canvasGuide: -90, previewGuide: 0 },
    getSetupProfile: (_shape, t) => getNoSetupProfile(t),
  },
  {
    kind: "startfinish",
    label: "Start / Finish",
    inventory: true,
    tool: {
      id: "startfinish",
      label: "Start Pads",
      mobileLabel: "Start",
      shortcut: "S",
      defaultCatalogEntryId: TRACKDRAW_START_FINISH_ELEMENT_ID,
    },
    orientation: { facing: 0, canvasGuide: -90, previewGuide: 0 },
    frontBack: true,
    setupHardObstacle: true,
    getSetupProfile: (_shape, t) => ({
      priority: 0,
      prepMinutes: 2,
      placeMinutes: 3,
      note: t("obstacleNotes.startfinish"),
      complexity: "standard" as const,
    }),
  },
  {
    kind: "ladder",
    label: "Ladder",
    inventory: true,
    tool: {
      id: "ladder",
      label: "Ladder",
      shortcut: "R",
      defaultCatalogEntryId: TRACKDRAW_LADDER_ELEMENT_ID,
      catalogPlacement: true,
    },
    orientation: { facing: 0, canvasGuide: 90, previewGuide: 0 },
    frontBack: true,
    numberedObstacle: true,
    setupHardObstacle: true,
    rotateHandle3d: true,
    generatedRoute: {
      traversal: "through",
      getAnchor: getLadderRouteAnchor,
      getHeadingDeg: getRouteHeadingDeg,
      getApproachDistance: getLadderApproachDistance,
    },
    canvasRenderRotationOffsetDeg: 180,
    routeToleranceWidthFactor: 0.42,
    getSetupProfile: (shape, t) => {
      const s = shape as LadderShape;
      return {
        priority: 2,
        prepMinutes: 4 + Math.max(0, s.rungs - 3),
        placeMinutes: 7,
        note: t("obstacleNotes.ladder"),
        complexity: "heavy" as const,
      };
    },
  },
  {
    kind: "divegate",
    label: "Dive Gate",
    inventory: true,
    tool: {
      id: "divegate",
      label: "Dive Gate",
      mobileLabel: "Dive",
      shortcut: "D",
      defaultCatalogEntryId: TRACKDRAW_DIVE_GATE_ELEMENT_ID,
      catalogPlacement: true,
    },
    orientation: { facing: 90, canvasGuide: 90, previewGuide: 0 },
    frontBack: true,
    numberedObstacle: true,
    setupHardObstacle: true,
    rotateHandle3d: true,
    generatedRoute: {
      traversal: "through",
      getAnchor: getDiveGateRouteAnchor,
      getHeadingDeg: getRouteHeadingDeg,
      getApproachDistance: getDiveGateApproachDistance,
    },
    catalogPatch: { preserveDiveGateTopY: true },
    routeToleranceWidthFactor: 0.38,
    getSetupProfile: (shape, t) => {
      const s = shape as DiveGateShape;
      const elevationFactor = Math.max(0, (s.elevation ?? 3) - 2.5);
      const tiltFactor = (s.tilt ?? 0) > 20 ? 1 : 0;
      return {
        priority: 1,
        prepMinutes: 5 + tiltFactor,
        placeMinutes: 8 + Math.round(elevationFactor),
        note: t("obstacleNotes.divegate"),
        complexity: "heavy" as const,
      };
    },
  },
  {
    kind: "barrier",
    label: "Barrier",
    inventory: true,
    tool: {
      id: "barrier",
      label: "Barrier",
      mobileLabel: "Barrier",
      shortcut: "B",
      defaultCatalogEntryId: TRACKDRAW_BANNER_ELEMENT_ID,
      catalogPlacement: true,
    },
    orientation: { facing: 0, canvasGuide: 90, previewGuide: 0 },
    numberedObstacle: false,
    setupHardObstacle: false,
    rotateHandle3d: true,
    canvasRenderRotationOffsetDeg: 180,
    routeToleranceWidthFactor: 0,
    getSetupProfile: (_shape, t) => ({
      priority: 4,
      prepMinutes: 2,
      placeMinutes: 2,
      note: t("obstacleNotes.barrier"),
      complexity: "standard" as const,
    }),
  },
  {
    kind: "tunnel",
    label: "Tunnel",
    inventory: true,
    tool: {
      id: "tunnel",
      label: "Tunnel",
      defaultCatalogEntryId: TINY_WHOOP_TUNNEL_ELEMENT_ID,
      catalogPlacement: true,
    },
    orientation: { facing: 0, canvasGuide: 90, previewGuide: 0 },
    numberedObstacle: true,
    setupHardObstacle: true,
    rotateHandle3d: true,
    generatedRoute: {
      traversal: "through",
      getAnchor: getTunnelRouteAnchor,
      getHeadingDeg: getRouteHeadingDeg,
      getApproachDistance: getTunnelApproachDistance,
    },
    canvasRenderRotationOffsetDeg: 180,
    mobileTouchTargetMinScreenPx: 44,
    routeToleranceWidthFactor: 0.42,
    getSetupProfile: (_shape, t) => ({
      priority: 2,
      prepMinutes: 2,
      placeMinutes: 3,
      note: t("obstacleNotes.tunnel"),
      complexity: "standard" as const,
    }),
  },
  plantAdapter("tree", "Tree", TREE_ID),
  plantAdapter("hedge", "Hedge", HEDGE_ID),
  gymAdapter("gymbench", "Gym bench", GYM_BENCH_ID),
  gymAdapter("vaultingbox", "Vaulting box", VAULTING_BOX_ID),
] satisfies TrackItemAdapter[];

export const trackItemAdapterByKind = Object.fromEntries(
  trackItemAdapters.map((adapter) => [adapter.kind, adapter])
) as Record<ShapeKind, TrackItemAdapter>;

export function getTrackItemAdapter(kind: ShapeKind): TrackItemAdapter {
  return trackItemAdapterByKind[kind];
}

export function getTrackItemAdapterForShape(shape: Shape): TrackItemAdapter {
  return getTrackItemAdapter(shape.kind);
}

export function getShapeKindLabel(kind: ShapeKind, t: Translate): string {
  return t(`kindLabels.${kind}`);
}

export function getToolLabel(toolId: TrackItemToolId, t: Translate): string {
  return t(`toolLabels.${toolId}`);
}

export function getToolMobileLabel(
  toolId: TrackItemToolId,
  t: Translate
): string {
  const hasMobileLabel = Boolean(getTrackItemAdapter(toolId).tool?.mobileLabel);
  return hasMobileLabel
    ? t(`toolMobileLabels.${toolId}`)
    : getToolLabel(toolId, t);
}

export function getDefaultCatalogEntryId(
  kind: ShapeKind
): TrackElementCatalogId | undefined {
  return getTrackItemAdapter(kind).tool?.defaultCatalogEntryId;
}

export function getTrackItemToolConfigs(): TrackItemToolConfig[] {
  return trackItemAdapters
    .map((adapter): TrackItemAdapter["tool"] => adapter.tool)
    .filter((tool): tool is TrackItemToolConfig => Boolean(tool));
}

export function getCatalogPlacementToolConfigs(): CatalogPlacementToolConfig[] {
  return getTrackItemToolConfigs().filter(
    (tool): tool is CatalogPlacementToolConfig =>
      tool.catalogPlacement === true && Boolean(tool.defaultCatalogEntryId)
  );
}

export function hasFrontBackItemOrientation(shape: Shape): boolean {
  return getTrackItemAdapterForShape(shape).frontBack === true;
}

export function getShapeOrientationBaseOffset(
  kind: ShapeKind,
  surface: OrientationSurface
): number {
  return getTrackItemAdapter(kind).orientation[surface] ?? 0;
}

export function getShapeCanvasRenderRotationOffset(shape: Shape): number {
  return getTrackItemAdapterForShape(shape).canvasRenderRotationOffsetDeg ?? 0;
}

export function getMobileTouchTargetMinScreenPx(shape: Shape): number {
  return getTrackItemAdapterForShape(shape).mobileTouchTargetMinScreenPx ?? 32;
}

export function isNumberedTrackObstacle(shape: Shape): boolean {
  return (
    !(shape.kind === "flag" && shape.meta?.notOnRoute === true) &&
    getTrackItemAdapterForShape(shape).numberedObstacle === true
  );
}

export function isTimingMarkerTrackItem(shape: Shape): boolean {
  return getTrackItemAdapterForShape(shape).timingMarker === true;
}

export function isSetupHardObstacle(shape: Shape): boolean {
  return getTrackItemAdapterForShape(shape).setupHardObstacle === true;
}

export function has3dRotateHandle(
  shape: Shape
): shape is Exclude<
  Shape,
  { kind: "cone" | "polyline" | "startfinish" | "label" }
> {
  return getTrackItemAdapterForShape(shape).rotateHandle3d === true;
}

export function getObstacleRouteToleranceWidthFactor(shape: Shape): number {
  return getTrackItemAdapterForShape(shape).routeToleranceWidthFactor ?? 0;
}

export function getGeneratedRouteProfile(
  shape: Shape
): RouteGenerationProfile | null {
  const profile = getTrackItemAdapterForShape(shape).generatedRoute;
  return profile?.traversal === "none" ? null : (profile ?? null);
}

export function getCatalogPlacementToolIds(): CatalogPlacementToolId[] {
  return getCatalogPlacementToolConfigs().map((tool) => tool.id);
}

export function hasCatalogPlacement(kind: ShapeKind): boolean {
  return Boolean(getTrackItemAdapter(kind).tool?.defaultCatalogEntryId);
}

export function getInventoryKinds(): InventoryShapeKind[] {
  return trackItemAdapters
    .filter((adapter) => adapter.inventory === true)
    .map((adapter) => adapter.kind as InventoryShapeKind);
}
