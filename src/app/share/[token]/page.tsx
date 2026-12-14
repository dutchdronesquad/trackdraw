import { notFound } from "@tanstack/react-router";
import { parseEditorView } from "@/lib/editor/view";
import ShareViewer from "../ShareViewer";
import ShareError from "../ShareError";
import ShareExpired from "../ShareExpired";
import ShareRevoked from "../ShareRevoked";

import type { ResolvedShareView } from "@/lib/server/share-resolution";
export default function ShareTokenPage({
  token,
  view,
  resolvedShare,
}: {
  token: string;
  view?: string;
  resolvedShare: ResolvedShareView;
}) {
  if (resolvedShare.status === "available") {
    return (
      <>
        <ShareViewer
          design={resolvedShare.design}
          shareToken={token}
          studioSeedToken={resolvedShare.studioSeedToken}
          initialTab={parseEditorView(view) ?? "2d"}
        />
      </>
    );
  }

  if (resolvedShare.status === "expired") {
    return <ShareExpired />;
  }

  if (resolvedShare.status === "revoked") {
    return <ShareRevoked />;
  }

  if (resolvedShare.status === "retired") {
    return <ShareError />;
  }

  throw notFound();
}
