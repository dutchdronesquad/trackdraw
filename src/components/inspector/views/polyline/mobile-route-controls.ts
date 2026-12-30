import { createContext, type RefObject } from "react";

export type RouteScroll = { id: string; index: number; top: number };

export const MobileRouteControls = createContext<{
  pin: HTMLDivElement | null;
  body: RefObject<HTMLDivElement | null>;
  saved: RefObject<RouteScroll | null>;
} | null>(null);
