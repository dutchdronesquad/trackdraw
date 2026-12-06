import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import {
  getShareDescription,
  getShareTitle,
  type ShareTextFallbacks,
} from "@/lib/share";
import { getSharePageData } from "@/lib/server/share-page-data";
import {
  DEFAULT_OG_IMAGE_ALT,
  DEFAULT_SOCIAL_IMAGE,
  DEFAULT_SOCIAL_IMAGE_HEIGHT,
  DEFAULT_SOCIAL_IMAGE_WIDTH,
  SITE_NAME,
} from "@/lib/seo";

type ShareTokenLayoutProps = {
  children: React.ReactNode;
  params: Promise<{
    token: string;
  }>;
};

export async function generateMetadata({
  params,
}: ShareTokenLayoutProps): Promise<Metadata> {
  const t = await getTranslations("share.metadata");
  const tFallback = await getTranslations("share.fallback");
  const { token } = await params;
  const { resolvedShare } = await getSharePageData(token);

  if (resolvedShare.status === "expired") {
    return {
      title: t("expiredTitle"),
      description: t("expiredDescription"),
      robots: {
        index: false,
        follow: true,
      },
    };
  }

  if (resolvedShare.status === "revoked") {
    return {
      title: t("revokedTitle"),
      description: t("revokedDescription"),
      robots: {
        index: false,
        follow: true,
      },
    };
  }

  if (resolvedShare.status === "retired") {
    return {
      title: t("retiredTitle"),
      description: t("retiredDescription"),
      robots: {
        index: false,
        follow: true,
      },
    };
  }

  if (resolvedShare.status !== "available") {
    return {
      title: t("title"),
      description: t("description"),
      robots: {
        index: false,
        follow: true,
      },
    };
  }

  const design = resolvedShare.design;

  const shareTextFallbacks: ShareTextFallbacks = {
    untitledTitle: tFallback("untitled"),
    formatDescription: (title) => tFallback("readOnlyDescription", { title }),
  };
  const title = getShareTitle(design, shareTextFallbacks);
  const description = getShareDescription(design, shareTextFallbacks);
  const encodedToken = encodeURIComponent(token);
  const socialImageUrl = DEFAULT_SOCIAL_IMAGE;
  const socialImage = {
    url: socialImageUrl,
    width: DEFAULT_SOCIAL_IMAGE_WIDTH,
    height: DEFAULT_SOCIAL_IMAGE_HEIGHT,
    alt: DEFAULT_OG_IMAGE_ALT,
  };

  return {
    title,
    description,
    alternates: {
      canonical: `/share/${encodedToken}`,
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url: `/share/${encodedToken}`,
      images: [socialImage],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [socialImageUrl],
    },
    robots: {
      index: false,
      follow: true,
    },
  };
}

export default function ShareTokenLayout({ children }: ShareTokenLayoutProps) {
  return <>{children}</>;
}
