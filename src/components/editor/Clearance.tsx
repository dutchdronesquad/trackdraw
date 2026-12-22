import { createContext, useContext, useState, type ReactNode } from "react";
import { useEditor } from "@/store/editor";

const Context = createContext<{
  open: boolean;
  start: () => void;
  stop: () => void;
} | null>(null);
export const useClearance = () => useContext(Context);
export function ClearanceProvider({
  children,
  show3D,
  visible,
}: {
  children: ReactNode;
  show3D?: () => void;
  visible: boolean;
}) {
  const version = useEditor((s) => s.ui.designLoadVersion);
  const [session, set] = useState<number | null>(null);
  if (session !== null && (!visible || version !== session)) set(null);
  return (
    <Context.Provider
      value={{
        open: session !== null,
        start: () => {
          show3D?.();
          set(version);
        },
        stop: () => set(null),
      }}
    >
      {children}
    </Context.Provider>
  );
}
