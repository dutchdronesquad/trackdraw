import { findLocation, locationDimensions } from "@/lib/track/locations";

import type { NewProjectOptions } from "@/components/dialogs/NewProjectDialog";
import { usePresentationStore } from "@/store/presentation";
import { useCallback, useState } from "react";
import { useTranslations } from "use-intl";
import {
  createStarterLayoutDesign,
  getStarterLayoutById,
  getStarterLayoutTitle,
} from "@/lib/planning/starter-layouts";
import { shouldShowStarterForDesign } from "@/lib/editor/welcome";
import { isAccountProjectSyncConflictError } from "@/components/editor/useAccountProjectSync";
import type { TrackDesign } from "@/lib/types";

type UseStarterExperienceOptions = {
  readOnly: boolean;
  authUserId: string | null;
  cloudProjectsAvailable: boolean;
  design: TrackDesign;
  designShapeCount: number;
  syncDesignToAccount: (
    design: TrackDesign,
    options?: { showToast?: boolean; updateStatusLabel?: boolean }
  ) => Promise<void>;
  markProjectSyncFailed: (projectId: string, error: string) => void;
  setSaveStatusLabel: (label: string) => void;
  replaceDesign: (design: TrackDesign) => void;
  handleTabChange: (tab: "2d" | "3d") => void;
  resetSelectionState: () => void;
  setActiveTool: (tool: string) => void;
  fitCanvas: () => void;
  closeProjectAndToolSurfaces: () => void;
  createBlankDesign: () => TrackDesign;
};

export function useStarterExperience({
  readOnly,
  authUserId,
  cloudProjectsAvailable,
  design,
  designShapeCount,
  syncDesignToAccount,
  markProjectSyncFailed,
  setSaveStatusLabel,
  replaceDesign,
  handleTabChange,
  resetSelectionState,
  setActiveTool,
  fitCanvas,
  closeProjectAndToolSurfaces,
  createBlankDesign,
}: UseStarterExperienceOptions) {
  const tStarter = useTranslations("editor.starterFlow");
  const [starterDismissed, setStarterDismissed] = useState(false);
  const shouldShowStarter =
    !readOnly &&
    !starterDismissed &&
    shouldShowStarterForDesign({
      title: design.title,
      shapeCount: designShapeCount,
    });

  const syncStarterDesign = useCallback(
    (nextDesign: TrackDesign, logLabel: string) => {
      if (!authUserId || !cloudProjectsAvailable) return;

      void syncDesignToAccount(nextDesign, {
        updateStatusLabel: true,
      }).catch((error) => {
        if (isAccountProjectSyncConflictError(error)) {
          setSaveStatusLabel("Review project version");
          return;
        }

        markProjectSyncFailed(
          nextDesign.id,
          error instanceof Error ? error.message : "Account sync failed"
        );
        setSaveStatusLabel("Account sync failed; saved locally");
        console.error(logLabel, error);
      });
    },
    [
      authUserId,
      cloudProjectsAvailable,
      markProjectSyncFailed,
      setSaveStatusLabel,
      syncDesignToAccount,
    ]
  );

  const applyStarterDesign = useCallback(
    (options?: NewProjectOptions) => {
      const blankDesign = createBlankDesign();
      const nextDesign = options?.location
        ? (findLocation(options.location)?.starter?.({
            ...blankDesign,
            title: options.title,
          }) ?? {
            ...blankDesign,
            title: options.title,
            location: { id: options.location },
            field: {
              ...blankDesign.field,
              ...locationDimensions(options.location),
            },
          })
        : options
          ? {
              ...blankDesign,
              title: options.title,
              field: {
                ...blankDesign.field,
                width: options.width,
                height: options.height,
              },
            }
          : blankDesign;
      replaceDesign(nextDesign);
      setStarterDismissed(true);
      handleTabChange("2d");

      setActiveTool("select");

      window.requestAnimationFrame(() => {
        fitCanvas();
      });

      syncStarterDesign(nextDesign, "[TrackDraw new-project sync]");
    },
    [
      createBlankDesign,
      fitCanvas,
      handleTabChange,
      replaceDesign,
      setActiveTool,
      syncStarterDesign,
    ]
  );

  const applyStarterLayout = useCallback(
    (layoutId: string, title?: string) => {
      const layout = getStarterLayoutById(layoutId);
      const nextDesign = createStarterLayoutDesign(layoutId);
      if (!layout || !nextDesign) return;

      nextDesign.title =
        title?.trim() || getStarterLayoutTitle(layout, tStarter);
      if (layoutId === "tiny-whoop-gym")
        usePresentationStore.getState().setMode("hall");
      replaceDesign(nextDesign);
      setStarterDismissed(true);
      resetSelectionState();
      closeProjectAndToolSurfaces();
      handleTabChange("2d");
      setActiveTool("select");

      window.requestAnimationFrame(() => {
        fitCanvas();
      });

      syncStarterDesign(nextDesign, "[TrackDraw starter-layout sync]");
    },
    [
      closeProjectAndToolSurfaces,
      fitCanvas,
      handleTabChange,
      replaceDesign,
      resetSelectionState,
      setActiveTool,
      syncStarterDesign,
      tStarter,
    ]
  );

  return {
    starterDismissed,
    setStarterDismissed,
    shouldShowStarter,
    applyStarterDesign,
    applyStarterLayout,
  };
}
