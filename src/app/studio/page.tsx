import { createClientOnlyFn } from "@tanstack/react-start";

import { Suspense } from "react";
import { browserLazy } from "@/lib/browser-lazy";
import { useUrlSearchParams } from "@/hooks/use-url-location";

import { StudioDialogsProvider } from "@/components/editor/StudioDialogsProvider";
import { parseEditorView } from "@/lib/editor/view";

const TeamProjectWorkspace = browserLazy(
  createClientOnlyFn(() => import("@/components/teams/TeamProjectWorkspace")),
  {}
);

const EditorShell = browserLazy(
  createClientOnlyFn(() => import("@/components/editor/EditorShell")),
  {
    fallback: () => <main className="h-screen" />,
  }
);

function StudioContent() {
  const searchParams = useUrlSearchParams();
  const seedToken = searchParams.get("token") ?? undefined;
  const initialTab = parseEditorView(searchParams.get("view")) ?? "2d";

  const teamId = searchParams.get("teamId");
  const teamProject = searchParams.get("teamProject");
  if (teamId && teamProject)
    return (
      <TeamProjectWorkspace
        key={`${teamId}:${teamProject}`}
        teamId={teamId}
        projectId={teamProject}
        initialTab={initialTab}
      />
    );

  return (
    <StudioDialogsProvider>
      <main className="h-screen">
        <EditorShell seedToken={seedToken} initialTab={initialTab} />
      </main>
    </StudioDialogsProvider>
  );
}

export default function EditorPage() {
  return (
    <Suspense fallback={null}>
      <StudioContent />
    </Suspense>
  );
}
