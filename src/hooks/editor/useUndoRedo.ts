import { useCallback, useEffect } from "react";
import { useSessionActions } from "@/store/actions";
import { useEditor } from "@/store/editor";
import { useStore } from "zustand";

export function undoDraftPoint() {
  const state = useEditor.getState();
  if (!state.ui.draftPath.length) return;
  state.setDraftForceClosed(false);
  state.setDraftPath((previous) => previous.slice(0, -1));
}

export function useUndoRedo(shortcuts = true) {
  const { pastStates, futureStates } = useStore(useEditor.temporal);
  const draftUndo = useEditor((state) =>
    state.ui.activeTool === "polyline" ? state.ui.draftPath.length > 0 : null
  );
  const { sanitizeHistoryState } = useSessionActions();

  const runHistoryStep = useCallback(
    (direction: "undo" | "redo") => {
      // Read the tool at activation time, including for keyboard shortcuts.
      const { ui, session } = useEditor.getState();
      if (ui.activeTool === "polyline") {
        if (direction === "undo") undoDraftPoint();
        return;
      }
      if (
        session.historyPaused ||
        session.interactionSessionDepth ||
        Object.keys(ui.liveShapePatches).length
      )
        return;
      const history = useEditor.temporal.getState();
      if (
        direction === "undo"
          ? !history.pastStates.length
          : !history.futureStates.length
      )
        return;
      history[direction]();
      const temporal = useEditor.temporal.getState();
      temporal.pause();
      sanitizeHistoryState();
      temporal.resume();
    },
    [sanitizeHistoryState]
  );

  useEffect(() => {
    if (!shortcuts) return;
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;
      if (isInput) return;

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === "z") {
        e.preventDefault();
        runHistoryStep("undo");
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key === "y" || (e.shiftKey && e.key === "z"))
      ) {
        e.preventDefault();
        runHistoryStep("redo");
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [runHistoryStep, shortcuts]);

  return {
    undo: () => runHistoryStep("undo"),
    redo: () => runHistoryStep("redo"),
    canUndo: draftUndo ?? pastStates.length > 0,
    canRedo: draftUndo === null && futureStates.length > 0,
  };
}
