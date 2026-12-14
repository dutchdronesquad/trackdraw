import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "@tanstack/react-router";
import { useUrlSearchParams } from "@/hooks/use-url-location";

import type { AccountDialogView } from "@/components/dialogs/AccountDialog/types";
import {
  parseStudioDialog,
  studioDialogUrl,
  type StudioDialogName,
} from "@/lib/editor/dialog-links";

type StudioDialogs = ReturnType<typeof parseStudioDialog> & {
  setDialog: (dialog: StudioDialogName, open: boolean) => void;
  setAccountView: (view: AccountDialogView) => void;
};
const StudioDialogsContext = createContext<StudioDialogs | null>(null);

export function StudioDialogsProvider({ children }: { children: ReactNode }) {
  const searchParams = useUrlSearchParams();
  const router = useRouter();
  const { dialog, accountView } = parseStudioDialog(
    new URLSearchParams(searchParams.toString())
  );
  const setDialog = useCallback(
    (name: StudioDialogName, open: boolean) => {
      const current = parseStudioDialog(
        new URLSearchParams(router.history.location.search)
      );
      if (
        (!open && current.dialog !== name) ||
        (open && current.dialog === name)
      )
        return;
      const url = studioDialogUrl(
        new URL(router.history.location.href, window.location.origin).href,
        open ? name : null
      );
      // Router history updates query subscribers without reloading the editor.
      // Closing replaces the entry, including when arriving from an external link.
      if (open && !current.dialog) router.history.push(url);
      else router.history.replace(url);
    },
    [router]
  );
  const setAccountView = useCallback(
    (view: AccountDialogView) => {
      router.history.replace(
        studioDialogUrl(
          new URL(router.history.location.href, window.location.origin).href,
          "account",
          view
        )
      );
    },
    [router]
  );
  const value = useMemo(
    () => ({ dialog, accountView, setDialog, setAccountView }),
    [dialog, accountView, setDialog, setAccountView]
  );
  return (
    <StudioDialogsContext.Provider value={value}>
      {children}
    </StudioDialogsContext.Provider>
  );
}

export function useStudioDialogs() {
  return useContext(StudioDialogsContext);
}

export function useStudioDialog(name: StudioDialogName) {
  const navigation = useStudioDialogs();
  const [localOpen, setLocalOpen] = useState(false);
  const setDialog = navigation?.setDialog;
  const setOpen = useCallback(
    (open: boolean) => {
      if (setDialog) setDialog(name, open);
      else setLocalOpen(open);
    },
    [name, setDialog]
  );
  return [
    navigation ? navigation.dialog === name : localOpen,
    setOpen,
  ] as const;
}
