import { create } from "zustand";

// Only the active 3D control and the phone status bar need these transient values.
type Reading = {
  id: string;
  kind: "rotation" | "tilt" | "elevation";
  value: number;
  fine?: boolean;
};
export const useHandleReading = create<Reading | null>(() => null);
export function showReading(
  id: string,
  kind: Reading["kind"],
  value: number,
  fine = false
) {
  const last = useHandleReading.getState();
  if (
    last?.id === id &&
    last.kind === kind &&
    last.value === value &&
    last.fine === fine
  )
    return;
  useHandleReading.setState({ id, kind, value, fine }, true);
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

// Hover must not look like a drag to the other handles or mobile controls.
export const useRotationHint = create<string | null>(() => null);
