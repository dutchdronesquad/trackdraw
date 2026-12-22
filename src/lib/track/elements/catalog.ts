import { SITE_FENCE_ID } from "../site-fence";
import { plantDefaults } from "../plants";
import { gymDefaults } from "@/lib/track/gym-equipment";
import { feetToMeters, type MeasurementUnitSystem } from "@/lib/track/units";
import type {
  BarrierVariant,
  PolylineShape,
  Shape,
  ShapeDraft,
} from "@/lib/types";

// TrackDraw generic elements
export const TRACKDRAW_GATE_ELEMENT_ID = "trackdraw-generic-gate";
export const TRACKDRAW_FLAG_ELEMENT_ID = "trackdraw-generic-flag";
export const TREE_ID = "trackdraw-tree";
export const HEDGE_ID = "trackdraw-hedge";

export const GYM_BENCH_ID = "trackdraw-gym-bench";
export const VAULTING_BOX_ID = "trackdraw-vaulting-box";
export const TRACKDRAW_CONE_ELEMENT_ID = "trackdraw-generic-cone";
export const TRACKDRAW_LABEL_ELEMENT_ID = "trackdraw-generic-label";
export const TRACKDRAW_START_FINISH_ELEMENT_ID =
  "trackdraw-generic-start-finish";
export const TRACKDRAW_LADDER_ELEMENT_ID = "trackdraw-generic-ladder";
export const TRACKDRAW_DIVE_GATE_ELEMENT_ID = "trackdraw-generic-dive-gate";
export const TRACKDRAW_TOWER_ELEMENT_ID = "trackdraw-generic-tower";
export const TRACKDRAW_BANNER_ELEMENT_ID = "trackdraw-generic-banner";
export const TRACKDRAW_FENCE_ELEMENT_ID = "trackdraw-generic-fence";
export const TRACKDRAW_NET_ELEMENT_ID = "trackdraw-generic-net";

// MultiGP elements
export const MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID = "multigp-standard-gate-5x5";
export const MULTIGP_CHAMPIONSHIP_GATE_7X6_ELEMENT_ID =
  "multigp-championship-gate-7x6";
export const MULTIGP_TOWER_5X5_ELEMENT_ID = "multigp-tower-5x5";
export const MULTIGP_TOWER_7X6_ELEMENT_ID = "multigp-tower-7x6";
export const MULTIGP_DOUBLE_GATE_TOWER_5X5_ELEMENT_ID =
  "multigp-double-gate-tower-5x5";
export const MULTIGP_DOUBLE_GATE_TOWER_7X6_ELEMENT_ID =
  "multigp-double-gate-tower-7x6";
export const MULTIGP_CORNER_FLAG_ELEMENT_ID = "multigp-corner-flag";
export const MULTIGP_STANDARD_LADDER_5X5_ELEMENT_ID =
  "multigp-standard-ladder-5x5";
export const MULTIGP_CHAMPIONSHIP_LADDER_7X6_ELEMENT_ID =
  "multigp-championship-ladder-7x6";
export const MULTIGP_TOPLESS_LADDER_7X6_ELEMENT_ID =
  "multigp-topless-ladder-7x6";
export const MULTIGP_DIVE_GATE_7X6_ELEMENT_ID = "multigp-dive-gate-7x6";
export const MULTIGP_LAUNCH_GATE_7X6_ELEMENT_ID = "multigp-launch-gate-7x6";
export const MULTIGP_HURDLE_ELEMENT_ID = "multigp-hurdle";

// RaceGOW elements
export const RACEGOW_GATE_ELEMENT_ID = "racegow-gate";

// Tiny Whoop practice frames
export const TINY_WHOOP_SQUARE_GATE_ELEMENT_ID = "tiny-whoop-square-gate";
export const TINY_WHOOP_HOOP_ELEMENT_ID = "tiny-whoop-hoop";
export const TINY_WHOOP_HEXAGON_GATE_ELEMENT_ID = "tiny-whoop-hexagon-gate";
export const TINY_WHOOP_TUNNEL_ELEMENT_ID = "tiny-whoop-tunnel";
export const TINY_WHOOP_ROUND_TUNNEL_ELEMENT_ID = "tiny-whoop-round-tunnel";
export const TINY_WHOOP_HEXAGON_TUNNEL_ELEMENT_ID = "tiny-whoop-hexagon-tunnel";

export type TrackElementCatalogId =
  // TrackDraw
  | typeof TRACKDRAW_GATE_ELEMENT_ID
  | typeof TRACKDRAW_FLAG_ELEMENT_ID
  | typeof TREE_ID
  | typeof HEDGE_ID
  | typeof SITE_FENCE_ID
  | typeof GYM_BENCH_ID
  | typeof VAULTING_BOX_ID
  | typeof TRACKDRAW_CONE_ELEMENT_ID
  | typeof TRACKDRAW_LABEL_ELEMENT_ID
  | typeof TRACKDRAW_START_FINISH_ELEMENT_ID
  | typeof TRACKDRAW_LADDER_ELEMENT_ID
  | typeof TRACKDRAW_DIVE_GATE_ELEMENT_ID
  | typeof TRACKDRAW_TOWER_ELEMENT_ID
  | typeof TRACKDRAW_BANNER_ELEMENT_ID
  | typeof TRACKDRAW_FENCE_ELEMENT_ID
  | typeof TRACKDRAW_NET_ELEMENT_ID
  // MultiGP
  | typeof MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID
  | typeof MULTIGP_CHAMPIONSHIP_GATE_7X6_ELEMENT_ID
  | typeof MULTIGP_TOWER_5X5_ELEMENT_ID
  | typeof MULTIGP_TOWER_7X6_ELEMENT_ID
  | typeof MULTIGP_DOUBLE_GATE_TOWER_5X5_ELEMENT_ID
  | typeof MULTIGP_DOUBLE_GATE_TOWER_7X6_ELEMENT_ID
  | typeof MULTIGP_CORNER_FLAG_ELEMENT_ID
  | typeof MULTIGP_STANDARD_LADDER_5X5_ELEMENT_ID
  | typeof MULTIGP_CHAMPIONSHIP_LADDER_7X6_ELEMENT_ID
  | typeof MULTIGP_TOPLESS_LADDER_7X6_ELEMENT_ID
  | typeof MULTIGP_DIVE_GATE_7X6_ELEMENT_ID
  | typeof MULTIGP_LAUNCH_GATE_7X6_ELEMENT_ID
  | typeof MULTIGP_HURDLE_ELEMENT_ID
  // RaceGOW
  | typeof RACEGOW_GATE_ELEMENT_ID
  // Tiny Whoop
  | typeof TINY_WHOOP_SQUARE_GATE_ELEMENT_ID
  | typeof TINY_WHOOP_HOOP_ELEMENT_ID
  | typeof TINY_WHOOP_HEXAGON_GATE_ELEMENT_ID
  | typeof TINY_WHOOP_TUNNEL_ELEMENT_ID
  | typeof TINY_WHOOP_ROUND_TUNNEL_ELEMENT_ID
  | typeof TINY_WHOOP_HEXAGON_TUNNEL_ELEMENT_ID;

type PlaceableCatalogShape = Exclude<Shape, PolylineShape>;
export type TrackElementShapeDraft = ShapeDraft<PlaceableCatalogShape>;
export type GateTrackElementCatalogEntry = TrackElementCatalogEntry & {
  kind: "gate";
};

export interface TrackElementDimensions {
  widthMeters?: number;
  heightMeters?: number;
  radiusMeters?: number;
  sizeMeters?: number;
  depthMeters?: number;
  lengthMeters?: number;
  display: {
    unitSystem: MeasurementUnitSystem;
    label: string;
  };
}

export interface TrackElementSource {
  label: string;
  url: string;
}

export interface GatePanelVisualSpec {
  widthMeters: number;
  color: string;
}

export interface GateTopPanelVisualSpec {
  heightMeters: number;
  color: string;
}

export interface GateFrameVisualSpec {
  placement: "outer" | "opening";
  material: "pvc" | "tube";
  color: string;
  diameterMeters: number;
}

export type TexturePanelEdge = "top" | "right" | "bottom" | "left";

export interface TextureOrientationSpec {
  textureTopEdgeFaces?: TexturePanelEdge;
  flipX?: boolean;
  flipY?: boolean;
}

export interface PanelTexturePlacementSpec<TSource extends string> {
  source: TSource;
  orientation?: TextureOrientationSpec;
}

export interface GatePanelTextureVisualSpec {
  left: string;
  right: string;
  top?: string;
  placement?: {
    left?: PanelTexturePlacementSpec<"left" | "right" | "top">;
    right?: PanelTexturePlacementSpec<"left" | "right" | "top">;
    top?: PanelTexturePlacementSpec<"left" | "right" | "top">;
    bottom?: PanelTexturePlacementSpec<"left" | "right" | "top">;
  };
}

export interface FrameOnlyGateVisualSpec {
  kind: "gate";
  variant: "frame-only";
  frame: GateFrameVisualSpec;
}

export interface PanelFrameGateVisualSpec {
  kind: "gate";
  variant: "panel-frame";
  panels: {
    left: GatePanelVisualSpec;
    right: GatePanelVisualSpec;
    top: GateTopPanelVisualSpec;
  };
  frame: GateFrameVisualSpec;
  textures: GatePanelTextureVisualSpec;
}

export interface PvcSetGateFittingVisualSpec {
  color: string;
  /** Distance from a fitting's centre to the face of its socket. */
  centerToFaceMeters: number;
  /** Socket sleeve radius relative to the pipe radius. */
  sleeveRadiusFactor: number;
}

export interface PvcSetGateVisualSpec {
  kind: "gate";
  variant: "pvc-set";
  frame: GateFrameVisualSpec;
  fittings: PvcSetGateFittingVisualSpec;
}

export type GateVisualSpec =
  FrameOnlyGateVisualSpec | PanelFrameGateVisualSpec | PvcSetGateVisualSpec;

export interface CornerMarkerFlagVisualSpec {
  kind: "flag";
  variant: "corner-marker";
  poleColor: string;
  textures: {
    front: string;
    back: string;
  };
}

export type FlagVisualSpec = CornerMarkerFlagVisualSpec;

export interface PanelFrameLadderVisualSpec {
  kind: "ladder";
  variant: "panel-frame";
  panels: {
    left: GatePanelVisualSpec;
    right: GatePanelVisualSpec;
    top: GateTopPanelVisualSpec;
  };
  frame: GateFrameVisualSpec;
  textures: GatePanelTextureVisualSpec;
  topPanelPlacement?: "all" | "lower-sections";
}

export type LadderVisualSpec = PanelFrameLadderVisualSpec;

export interface PanelFrameTowerVisualSpec {
  kind: "tower";
  variant: "panel-frame";
  panels: {
    left: GatePanelVisualSpec;
    right: GatePanelVisualSpec;
    top: GateTopPanelVisualSpec;
  };
  frame: GateFrameVisualSpec;
  textures: GatePanelTextureVisualSpec;
}

export type TowerVisualSpec = PanelFrameTowerVisualSpec;

export interface ArchDiveGateVisualSpec {
  kind: "divegate";
  variant: "arch";
  frame: GateFrameVisualSpec;
  banner: {
    color: string;
    sideTexture: string;
    topTexture: string;
    placement?: {
      left?: PanelTexturePlacementSpec<"side" | "top">;
      right?: PanelTexturePlacementSpec<"side" | "top">;
      top?: PanelTexturePlacementSpec<"side" | "top">;
      bottom?: PanelTexturePlacementSpec<"side" | "top">;
    };
  };
}

export interface LaunchGateVisualSpec {
  kind: "divegate";
  variant: "launch";
  frame: GateFrameVisualSpec;
  banner: {
    color: string;
    sideTexture: string;
    topTexture: string;
    placement?: {
      front?: PanelTexturePlacementSpec<"side" | "top">;
      rear?: PanelTexturePlacementSpec<"side" | "top">;
      left?: PanelTexturePlacementSpec<"side" | "top">;
      right?: PanelTexturePlacementSpec<"side" | "top">;
    };
  };
}

export type DiveGateVisualSpec = ArchDiveGateVisualSpec | LaunchGateVisualSpec;

export interface BannerBarrierVisualSpec {
  kind: "barrier";
  variant: "banner";
  panel: {
    color: string;
    texture: string;
  };
}

export type BarrierVisualSpec = BannerBarrierVisualSpec;

export type TrackElementVisualSpec =
  | GateVisualSpec
  | FlagVisualSpec
  | LadderVisualSpec
  | TowerVisualSpec
  | DiveGateVisualSpec
  | BarrierVisualSpec;

/** Catalog icon ids. Each one names a physical shape, so variants of a type can differ. */
export const trackElementIconIds = [
  "gate",
  "gate-square",
  "gate-hoop",
  "gate-hexagon",
  "ladder",
  "ladder-topless",
  "tower",
  "tower-double",
  "divegate",
  "divegate-arch",
  "divegate-launch",
  "barrier",
  "barrier-hurdle",
  "barrier-fence",
  "barrier-net",
  "tunnel",
  "tunnel-round",
  "tunnel-hexagon",
  "flag",
  "tree",
  "hedge",
  "gymbench",
  "vaultingbox",
  "cone",
  "startfinish",
  "label",
] as const;

export type TrackElementIconId = (typeof trackElementIconIds)[number];

export interface TrackElementCatalogEntry {
  id: TrackElementCatalogId;
  name: string;
  organization?: string;
  kind: PlaceableCatalogShape["kind"];
  official?: boolean;
  editable?: {
    color?: boolean;
    dimensions?: boolean;
  };
  dimensions: TrackElementDimensions;
  defaultShape: TrackElementShapeDraft;
  tags: string[];
  sources?: TrackElementSource[];
  render2d?: {
    icon?: TrackElementIconId;
  };
  render3d?: {
    modelHint?: string;
  };
  visual?: TrackElementVisualSpec;
  elevationMinMeters?: number;
  elevationMaxMeters?: number;
  exportHints?: {
    simulatorFriendly?: boolean;
  };
}

export interface TrackElementCatalogIdentity {
  version: 1;
  elementId: TrackElementCatalogId;
  assignedKind: PlaceableCatalogShape["kind"];
  official: boolean;
  snapshot: {
    name: string;
    organization?: string;
    dimensionsLabel: string;
  };
}

export type TrackElementCatalogTranslate = (
  key: string,
  values?: Record<string, string | number | Date>
) => string;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPlaceableCatalogShapeKind(
  value: unknown
): value is PlaceableCatalogShape["kind"] {
  return (
    value === "gate" ||
    value === "tower" ||
    value === "flag" ||
    value === "tree" ||
    value === "hedge" ||
    value === "gymbench" ||
    value === "vaultingbox" ||
    value === "cone" ||
    value === "label" ||
    value === "startfinish" ||
    value === "ladder" ||
    value === "divegate" ||
    value === "barrier" ||
    value === "tunnel"
  );
}

function isTrackElementCatalogIdentity(
  value: unknown
): value is TrackElementCatalogIdentity {
  if (!isRecord(value)) return false;
  if (value.version !== 1) return false;
  if (typeof value.elementId !== "string") return false;
  if (!getTrackElementCatalogEntry(value.elementId)) return false;
  if (!isPlaceableCatalogShapeKind(value.assignedKind)) return false;
  if (typeof value.official !== "boolean") return false;
  if (!isRecord(value.snapshot)) return false;
  if (typeof value.snapshot.name !== "string") return false;
  if (
    "organization" in value.snapshot &&
    typeof value.snapshot.organization !== "string"
  ) {
    return false;
  }
  return typeof value.snapshot.dimensionsLabel === "string";
}

const frameOnlyGateDefaults = {
  kind: "gate",
  x: 0,
  y: 0,
  rotation: 0,
  width: 2,
  height: 2,
  thick: 0.2,
  color: "#3b82f6",
} satisfies TrackElementShapeDraft;

const flagDefaults = {
  kind: "flag",
  x: 0,
  y: 0,
  rotation: 0,
  radius: 0.25,
  poleHeight: 3.5,
  color: "#a855f7",
} satisfies TrackElementShapeDraft;

const frameOnlyGateVisual = {
  kind: "gate",
  variant: "frame-only",
  frame: {
    placement: "opening",
    material: "tube",
    color: frameOnlyGateDefaults.color,
    diameterMeters: frameOnlyGateDefaults.thick,
  },
} satisfies GateVisualSpec;

const panelFrameGateVisual = {
  kind: "gate",
  variant: "panel-frame",
  panels: {
    left: { widthMeters: feetToMeters(1), color: "#f8fafc" },
    right: { widthMeters: feetToMeters(1), color: "#f8fafc" },
    top: { heightMeters: feetToMeters(1), color: "#202e5d" },
  },
  frame: {
    placement: "outer",
    material: "pvc",
    color: "#f8fafc",
    diameterMeters: 0.055,
  },
  textures: {
    left: "https://assets.trackdraw.app/multigp/MultiGP-2017-Airgate-left-panel-regular-50-percent.webp",
    right:
      "https://assets.trackdraw.app/multigp/MultiGP-2017-Airgate-right-panel-regular-50-percent.webp",
    top: "https://assets.trackdraw.app/multigp/MultiGP-2017-Airgate-top-regular-50-percent.webp",
    placement: {
      left: { source: "left", orientation: { textureTopEdgeFaces: "top" } },
      right: { source: "right", orientation: { textureTopEdgeFaces: "top" } },
      top: { source: "top", orientation: { textureTopEdgeFaces: "top" } },
      bottom: { source: "top", orientation: { textureTopEdgeFaces: "top" } },
    },
  },
} satisfies GateVisualSpec;

const panelFrameChampionshipGateVisual = {
  ...panelFrameGateVisual,
  panels: {
    left: { widthMeters: feetToMeters(1.5), color: "#f8fafc" },
    right: { widthMeters: feetToMeters(1.5), color: "#f8fafc" },
    top: { heightMeters: feetToMeters(2), color: "#202e5d" },
  },
  textures: {
    left: "https://assets.trackdraw.app/multigp/large-side-panel-multigp.webp",
    right: "https://assets.trackdraw.app/multigp/large-side-panel-multigp.webp",
    top: "https://assets.trackdraw.app/multigp/large-top-multigp.webp",
    placement: {
      left: { source: "left", orientation: { textureTopEdgeFaces: "top" } },
      right: {
        source: "left",
        orientation: { textureTopEdgeFaces: "bottom" },
      },
      top: { source: "top", orientation: { textureTopEdgeFaces: "top" } },
    },
  },
} satisfies GateVisualSpec;

/** RaceGOW minimum gate size (24 in, centre to centre). */
export const RACEGOW_GATE_SIZE_METERS = 0.6096;
// RaceGOW publishes the gate size but not the pipe. 1/2 in schedule 40 PVC
// (0.840 in = 21.3 mm outer diameter) is the common build and is used here as
// a sensible default, not an official number. The fitting centre-to-face
// distance matches typical 1/2 in slip fittings.
const RACEGOW_PVC_DIAMETER_METERS = 0.0213;
const RACEGOW_PVC_COLOR = "#f1f5f9";

const pvcSetGateVisual = {
  kind: "gate",
  variant: "pvc-set",
  frame: {
    placement: "opening",
    material: "pvc",
    color: RACEGOW_PVC_COLOR,
    diameterMeters: RACEGOW_PVC_DIAMETER_METERS,
  },
  fittings: {
    color: "#dfe4ea",
    centerToFaceMeters: 0.0286,
    sleeveRadiusFactor: 1.55,
  },
} satisfies GateVisualSpec;

/**
 * Tiny Whoop practice frames stand on the floor as one closed frame. These are
 * editable practice defaults, not an organization's official sizes.
 */
const TINY_WHOOP_ORGANIZATION = "Tiny Whoop";
const TINY_WHOOP_FRAME_THICKNESS_METERS = 0.03;
const TINY_WHOOP_FRAME_ELEVATION_METERS = 0.15;
const tinyWhoopFrameGateDefaults = {
  ...frameOnlyGateDefaults,
  thick: TINY_WHOOP_FRAME_THICKNESS_METERS,
  elevation: TINY_WHOOP_FRAME_ELEVATION_METERS,
} satisfies TrackElementShapeDraft;
const tinyWhoopSources = [
  {
    label: "MultiGP Tiny Whoop UTT layout",
    url: "https://www.multigp.com/wp-content/uploads/2017/12/MultiGP-universal-time-trial-7-tiny-whutt.pdf",
  },
  {
    label: "BETAFPV racing hoop",
    url: "https://betafpv.com/products/racing-circle-gate-4-pcs",
  },
  {
    label: "iFlight modular Tiny Whoop gates",
    url: "https://iflight-rc.eu/en/products/3d-printed-tiny-whoop-gates-with-optional-led-lighting",
  },
] satisfies TrackElementSource[];

/** Tiny Whoop tunnels lie on the floor; 60 x 60 cm by 100 cm long to start. */
const tinyWhoopTunnelDefaults = {
  kind: "tunnel",
  x: 0,
  y: 0,
  rotation: 0,
  width: 0.6,
  height: 0.6,
  length: 1,
  thick: 0.02,
  color: "#65a30d",
} satisfies TrackElementShapeDraft;

const panelFrameTowerVisual = {
  kind: "tower",
  variant: "panel-frame",
  panels: panelFrameGateVisual.panels,
  frame: panelFrameGateVisual.frame,
  textures: panelFrameGateVisual.textures,
} satisfies TowerVisualSpec;

const panelFrameChampionshipTowerVisual = {
  kind: "tower",
  variant: "panel-frame",
  panels: panelFrameChampionshipGateVisual.panels,
  frame: panelFrameChampionshipGateVisual.frame,
  textures: {
    ...panelFrameChampionshipGateVisual.textures,
    placement: {
      left: { source: "left", orientation: { textureTopEdgeFaces: "top" } },
      right: {
        source: "left",
        orientation: { textureTopEdgeFaces: "bottom" },
      },
      top: { source: "top", orientation: { textureTopEdgeFaces: "top" } },
      bottom: { source: "top", orientation: { textureTopEdgeFaces: "top" } },
    },
  },
} satisfies TowerVisualSpec;

export const trackElementCatalog = [
  {
    id: TRACKDRAW_GATE_ELEMENT_ID,
    name: "TrackDraw Gate",
    organization: "TrackDraw",
    kind: "gate",
    dimensions: {
      widthMeters: frameOnlyGateDefaults.width,
      heightMeters: frameOnlyGateDefaults.height,
      display: { unitSystem: "metric", label: "2 x 2 m" },
    },
    defaultShape: frameOnlyGateDefaults,
    tags: ["race", "practice"],
    render2d: { icon: "gate" },
    render3d: { modelHint: "gate-frame" },
    visual: frameOnlyGateVisual,
    exportHints: { simulatorFriendly: true },
  },
  {
    id: MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID,
    name: "MultiGP Standard Gate 5x5",
    organization: "MultiGP",
    kind: "gate",
    official: true,
    editable: { color: false, dimensions: false },
    dimensions: {
      widthMeters: feetToMeters(5),
      heightMeters: feetToMeters(5),
      display: { unitSystem: "imperial", label: "5 ft x 5 ft" },
    },
    defaultShape: {
      ...frameOnlyGateDefaults,
      width: feetToMeters(5),
      height: feetToMeters(5),
    },
    tags: ["race", "practice", "multigp"],
    sources: [
      {
        label: "MultiGP Standard Gate 5x5",
        url: "https://shop.multigp.com/product/standard-multigp-gate-5x5/",
      },
    ],
    render2d: { icon: "gate" },
    render3d: { modelHint: "gate-frame" },
    visual: panelFrameGateVisual,
    exportHints: { simulatorFriendly: true },
  },
  {
    id: MULTIGP_CHAMPIONSHIP_GATE_7X6_ELEMENT_ID,
    name: "MultiGP Championship Gate 7x6",
    organization: "MultiGP",
    kind: "gate",
    official: true,
    editable: { color: false, dimensions: false },
    dimensions: {
      widthMeters: feetToMeters(7),
      heightMeters: feetToMeters(6),
      display: { unitSystem: "imperial", label: "7 ft x 6 ft" },
    },
    defaultShape: {
      ...frameOnlyGateDefaults,
      width: feetToMeters(7),
      height: feetToMeters(6),
    },
    tags: ["championship", "race", "multigp"],
    sources: [
      {
        label: "MultiGP Drone Race Course Obstacles",
        url: "https://www.multigp.com/multigp-drone-race-course-obstacles/",
      },
    ],
    render2d: { icon: "gate" },
    render3d: { modelHint: "gate-frame" },
    visual: panelFrameChampionshipGateVisual,
    exportHints: { simulatorFriendly: true },
  },
  {
    id: RACEGOW_GATE_ELEMENT_ID,
    name: "RaceGOW Gate",
    organization: "RaceGOW",
    kind: "gate",
    official: true,
    // RaceGOW sets a 24 in minimum and allows larger gates as long as every
    // gate on the track is the same size, so the size stays editable.
    editable: { color: true, dimensions: true },
    dimensions: {
      widthMeters: RACEGOW_GATE_SIZE_METERS,
      heightMeters: RACEGOW_GATE_SIZE_METERS,
      display: { unitSystem: "imperial", label: "24 in x 24 in" },
    },
    defaultShape: {
      ...frameOnlyGateDefaults,
      width: RACEGOW_GATE_SIZE_METERS,
      height: RACEGOW_GATE_SIZE_METERS,
      thick: RACEGOW_PVC_DIAMETER_METERS,
      color: RACEGOW_PVC_COLOR,
    },
    tags: ["race", "practice", "racegow", "whoop"],
    sources: [
      {
        label: "RaceGOW Basic Concept",
        url: "https://docs.google.com/document/d/1gVuj5Sy9m8SGn5isr9FQF6-FF4EzGyM9rJYqjwrTwJM/edit",
      },
      {
        label: "RaceGOW",
        url: "https://www.racegow.com/",
      },
    ],
    render2d: { icon: "gate" },
    render3d: { modelHint: "pvc-set-gate" },
    visual: pvcSetGateVisual,
    exportHints: { simulatorFriendly: false },
  },
  {
    id: TINY_WHOOP_SQUARE_GATE_ELEMENT_ID,
    name: "Tiny Whoop Square Gate",
    organization: TINY_WHOOP_ORGANIZATION,
    kind: "gate",
    editable: { color: true, dimensions: true },
    dimensions: {
      widthMeters: 0.5,
      heightMeters: 0.5,
      display: { unitSystem: "metric", label: "50 x 50 cm" },
    },
    defaultShape: {
      ...tinyWhoopFrameGateDefaults,
      frameProfile: "rectangle",
      width: 0.5,
      height: 0.5,
    },
    tags: ["practice", "whoop", "indoor", "frame"],
    sources: tinyWhoopSources,
    render2d: { icon: "gate-square" },
    render3d: { modelHint: "closed-frame-gate" },
    exportHints: { simulatorFriendly: false },
  },
  {
    id: TINY_WHOOP_HOOP_ELEMENT_ID,
    name: "Tiny Whoop Hoop",
    organization: TINY_WHOOP_ORGANIZATION,
    kind: "gate",
    editable: { color: true, dimensions: true },
    dimensions: {
      widthMeters: 0.5,
      heightMeters: 0.5,
      display: { unitSystem: "metric", label: "Ø 50 cm" },
    },
    defaultShape: {
      ...tinyWhoopFrameGateDefaults,
      frameProfile: "hoop",
      width: 0.5,
      height: 0.5,
    },
    tags: ["practice", "whoop", "indoor", "frame", "hoop"],
    sources: [tinyWhoopSources[1], tinyWhoopSources[0], tinyWhoopSources[2]],
    render2d: { icon: "gate-hoop" },
    render3d: { modelHint: "closed-frame-gate" },
    exportHints: { simulatorFriendly: false },
  },
  {
    id: TINY_WHOOP_HEXAGON_GATE_ELEMENT_ID,
    name: "Tiny Whoop Hexagon Gate",
    organization: TINY_WHOOP_ORGANIZATION,
    kind: "gate",
    editable: { color: true, dimensions: true },
    dimensions: {
      widthMeters: 0.6,
      heightMeters: 0.6,
      display: { unitSystem: "metric", label: "60 cm across flats" },
    },
    defaultShape: {
      ...tinyWhoopFrameGateDefaults,
      frameProfile: "hexagon",
      width: 0.6,
      height: 0.6,
    },
    tags: ["practice", "whoop", "indoor", "frame", "hexagon"],
    sources: [tinyWhoopSources[2], tinyWhoopSources[0], tinyWhoopSources[1]],
    render2d: { icon: "gate-hexagon" },
    render3d: { modelHint: "closed-frame-gate" },
    exportHints: { simulatorFriendly: false },
  },
  {
    id: TINY_WHOOP_TUNNEL_ELEMENT_ID,
    name: "Tiny Whoop Tunnel",
    organization: TINY_WHOOP_ORGANIZATION,
    kind: "tunnel",
    editable: { color: true, dimensions: true },
    dimensions: {
      widthMeters: 0.6,
      heightMeters: 0.6,
      lengthMeters: 1,
      display: { unitSystem: "metric", label: "60 x 60 cm, 100 cm long" },
    },
    defaultShape: { ...tinyWhoopTunnelDefaults, profile: "rectangle" },
    tags: ["practice", "whoop", "indoor", "tunnel"],
    sources: tinyWhoopSources,
    render2d: { icon: "tunnel" },
    render3d: { modelHint: "tunnel" },
    exportHints: { simulatorFriendly: false },
  },
  {
    id: TINY_WHOOP_ROUND_TUNNEL_ELEMENT_ID,
    name: "Tiny Whoop Round Tunnel",
    organization: TINY_WHOOP_ORGANIZATION,
    kind: "tunnel",
    editable: { color: true, dimensions: true },
    dimensions: {
      widthMeters: 0.6,
      heightMeters: 0.6,
      lengthMeters: 1,
      display: { unitSystem: "metric", label: "Ø 60 cm, 100 cm long" },
    },
    defaultShape: { ...tinyWhoopTunnelDefaults, profile: "round" },
    tags: ["practice", "whoop", "indoor", "tunnel", "round"],
    sources: tinyWhoopSources,
    render2d: { icon: "tunnel-round" },
    render3d: { modelHint: "tunnel" },
    exportHints: { simulatorFriendly: false },
  },
  {
    id: TINY_WHOOP_HEXAGON_TUNNEL_ELEMENT_ID,
    name: "Tiny Whoop Hexagon Tunnel",
    organization: TINY_WHOOP_ORGANIZATION,
    kind: "tunnel",
    editable: { color: true, dimensions: true },
    dimensions: {
      widthMeters: 0.6,
      heightMeters: 0.6,
      lengthMeters: 1,
      display: {
        unitSystem: "metric",
        label: "60 cm across flats, 100 cm long",
      },
    },
    defaultShape: { ...tinyWhoopTunnelDefaults, profile: "hexagon" },
    tags: ["practice", "whoop", "indoor", "tunnel", "hexagon"],
    sources: tinyWhoopSources,
    render2d: { icon: "tunnel-hexagon" },
    render3d: { modelHint: "tunnel" },
    exportHints: { simulatorFriendly: false },
  },
  {
    id: TRACKDRAW_TOWER_ELEMENT_ID,
    name: "TrackDraw Tower",
    organization: "TrackDraw",
    kind: "tower",
    dimensions: {
      widthMeters: 2,
      heightMeters: 2,
      display: { unitSystem: "metric", label: "2 x 2 m, elevated" },
    },
    defaultShape: {
      kind: "tower",
      x: 0,
      y: 0,
      rotation: 0,
      width: 2,
      height: 2,
      levels: 1,
      elevation: 1.5,
      thick: 0.2,
      color: "#38bdf8",
    } satisfies TrackElementShapeDraft,
    tags: ["technical", "practice", "tower"],
    render2d: { icon: "tower" },
    render3d: { modelHint: "tower" },
    elevationMinMeters: 1.5,
    elevationMaxMeters: 4,
    exportHints: { simulatorFriendly: true },
  },
  {
    id: MULTIGP_TOWER_5X5_ELEMENT_ID,
    name: "MultiGP Tower 5x5",
    organization: "MultiGP",
    kind: "tower",
    official: true,
    editable: { color: false, dimensions: false },
    dimensions: {
      widthMeters: feetToMeters(5),
      heightMeters: feetToMeters(5),
      display: {
        unitSystem: "imperial",
        label: "5 ft x 5 ft, elevated 5 ft",
      },
    },
    defaultShape: {
      kind: "tower",
      x: 0,
      y: 0,
      rotation: 0,
      width: feetToMeters(5),
      height: feetToMeters(5),
      levels: 1,
      elevation: feetToMeters(5),
      thick: 0.055,
      color: "#f8fafc",
    } satisfies TrackElementShapeDraft,
    tags: ["race", "technical", "multigp", "tower"],
    sources: [
      {
        label: "MultiGP Drone Race Course Obstacles",
        url: "https://www.multigp.com/multigp-drone-race-course-obstacles/",
      },
    ],
    render2d: { icon: "tower" },
    render3d: { modelHint: "tower" },
    visual: panelFrameTowerVisual,
    exportHints: { simulatorFriendly: true },
  },
  {
    id: MULTIGP_TOWER_7X6_ELEMENT_ID,
    name: "MultiGP Tower 7x6",
    organization: "MultiGP",
    kind: "tower",
    official: true,
    editable: { color: false, dimensions: false },
    dimensions: {
      widthMeters: feetToMeters(7),
      heightMeters: feetToMeters(6),
      display: {
        unitSystem: "imperial",
        label: "7 ft x 6 ft, elevated 6 ft",
      },
    },
    defaultShape: {
      kind: "tower",
      x: 0,
      y: 0,
      rotation: 0,
      width: feetToMeters(7),
      height: feetToMeters(6),
      levels: 1,
      elevation: feetToMeters(6),
      thick: 0.055,
      color: "#f8fafc",
    } satisfies TrackElementShapeDraft,
    tags: ["championship", "race", "technical", "multigp", "tower"],
    sources: [
      {
        label: "MultiGP Drone Race Course Obstacles",
        url: "https://www.multigp.com/multigp-drone-race-course-obstacles/",
      },
    ],
    render2d: { icon: "tower" },
    render3d: { modelHint: "tower" },
    visual: panelFrameChampionshipTowerVisual,
    exportHints: { simulatorFriendly: true },
  },
  {
    id: MULTIGP_DOUBLE_GATE_TOWER_5X5_ELEMENT_ID,
    name: "MultiGP Double Gate Tower 5x5",
    organization: "MultiGP",
    kind: "tower",
    official: true,
    editable: { color: false, dimensions: false },
    dimensions: {
      widthMeters: feetToMeters(5),
      heightMeters: feetToMeters(10),
      display: {
        unitSystem: "imperial",
        label: "5 ft wide, 2 x 5 ft openings",
      },
    },
    defaultShape: {
      kind: "tower",
      x: 0,
      y: 0,
      rotation: 0,
      width: feetToMeters(5),
      height: feetToMeters(5),
      levels: 2,
      elevation: 0,
      thick: 0.055,
      color: "#f8fafc",
    } satisfies TrackElementShapeDraft,
    tags: ["race", "technical", "multigp", "tower"],
    sources: [
      {
        label: "MultiGP Drone Race Course Obstacles",
        url: "https://www.multigp.com/multigp-drone-race-course-obstacles/",
      },
    ],
    render2d: { icon: "tower-double" },
    render3d: { modelHint: "double-gate-tower" },
    visual: panelFrameTowerVisual,
    exportHints: { simulatorFriendly: true },
  },
  {
    id: MULTIGP_DOUBLE_GATE_TOWER_7X6_ELEMENT_ID,
    name: "MultiGP Double Gate Tower 7x6",
    organization: "MultiGP",
    kind: "tower",
    official: true,
    editable: { color: false, dimensions: false },
    dimensions: {
      widthMeters: feetToMeters(7),
      heightMeters: feetToMeters(12),
      display: {
        unitSystem: "imperial",
        label: "7 ft wide, 2 x 6 ft openings",
      },
    },
    defaultShape: {
      kind: "tower",
      x: 0,
      y: 0,
      rotation: 0,
      width: feetToMeters(7),
      height: feetToMeters(6),
      levels: 2,
      elevation: 0,
      thick: 0.055,
      color: "#f8fafc",
    } satisfies TrackElementShapeDraft,
    tags: ["championship", "race", "technical", "multigp", "tower"],
    sources: [
      {
        label: "MultiGP Drone Race Course Obstacles",
        url: "https://www.multigp.com/multigp-drone-race-course-obstacles/",
      },
    ],
    render2d: { icon: "tower-double" },
    render3d: { modelHint: "double-gate-tower" },
    visual: panelFrameChampionshipTowerVisual,
    exportHints: { simulatorFriendly: true },
  },
  {
    id: TRACKDRAW_FLAG_ELEMENT_ID,
    name: "TrackDraw Flag",
    organization: "TrackDraw",
    kind: "flag",
    dimensions: {
      radiusMeters: flagDefaults.radius,
      heightMeters: flagDefaults.poleHeight,
      display: { unitSystem: "metric", label: "0.25 m radius, 3.5 m pole" },
    },
    defaultShape: flagDefaults,
    tags: ["race", "practice"],
    render2d: { icon: "flag" },
    render3d: { modelHint: "flag-pole" },
    exportHints: { simulatorFriendly: true },
  },
  {
    id: MULTIGP_CORNER_FLAG_ELEMENT_ID,
    name: "MultiGP Corner Flag",
    organization: "MultiGP",
    kind: "flag",
    official: true,
    editable: { color: false, dimensions: false },
    dimensions: {
      radiusMeters: 0.2,
      heightMeters: feetToMeters(10),
      display: { unitSystem: "imperial", label: "10 ft" },
    },
    defaultShape: {
      ...flagDefaults,
      radius: 0.2,
      poleHeight: feetToMeters(10),
      color: "#b91c1c",
    } satisfies TrackElementShapeDraft,
    tags: ["race", "practice", "multigp", "marker"],
    sources: [
      {
        label: "MultiGP Drone Racing Flag",
        url: "https://shop.multigp.com/product/drone-racing-flag-fabric/",
      },
    ],
    render2d: { icon: "flag" },
    render3d: { modelHint: "flag-pole" },
    visual: {
      kind: "flag",
      variant: "corner-marker",
      poleColor: "#1c1c1c",
      textures: {
        front:
          "https://assets.trackdraw.app/multigp/feather-banners-cobranded-multigp.webp",
        back: "https://assets.trackdraw.app/multigp/feather-banners-cobranded-multigp-back-double-sided.webp",
      },
    } satisfies FlagVisualSpec,
    exportHints: { simulatorFriendly: true },
  },
  {
    id: TREE_ID,
    name: "TrackDraw Tree",
    organization: "TrackDraw",
    kind: "tree",
    editable: { color: true, dimensions: true },
    dimensions: {
      lengthMeters: 4,
      depthMeters: 4,
      heightMeters: 6,
      display: { unitSystem: "metric", label: "4 × 4 × 6 m" },
    },
    defaultShape: {
      kind: "tree",
      ...plantDefaults.tree,
      x: 0,
      y: 0,
      rotation: 0,
    },
    tags: ["outdoor", "landscape", "tree"],
    render2d: { icon: "tree" },
    render3d: { modelHint: "tree" },
    exportHints: { simulatorFriendly: false },
  },
  {
    id: HEDGE_ID,
    name: "TrackDraw Hedge",
    organization: "TrackDraw",
    kind: "hedge",
    editable: { color: true, dimensions: true },
    dimensions: {
      lengthMeters: 4,
      depthMeters: 0.8,
      heightMeters: 1.8,
      display: { unitSystem: "metric", label: "4 × 0.8 × 1.8 m" },
    },
    defaultShape: {
      kind: "hedge",
      ...plantDefaults.hedge,
      x: 0,
      y: 0,
      rotation: 0,
    },
    tags: ["outdoor", "landscape", "hedge"],
    render2d: { icon: "hedge" },
    render3d: { modelHint: "hedge" },
    exportHints: { simulatorFriendly: false },
  },
  {
    id: SITE_FENCE_ID,
    name: "TrackDraw Site fence",
    organization: "TrackDraw",
    kind: "barrier",
    dimensions: {
      widthMeters: 3,
      heightMeters: 1.2,
      display: { unitSystem: "metric", label: "3 × 1.2 m" },
    },
    defaultShape: {
      kind: "barrier",
      variant: "fence" as BarrierVariant,
      x: 0,
      y: 0,
      rotation: 0,
      width: 3,
      height: 1.2,
      color: "#94a3b8",
    },
    tags: ["outdoor", "existing", "fence"],
    render2d: { icon: "barrier-fence" },
    render3d: { modelHint: "barrier-fence" },
    exportHints: { simulatorFriendly: false },
  },
  {
    id: GYM_BENCH_ID,
    name: "TrackDraw Gym bench",
    organization: "TrackDraw",
    kind: "gymbench",
    editable: { color: true, dimensions: true },
    dimensions: {
      lengthMeters: gymDefaults.gymbench.length,
      depthMeters: gymDefaults.gymbench.depth,
      heightMeters: gymDefaults.gymbench.height,
      display: { unitSystem: "metric", label: "3 × 0.26 × 0.32 m" },
    },
    defaultShape: {
      kind: "gymbench",
      ...gymDefaults.gymbench,
      x: 0,
      y: 0,
      rotation: 0,
    },
    tags: ["gym", "indoor", "gym bench"],
    render2d: { icon: "gymbench" },
    render3d: { modelHint: "gymbench" },
    exportHints: { simulatorFriendly: false },
  },
  {
    id: VAULTING_BOX_ID,
    name: "TrackDraw Vaulting box",
    organization: "TrackDraw",
    kind: "vaultingbox",
    editable: { color: true, dimensions: true },
    dimensions: {
      lengthMeters: gymDefaults.vaultingbox.length,
      depthMeters: gymDefaults.vaultingbox.depth,
      heightMeters: gymDefaults.vaultingbox.height,
      display: { unitSystem: "metric", label: "1.47 × 0.74 × 1.1 m" },
    },
    defaultShape: {
      kind: "vaultingbox",
      ...gymDefaults.vaultingbox,
      x: 0,
      y: 0,
      rotation: 0,
    },
    tags: ["gym", "indoor", "vaulting box"],
    render2d: { icon: "vaultingbox" },
    render3d: { modelHint: "vaultingbox" },
    exportHints: { simulatorFriendly: false },
  },
  {
    id: TRACKDRAW_CONE_ELEMENT_ID,
    name: "TrackDraw Cone",
    organization: "TrackDraw",
    kind: "cone",
    dimensions: {
      radiusMeters: 0.2,
      display: { unitSystem: "metric", label: "0.2 m radius" },
    },
    defaultShape: {
      kind: "cone",
      x: 0,
      y: 0,
      rotation: 0,
      radius: 0.2,
      color: "#f97316",
    },
    tags: ["practice"],
    render2d: { icon: "cone" },
    render3d: { modelHint: "cone" },
    exportHints: { simulatorFriendly: true },
  },
  {
    id: TRACKDRAW_LABEL_ELEMENT_ID,
    name: "TrackDraw Label",
    organization: "TrackDraw",
    kind: "label",
    dimensions: {
      display: { unitSystem: "metric", label: "Text label" },
    },
    defaultShape: {
      kind: "label",
      x: 0,
      y: 0,
      rotation: 0,
      text: "Gate A",
      fontSize: 18,
      color: "#e2e8f0",
    },
    tags: ["annotation"],
    render2d: { icon: "label" },
  },
  {
    id: TRACKDRAW_START_FINISH_ELEMENT_ID,
    name: "TrackDraw Start / Finish",
    organization: "TrackDraw",
    kind: "startfinish",
    dimensions: {
      widthMeters: 3,
      display: { unitSystem: "metric", label: "3 m wide" },
    },
    defaultShape: {
      kind: "startfinish",
      x: 0,
      y: 0,
      rotation: 0,
      width: 3,
      color: "#f59e0b",
    },
    tags: ["race", "timing-compatible"],
    render2d: { icon: "startfinish" },
    render3d: { modelHint: "start-pads" },
    exportHints: { simulatorFriendly: true },
  },
  {
    id: TRACKDRAW_LADDER_ELEMENT_ID,
    name: "TrackDraw Ladder",
    organization: "TrackDraw",
    kind: "ladder",
    dimensions: {
      widthMeters: 2,
      heightMeters: 6,
      display: { unitSystem: "metric", label: "2 x 6 m, 3 rungs" },
    },
    defaultShape: {
      kind: "ladder",
      x: 0,
      y: 0,
      rotation: 0,
      width: 2,
      height: 6,
      rungs: 3,
      elevation: 0,
      color: "#14b8a6",
    },
    tags: ["technical", "practice"],
    render2d: { icon: "ladder" },
    render3d: { modelHint: "ladder-gate" },
    exportHints: { simulatorFriendly: true },
  },
  {
    id: MULTIGP_STANDARD_LADDER_5X5_ELEMENT_ID,
    name: "MultiGP Standard Ladder 5x5",
    organization: "MultiGP",
    kind: "ladder",
    official: true,
    editable: { color: false, dimensions: false },
    dimensions: {
      widthMeters: feetToMeters(5),
      heightMeters: feetToMeters(5) * 3,
      display: {
        unitSystem: "imperial",
        label: "5 ft wide, 3 × 5 ft sections",
      },
    },
    defaultShape: {
      kind: "ladder",
      x: 0,
      y: 0,
      rotation: 0,
      width: feetToMeters(5),
      height: feetToMeters(5) * 3,
      rungs: 3,
      elevation: 0,
      color: "#f8fafc",
    } satisfies TrackElementShapeDraft,
    tags: ["race", "technical", "multigp"],
    sources: [
      {
        label: "MultiGP Drone Race Course Obstacles",
        url: "https://www.multigp.com/multigp-drone-race-course-obstacles/",
      },
    ],
    render2d: { icon: "ladder" },
    render3d: { modelHint: "ladder-gate" },
    visual: {
      kind: "ladder",
      variant: "panel-frame",
      panels: {
        left: { widthMeters: feetToMeters(1), color: "#f8fafc" },
        right: { widthMeters: feetToMeters(1), color: "#f8fafc" },
        top: { heightMeters: feetToMeters(1), color: "#202e5d" },
      },
      frame: {
        placement: "outer",
        material: "pvc",
        color: "#f8fafc",
        diameterMeters: 0.055,
      },
      textures: {
        left: "https://assets.trackdraw.app/multigp/MultiGP-2017-Airgate-left-panel-regular-50-percent.webp",
        right:
          "https://assets.trackdraw.app/multigp/MultiGP-2017-Airgate-right-panel-regular-50-percent.webp",
        top: "https://assets.trackdraw.app/multigp/MultiGP-2017-Airgate-top-regular-50-percent.webp",
        placement: {
          left: {
            source: "left",
            orientation: { textureTopEdgeFaces: "top" },
          },
          right: {
            source: "right",
            orientation: { textureTopEdgeFaces: "top" },
          },
          top: { source: "top", orientation: { textureTopEdgeFaces: "top" } },
        },
      },
    } satisfies LadderVisualSpec,
    exportHints: { simulatorFriendly: true },
  },
  {
    id: MULTIGP_CHAMPIONSHIP_LADDER_7X6_ELEMENT_ID,
    name: "MultiGP Championship Ladder 7x6",
    organization: "MultiGP",
    kind: "ladder",
    official: true,
    editable: { color: false, dimensions: false },
    dimensions: {
      widthMeters: feetToMeters(7),
      heightMeters: feetToMeters(6) * 3,
      display: {
        unitSystem: "imperial",
        label: "7 ft wide, 3 × 6 ft openings",
      },
    },
    defaultShape: {
      kind: "ladder",
      x: 0,
      y: 0,
      rotation: 0,
      width: feetToMeters(7),
      height: feetToMeters(6) * 3,
      rungs: 3,
      elevation: 0,
      color: "#f8fafc",
    } satisfies TrackElementShapeDraft,
    tags: ["championship", "race", "technical", "multigp"],
    sources: [
      {
        label: "MultiGP Drone Race Course Obstacles",
        url: "https://www.multigp.com/multigp-drone-race-course-obstacles/",
      },
    ],
    render2d: { icon: "ladder" },
    render3d: { modelHint: "ladder-gate" },
    visual: {
      kind: "ladder",
      variant: "panel-frame",
      panels: {
        left: { widthMeters: feetToMeters(1.5), color: "#f8fafc" },
        right: { widthMeters: feetToMeters(1.5), color: "#f8fafc" },
        top: { heightMeters: feetToMeters(2), color: "#202e5d" },
      },
      frame: {
        placement: "outer",
        material: "pvc",
        color: "#f8fafc",
        diameterMeters: 0.055,
      },
      textures: {
        left: "https://assets.trackdraw.app/multigp/large-side-panel-multigp.webp",
        right:
          "https://assets.trackdraw.app/multigp/large-side-panel-multigp.webp",
        top: "https://assets.trackdraw.app/multigp/large-top-multigp.webp",
        placement: {
          left: {
            source: "left",
            orientation: { textureTopEdgeFaces: "top" },
          },
          right: {
            source: "left",
            orientation: { textureTopEdgeFaces: "top" },
          },
          top: { source: "top", orientation: { textureTopEdgeFaces: "top" } },
        },
      },
    } satisfies LadderVisualSpec,
    exportHints: { simulatorFriendly: true },
  },
  {
    id: MULTIGP_TOPLESS_LADDER_7X6_ELEMENT_ID,
    name: "MultiGP Topless Ladder 7x6",
    organization: "MultiGP",
    kind: "ladder",
    official: true,
    editable: { color: false, dimensions: false },
    dimensions: {
      widthMeters: feetToMeters(7),
      heightMeters: feetToMeters(6) * 3,
      display: {
        unitSystem: "imperial",
        label: "7 ft wide, 3 x 6 ft topless",
      },
    },
    defaultShape: {
      kind: "ladder",
      x: 0,
      y: 0,
      rotation: 0,
      width: feetToMeters(7),
      height: feetToMeters(6) * 3,
      rungs: 3,
      elevation: 0,
      color: "#f8fafc",
    } satisfies TrackElementShapeDraft,
    tags: ["championship", "race", "technical", "multigp", "topless"],
    sources: [
      {
        label: "MultiGP Drone Race Course Obstacles",
        url: "https://www.multigp.com/multigp-drone-race-course-obstacles/",
      },
    ],
    render2d: { icon: "ladder-topless" },
    render3d: { modelHint: "ladder-gate" },
    visual: {
      kind: "ladder",
      variant: "panel-frame",
      panels: {
        left: { widthMeters: feetToMeters(1.5), color: "#f8fafc" },
        right: { widthMeters: feetToMeters(1.5), color: "#f8fafc" },
        top: { heightMeters: feetToMeters(2), color: "#202e5d" },
      },
      frame: {
        placement: "outer",
        material: "pvc",
        color: "#f8fafc",
        diameterMeters: 0.055,
      },
      textures: {
        left: "https://assets.trackdraw.app/multigp/large-side-panel-multigp.webp",
        right:
          "https://assets.trackdraw.app/multigp/large-side-panel-multigp.webp",
        top: "https://assets.trackdraw.app/multigp/large-top-multigp.webp",
        placement: {
          left: {
            source: "left",
            orientation: { textureTopEdgeFaces: "top" },
          },
          right: {
            source: "left",
            orientation: { textureTopEdgeFaces: "top" },
          },
          top: {
            source: "top",
            orientation: {
              textureTopEdgeFaces: "bottom",
              flipX: true,
              flipY: true,
            },
          },
        },
      },
      topPanelPlacement: "lower-sections",
    } satisfies LadderVisualSpec,
    exportHints: { simulatorFriendly: true },
  },
  {
    id: TRACKDRAW_DIVE_GATE_ELEMENT_ID,
    name: "TrackDraw Dive Gate",
    organization: "TrackDraw",
    kind: "divegate",
    dimensions: {
      sizeMeters: 2.8,
      display: { unitSystem: "metric", label: "2.8 m square" },
    },
    defaultShape: {
      kind: "divegate",
      x: 0,
      y: 0,
      rotation: 0,
      width: 2.8,
      thick: 0.2,
      tilt: 0,
      elevation: 3,
      color: "#f97316",
    },
    tags: ["technical", "practice"],
    render2d: { icon: "divegate" },
    render3d: { modelHint: "dive-gate" },
    elevationMinMeters: 0.5,
    elevationMaxMeters: 5,
    exportHints: { simulatorFriendly: true },
  },
  {
    id: MULTIGP_DIVE_GATE_7X6_ELEMENT_ID,
    name: "MultiGP Dive Gate 7x6",
    organization: "MultiGP",
    kind: "divegate",
    official: true,
    editable: { color: false, dimensions: false },
    dimensions: {
      widthMeters: feetToMeters(7),
      heightMeters: feetToMeters(6),
      display: { unitSystem: "imperial", label: "7 ft x 6 ft" },
    },
    defaultShape: {
      kind: "divegate",
      x: 0,
      y: 0,
      rotation: 0,
      width: feetToMeters(7),
      height: feetToMeters(6),
      thick: 0.055,
      tilt: 0,
      elevation: feetToMeters(15),
      color: "#f8fafc",
    } satisfies TrackElementShapeDraft,
    tags: ["championship", "race", "multigp", "technical"],
    sources: [
      {
        label: "MultiGP Drone Race Course Obstacles",
        url: "https://www.multigp.com/multigp-drone-race-course-obstacles/",
      },
    ],
    render2d: { icon: "divegate-arch" },
    render3d: { modelHint: "dive-gate" },
    elevationMinMeters: feetToMeters(4),
    elevationMaxMeters: feetToMeters(15),
    visual: {
      kind: "divegate",
      variant: "arch",
      frame: {
        placement: "outer",
        material: "pvc",
        color: "#f8fafc",
        diameterMeters: 0.055,
      },
      banner: {
        color: "#202e5d",
        sideTexture:
          "https://assets.trackdraw.app/multigp/large-side-panel-multigp.webp",
        topTexture:
          "https://assets.trackdraw.app/multigp/large-top-multigp.webp",
      },
    } satisfies DiveGateVisualSpec,
    exportHints: { simulatorFriendly: true },
  },
  {
    id: MULTIGP_LAUNCH_GATE_7X6_ELEMENT_ID,
    name: "MultiGP Launch Gate 7x6",
    organization: "MultiGP",
    kind: "divegate",
    official: true,
    editable: { color: false, dimensions: false },
    dimensions: {
      widthMeters: feetToMeters(7),
      heightMeters: feetToMeters(6),
      display: {
        unitSystem: "imperial",
        label: "7 ft x 6 ft",
      },
    },
    defaultShape: {
      kind: "divegate",
      x: 0,
      y: 0,
      rotation: 0,
      width: feetToMeters(7),
      height: feetToMeters(6),
      thick: 0.055,
      tilt: 0,
      elevation: feetToMeters(15),
      color: "#f8fafc",
    } satisfies TrackElementShapeDraft,
    tags: ["launch", "race", "multigp", "technical"],
    sources: [
      {
        label: "MultiGP Drone Race Course Obstacles",
        url: "https://www.multigp.com/multigp-drone-race-course-obstacles/",
      },
    ],
    render2d: { icon: "divegate-launch" },
    render3d: { modelHint: "launch-gate" },
    elevationMinMeters: feetToMeters(1),
    elevationMaxMeters: feetToMeters(15),
    visual: {
      kind: "divegate",
      variant: "launch",
      frame: {
        placement: "outer",
        material: "pvc",
        color: "#f8fafc",
        diameterMeters: 0.055,
      },
      banner: {
        color: "#202e5d",
        sideTexture:
          "https://assets.trackdraw.app/multigp/large-side-panel-multigp.webp",
        topTexture:
          "https://assets.trackdraw.app/multigp/large-top-multigp.webp",
        placement: {
          front: {
            source: "top",
            orientation: { textureTopEdgeFaces: "bottom", flipX: true },
          },
          rear: {
            source: "top",
            orientation: { textureTopEdgeFaces: "bottom", flipX: true },
          },
          left: {
            source: "side",
            orientation: { textureTopEdgeFaces: "top", flipY: true },
          },
          right: {
            source: "side",
            orientation: { textureTopEdgeFaces: "bottom", flipY: true },
          },
        },
      },
    } satisfies DiveGateVisualSpec,
    exportHints: { simulatorFriendly: true },
  },
  {
    id: TRACKDRAW_BANNER_ELEMENT_ID,
    name: "TrackDraw Banner",
    organization: "TrackDraw",
    kind: "barrier",
    dimensions: {
      widthMeters: 3,
      heightMeters: 2,
      display: { unitSystem: "metric", label: "3 × 2 m" },
    },
    defaultShape: {
      kind: "barrier",
      variant: "banner" as BarrierVariant,
      x: 0,
      y: 0,
      rotation: 0,
      width: 3,
      height: 2,
      color: "#ec4899",
    },
    tags: ["boundary", "banner"],
    render2d: { icon: "barrier" },
    render3d: { modelHint: "barrier-banner" },
    exportHints: { simulatorFriendly: false },
  },
  {
    id: TRACKDRAW_FENCE_ELEMENT_ID,
    name: "TrackDraw Fence",
    organization: "TrackDraw",
    kind: "barrier",
    dimensions: {
      widthMeters: 3,
      heightMeters: 1.2,
      display: { unitSystem: "metric", label: "3 × 1.2 m" },
    },
    defaultShape: {
      kind: "barrier",
      variant: "fence" as BarrierVariant,
      x: 0,
      y: 0,
      rotation: 0,
      width: 3,
      height: 1.2,
      color: "#94a3b8",
    },
    tags: ["boundary", "fence"],
    render2d: { icon: "barrier-fence" },
    render3d: { modelHint: "barrier-fence" },
    exportHints: { simulatorFriendly: false },
  },
  {
    id: TRACKDRAW_NET_ELEMENT_ID,
    name: "TrackDraw Net",
    organization: "TrackDraw",
    kind: "barrier",
    dimensions: {
      widthMeters: 3,
      heightMeters: 2,
      display: { unitSystem: "metric", label: "3 × 2 m" },
    },
    defaultShape: {
      kind: "barrier",
      variant: "net" as BarrierVariant,
      x: 0,
      y: 0,
      rotation: 0,
      width: 3,
      height: 2,
      color: "#06b6d4",
    },
    tags: ["boundary", "net"],
    render2d: { icon: "barrier-net" },
    render3d: { modelHint: "barrier-net" },
    exportHints: { simulatorFriendly: false },
  },
  {
    id: MULTIGP_HURDLE_ELEMENT_ID,
    name: "MultiGP Hurdle",
    organization: "MultiGP",
    kind: "barrier",
    official: true,
    editable: { color: false, dimensions: false },
    dimensions: {
      widthMeters: feetToMeters(10),
      heightMeters: feetToMeters(5),
      display: { unitSystem: "imperial", label: "10 ft wide, 5 ft tall" },
    },
    defaultShape: {
      kind: "barrier",
      variant: "banner" as BarrierVariant,
      x: 0,
      y: 0,
      rotation: 0,
      width: feetToMeters(10),
      height: feetToMeters(5),
      color: "#1e3a8a",
    },
    tags: ["hurdle", "fly-over", "multigp"],
    sources: [
      {
        label: "MultiGP Drone Race Course Obstacles",
        url: "https://www.multigp.com/multigp-drone-race-course-obstacles/",
      },
    ],
    render2d: { icon: "barrier-hurdle" },
    render3d: { modelHint: "barrier-banner" },
    visual: {
      kind: "barrier",
      variant: "banner",
      panel: {
        color: "#1e3a8a",
        texture:
          "https://assets.trackdraw.app/multigp/5x10-hurdle-multigp.webp",
      },
    } satisfies BarrierVisualSpec,
    exportHints: { simulatorFriendly: false },
  },
] satisfies TrackElementCatalogEntry[];

const trackElementCatalogMap = new Map(
  trackElementCatalog.map((entry) => [entry.id, entry])
);

function resolveTrackElementCatalogEntry(
  entryOrId: TrackElementCatalogEntry | TrackElementCatalogId | null | undefined
) {
  return typeof entryOrId === "string"
    ? getTrackElementCatalogEntry(entryOrId)
    : entryOrId;
}

export function collectEntryTexturePaths(
  entry: TrackElementCatalogEntry,
  paths: Set<string>
): void {
  const visual = entry.visual;
  if (!visual) return;

  if (
    (visual.kind === "gate" ||
      visual.kind === "ladder" ||
      visual.kind === "tower") &&
    visual.variant === "panel-frame"
  ) {
    paths.add(visual.textures.left);
    paths.add(visual.textures.right);
    if (visual.textures.top) paths.add(visual.textures.top);
    return;
  }

  if (visual.kind === "flag") {
    paths.add(visual.textures.front);
    paths.add(visual.textures.back);
    return;
  }

  if (visual.kind === "divegate") {
    paths.add(visual.banner.sideTexture);
    paths.add(visual.banner.topTexture);
    return;
  }

  if (visual.kind === "barrier") {
    paths.add(visual.panel.texture);
  }
}

export function getTrackElementCatalogTexturePaths(): string[] {
  const paths = new Set<string>();

  for (const entry of trackElementCatalog) {
    collectEntryTexturePaths(entry, paths);
  }

  return Array.from(paths);
}

export function getTrackElementCatalogEntry(
  id: string | null | undefined
): TrackElementCatalogEntry | null {
  if (!id) return null;
  return trackElementCatalogMap.get(id as TrackElementCatalogId) ?? null;
}

export function getTrackElementCatalogName(
  entryOrId:
    TrackElementCatalogEntry | TrackElementCatalogId | null | undefined,
  t: TrackElementCatalogTranslate
) {
  const entry = resolveTrackElementCatalogEntry(entryOrId);
  if (!entry) return "";
  return t(`catalogEntries.${entry.id}.name`);
}

export function getTrackElementCatalogDimensionsLabel(
  entryOrId:
    TrackElementCatalogEntry | TrackElementCatalogId | null | undefined,
  t: TrackElementCatalogTranslate
) {
  const entry = resolveTrackElementCatalogEntry(entryOrId);
  if (!entry) return "";
  return t(`catalogEntries.${entry.id}.size`);
}

export function getCatalogEntriesByKind<
  K extends PlaceableCatalogShape["kind"],
>(kind: K): (TrackElementCatalogEntry & { kind: K })[] {
  return (trackElementCatalog as readonly TrackElementCatalogEntry[]).filter(
    (entry): entry is TrackElementCatalogEntry & { kind: K } =>
      entry.kind === kind
  );
}

/**
 * Whether a placed element keeps its catalog identity in `shape.meta.catalog`.
 * Generic TrackDraw items do not need it, except barriers whose variants share
 * one shape kind. Every other collection does, so the inspector, Race Pack and
 * viewer snapshot can tell its presets apart.
 */
export function shouldStoreTrackElementCatalogIdentity(
  entry: TrackElementCatalogEntry
): boolean {
  return (
    entry.official === true ||
    entry.kind === "barrier" ||
    (entry.organization !== undefined && entry.organization !== "TrackDraw")
  );
}

export function createTrackElementCatalogIdentity(
  entry: TrackElementCatalogEntry
): TrackElementCatalogIdentity {
  return {
    version: 1,
    elementId: entry.id,
    assignedKind: entry.kind,
    official: entry.official === true,
    snapshot: {
      name: entry.name,
      organization: entry.organization,
      dimensionsLabel: entry.dimensions.display.label,
    },
  };
}

export function getTrackElementCatalogIdentity(
  meta: Record<string, unknown> | null | undefined
): TrackElementCatalogIdentity | null {
  if (!isRecord(meta)) return null;
  const catalog = meta.catalog;
  return isTrackElementCatalogIdentity(catalog) ? catalog : null;
}

export function createCatalogShapeDraft(
  entryId: TrackElementCatalogId,
  placement: {
    x: number;
    y: number;
    rotation?: number;
    color?: string;
    includeCatalogMetadata?: boolean;
  }
): TrackElementShapeDraft {
  const entry = getTrackElementCatalogEntry(entryId);
  if (!entry) {
    throw new Error(`Unknown track element catalog entry: ${entryId}`);
  }

  const { includeCatalogMetadata, ...placementOverrides } = placement;
  const draft = {
    ...entry.defaultShape,
    ...placementOverrides,
    rotation: placement.rotation ?? entry.defaultShape.rotation,
  } satisfies TrackElementShapeDraft;

  if (!includeCatalogMetadata) return draft;

  return {
    ...draft,
    meta: {
      ...draft.meta,
      catalog: createTrackElementCatalogIdentity(entry),
    },
  } satisfies TrackElementShapeDraft;
}
