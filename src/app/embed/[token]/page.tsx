import { parseEditorView } from "@/lib/editor/view";
import EmbedUnavailable from "../EmbedUnavailable";
import EmbedViewer from "../EmbedViewer";

import type { loadEmbed } from "@/page-loaders/public-share";
export default function EmbedTokenPage({
  token,
  view,
  data,
}: {
  token: string;
  view?: string;
  data: Awaited<ReturnType<typeof loadEmbed>>;
}) {
  const shareHref = `/share/${encodeURIComponent(token)}`;
  if (data.status === "temporary")
    return <EmbedUnavailable reason="temporary" shareHref={shareHref} />;
  if (data.status === "available")
    return (
      <EmbedViewer
        design={data.design}
        shareToken={token}
        initialTab={parseEditorView(view) ?? "2d"}
      />
    );
  if (data.status === "expired") return <EmbedUnavailable reason="expired" />;
  if (data.status === "revoked") return <EmbedUnavailable reason="revoked" />;
  return <EmbedUnavailable reason="missing" />;
}
