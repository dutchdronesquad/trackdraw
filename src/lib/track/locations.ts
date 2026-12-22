import {
  alkmaarNets,
  alkmaarField,
  alkmaarDimensions,
  alkmaarViewSize,
  alkmaarStarter,
} from "./alkmaar";
import type { TrackDesign } from "@/lib/types";

export interface LocationDefinition {
  id: string;
  name: string;
  floor: { width: number; height: number };
  ceilingHeight: number;
  thumbnail?: string;
  aids: readonly "safetyNets"[];
  nets?: { height: number; panels: number[][][] };
  lapLength?: number;
  viewSize?: { width: number; height: number };
  starter?: (blank: TrackDesign) => TrackDesign;
}
export const locations = [
  {
    id: "alkmaar",
    name: "Sportpaleis Alkmaar",
    floor: alkmaarField,
    ceilingHeight: alkmaarDimensions.ceilingHeight,
    thumbnail: "/assets/environments/alkmaar.webp",
    aids: ["safetyNets"],
    nets: alkmaarNets,
    lapLength: 250,
    viewSize: alkmaarViewSize,
    starter: alkmaarStarter,
  },
] as const satisfies readonly LocationDefinition[];

export type LocationId = (typeof locations)[number]["id"];
export function findLocation(id?: string): LocationDefinition | undefined {
  return locations.find((location) => location.id === id);
}
export function locationDimensions(id: LocationId) {
  const location = findLocation(id)!;
  return { ...location.floor, ceilingHeight: location.ceilingHeight };
}
