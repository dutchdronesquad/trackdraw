import { create } from "zustand";

// Only the active 3D control and the phone status bar need these transient values.
type Reading = {
  id: string;
  kind: "rotation" | "tilt" | "elevation";
  value: number;
};
export const useHandleReading = create<Reading | null>(() => null);
export function showReading(id: string, kind: Reading["kind"], value: number) {
  useHandleReading.setState({ id, kind, value }, true);
}
export function clearReading() {
  useHandleReading.setState(null, true);
}

export function useHandleValue(
  id: string,
  kind: Reading["kind"],
  fallback: number
) {
  return useHandleReading((r) =>
    r?.id === id && r.kind === kind ? r.value : fallback
  );
}
