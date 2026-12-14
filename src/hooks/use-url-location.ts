import { useLocation } from "@tanstack/react-router";
import { useMemo } from "react";

export function useCurrentPath() {
  return useLocation({ select: (location) => location.pathname });
}
export function useUrlSearchParams() {
  const query = useLocation({ select: (location) => location.searchStr });
  return useMemo(() => new URLSearchParams(query), [query]);
}
