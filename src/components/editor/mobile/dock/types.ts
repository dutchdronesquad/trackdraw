import type { EditorView } from "@/lib/editor/view";

/** What the dock needs from the editor around it. */
export interface DockControls {
  tab: EditorView;
  /** The dock is a column beside the canvas. */
  side: boolean;
  canUndo: boolean;
  undo: () => void;
  toggleView: () => void;
  openMenu?: () => void;
  openCatalog: () => void;
  openView: () => void;
  /** Settings of the selection, or of the whole track without one. */
  openInspector: () => void;
  startDrawing: () => void;
  resumeDrawing: (lineId: string) => void;
  finishDrawing: (closed?: boolean) => void;
  cancelDrawing: () => void;
  startMultiSelect: (shapeId: string) => void;
  exitMultiSelect: () => void;
  duplicate: () => void;
  remove: () => void;
  group: () => void;
  ungroup: () => void;
  toggleLock: () => void;
}
