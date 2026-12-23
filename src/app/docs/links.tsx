import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { developersUrl } from "@/lib/developers-url";
import type { ReactNode } from "react";

export function GuideLink({
  slug,
  children,
  className,
  onClick,
  current,
}: {
  slug: string;
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  current?: boolean;
}) {
  return (
    <Link
      to="/docs/$"
      params={{ _splat: slug }}
      preload={false}
      aria-current={current ? "page" : undefined}
      className={className}
      onClick={onClick}
    >
      {children}
    </Link>
  );
}
export function Studio({
  outline = false,
  compact = false,
}: {
  outline?: boolean;
  compact?: boolean;
}) {
  const t = useTranslations("landing");
  return (
    <Button
      asChild
      variant={outline ? "outline" : "default"}
      className={outline ? "h-10 rounded-full bg-transparent" : "doc-primary"}
    >
      <Link to="/studio" target="_blank" rel="noopener" preload={false}>
        {compact ? (
          <>
            <span className="md:hidden">{t("docs.studio")}</span>
            <span className="hidden md:inline">{t("header.openStudio")}</span>
          </>
        ) : (
          t("header.openStudio")
        )}
        <ArrowRight size={16} />
      </Link>
    </Button>
  );
}
const destinations: Record<string, string> = {
  developers: developersUrl,
  assistantSetup:
    "https://github.com/dutchdronesquad/trackdraw/blob/main/docs/mcp.md#quick-start",
  connections: "/mcp/connections",
};
export function Action({
  name,
  plain = false,
}: {
  name: string;
  plain?: boolean;
}) {
  const t = useTranslations("landing.docs");
  if (name === "studio") return <Studio />;
  const content = (
    <>
      {t(name)}
      <ArrowUpRight size={15} />
    </>
  );
  const style = plain
    ? "flex shrink-0 whitespace-nowrap items-center gap-1 text-muted-foreground hover:text-foreground text-sm"
    : "inline-flex gap-2 items-center rounded-full border px-4 py-2 text-sm font-medium hover:bg-muted";
  return name === "connections" ? (
    <Link className={style} to="/mcp/connections" preload={false}>
      {content}
    </Link>
  ) : (
    <a
      className={style}
      target="_blank"
      rel="noopener noreferrer"
      href={destinations[name]}
    >
      {content}
    </a>
  );
}
