import type { LocationId } from "./track/locations";
import type { AppearanceReference } from "@trackdraw/schema/appearance/registry";
export type UUID = string;

export type ShapeKind =
  | "gate"
  | "tower"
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
  | "divegate"
  | "barrier"
  | "tunnel";

export type InventoryShapeKind = Extract<
  ShapeKind,
  | "gate"
  | "flag"
  | "gymbench"
  | "vaultingbox"
  | "cone"
  | "startfinish"
  | "ladder"
  | "divegate"
  | "barrier"
  | "tunnel"
>;

export type InventoryProfile = Record<InventoryShapeKind, number>;

export interface BaseShape {
  appearance?: AppearanceReference;
  id: UUID;
  kind: ShapeKind;
  name?: string;
  x: number; // meters
  y: number; // meters
  rotation: number; // degrees
  frontOffsetDeg?: number; // optional extra front-facing offset for guides/exports
  locked?: boolean;
  color?: string; // #RRGGBB or CSS color
  meta?: Record<string, unknown>;
}

export interface GateShape extends BaseShape {
  kind: "gate";
  width: number; // m (inner opening)
  height: number; // m (clearance height)
  thick?: number; // m (post thickness, or frame thickness for closed frames)
  frameProfile?: GateFrameProfile; // closed frame on the floor instead of a post gate
  elevation?: number; // m floor to bottom of the clear opening (closed frames only)
}

export type GateFrameProfile = "rectangle" | "hoop" | "hexagon";

export interface TowerShape extends BaseShape {
  kind: "tower";
  width: number; // m inner opening width
  height: number; // m clearance height for each stacked opening
  levels?: number; // number of stacked openings
  elevation?: number; // m bottom clearance below the first opening
  thick?: number; // m post thickness
}

export interface FlagShape extends BaseShape {
  kind: "flag";
  radius: number; // m footprint
  poleHeight?: number; // m AGL
}

interface MeasuredDimensions extends BaseShape {
  length: number;
  depth: number;
  height: number;
}
export type PlantShape =
  | (MeasuredDimensions & { kind: "tree" })
  | (MeasuredDimensions & { kind: "hedge" });
export type GymShape =
  | (MeasuredDimensions & { kind: "gymbench" })
  | (MeasuredDimensions & { kind: "vaultingbox" });

export interface ConeShape extends BaseShape {
  kind: "cone";
  radius: number; // m
}

export interface LabelShape extends BaseShape {
  kind: "label";
  text: string;
  fontSize?: number; // px on canvas
  project?: boolean; // if true: flat on ground in 3D; if false (default): billboard float
}

export interface StartFinishShape extends BaseShape {
  kind: "startfinish";
  width: number; // m (inner opening)
}

export interface LadderShape extends BaseShape {
  kind: "ladder";
  width: number; // m horizontal span
  height: number; // m total height across all gate openings
  thick?: number; // m frame thickness (default 0.20)
  rungs: number; // count of gate openings
  elevation?: number; // m bottom clearance above ground (default 0)
}

export interface DiveGateShape extends BaseShape {
  kind: "divegate";
  width: number; // m width of flying opening (or square frame side for generic variant)
  height?: number; // m secondary opening/footprint span, depending on variant (defaults to width for square frame)
  thick?: number; // m frame/panel width (default 0.20)
  tilt?: number; // degrees from vertical: 0=vertical wall, 90=flat/horizontal (generic only)
  elevation?: number; // m height of frame center above ground (generic variant, default 3.0)
}

export type BarrierVariant = "hurdle" | "banner" | "fence" | "net";

export interface BarrierShape extends BaseShape {
  kind: "barrier";
  variant: BarrierVariant;
  width: number; // m horizontal span
  height: number; // m height above ground (top of barrier)
}

/** Straight closed tunnel on the floor; rotation follows the gate travel convention. */
export interface TunnelShape extends BaseShape {
  kind: "tunnel";
  profile?: TunnelProfile; // cross-section, rectangle when absent
  width: number; // m clear opening width, diameter or across flats
  height: number; // m clear opening height (equals width unless rectangle)
  length: number; // m travel length between the opening planes
  thick?: number; // m wall thickness outside the clear opening (default 0.02)
}

export type TunnelProfile = "rectangle" | "round" | "hexagon";

// One visit per waypoint. Position in the points array defines flight order.
// Heading and pitch (radians) let every renderer sample the resolved curve.
export type RoutePassage = {
  obstacleId: UUID;
  heading: number;
  pitch: number;
  reverse: boolean;
} & (
  | { mode: "through" | "over"; clearance: number }
  | { mode: "opening"; level: number; aboveSill: number }
  | { mode: "left" | "right"; radius: number }
);

export interface PolylinePoint {
  freehand?: boolean; // Bypass obstacle assistance while drawing.
  passage?: RoutePassage;
  flowGrip?: number;
  flow?: number[]; // Outgoing 2D curve in chord coordinates.
  turnRadius?: number; // Requested tangent radius in metres.

  x: number;
  y: number;
  z?: number; // meters AGL
}

export interface PolylineShape extends BaseShape {
  startFinishId?: UUID;
  /** Omitted allows automatic connection. Null records explicit removal. */
  leadIn?: { points: PolylinePoint[]; padsId?: UUID } | null;
  kind: "polyline";
  points: PolylinePoint[];
  closed?: boolean;
  strokeWidth?: number; // m
  showArrows?: boolean;
  arrowSpacing?: number; // m
  smooth?: boolean;
}

export type Shape =
  | GateShape
  | TowerShape
  | FlagShape
  | PlantShape
  | GymShape
  | ConeShape
  | LabelShape
  | PolylineShape
  | StartFinishShape
  | LadderShape
  | DiveGateShape
  | BarrierShape
  | TunnelShape;

export type ShapeDraft<T extends Shape = Shape> = T extends Shape
  ? Omit<T, "id">
  : never;

export interface FieldSpec {
  ceilingHeight?: number; // m above the field, omitted outdoors
  width: number; // m
  height: number; // m
  origin: "tl" | "bl";
  gridStep: number; // m
  ppm: number; // pixels per meter
}

export interface MapReference {
  type: "map";
  provider: "esri-world-imagery";
  mapStyle: "satellite";
  centerLat: number;
  centerLng: number;
  zoom: number;
  rotationDeg: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
}

export interface ProjectLocation {
  id: LocationId;
  courseOffset?: { x: number; y: number };
  previousDimensions?: Pick<FieldSpec, "width" | "height" | "ceilingHeight">;
}

export interface TrackDesign {
  location?: ProjectLocation;
  id: UUID;
  version: 2;
  title: string;
  description?: string;
  tags?: string[];
  authorName?: string;
  inventory: InventoryProfile;
  field: FieldSpec;
  mapReference?: MapReference | null;
  shapeOrder: UUID[];
  shapeById: Record<UUID, Shape>;
  createdAt: string; // ISO-8601
  updatedAt: string; // ISO-8601
}

export interface SerializedTrackDesign {
  location?: ProjectLocation;
  id: UUID;
  version: 1 | 2;
  title: string;
  description?: string;
  tags?: string[];
  authorName?: string;
  inventory: InventoryProfile;
  field: FieldSpec;
  mapReference?: MapReference | null;
  shapes: Shape[];
  createdAt: string;
  updatedAt: string;
}
