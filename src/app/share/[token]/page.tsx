import { notFound } from "next/navigation";
import { getSharePageData } from "@/lib/server/share-page-data";
import { parseEditorView } from "@/lib/editor/view";
import ShareViewer from "../ShareViewer";
import ShareError from "../ShareError";
import ShareExpired from "../ShareExpired";
import ShareRevoked from "../ShareRevoked";

type ShareTokenPageProps = {
  params: Promise<{
    token: string;
  }>;
  searchParams?: Promise<{
    view?: string;
  }>;
};

export default async function ShareTokenPage({
  params,
  searchParams,
}: ShareTokenPageProps) {
  const { token } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const { resolvedShare } = await getSharePageData(token);

  if (resolvedShare.status === "available") {
    return (
      <>
        <ShareViewer
          design={resolvedShare.design}
          shareToken={token}
          studioSeedToken={resolvedShare.studioSeedToken}
          initialTab={parseEditorView(resolvedSearchParams?.view) ?? "2d"}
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

  notFound();
}
