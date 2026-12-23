import type { RegisteredRouter } from "@tanstack/react-router";

import { useTranslations } from "use-intl";
import { Link } from "@tanstack/react-router";
import { buttonVariants } from "@/components/ui/button";
import { LogIn } from "lucide-react";

export function AccountDialogError({ error }: { error: string | null }) {
  if (!error) {
    return null;
  }

  return (
    <div className="rounded-xl border border-rose-500/20 bg-rose-500/8 px-3.5 py-3 text-sm text-rose-700 dark:text-rose-300">
      {error}
    </div>
  );
}

export function AccountDialogLoading() {
  const t = useTranslations("dialogs");
  return (
    <p className="text-muted-foreground text-sm">
      {t("account.shared.loading")}
    </p>
  );
}

export function AccountDialogNotSignedIn() {
  const t = useTranslations("dialogs");
  const tEditor = useTranslations("editor.accountMenu");
  const callbackURL =
    typeof window === "undefined"
      ? "/studio"
      : `${window.location.pathname}${window.location.search}${window.location.hash}`;
  return (
    <div className="border-border/60 bg-background/70 rounded-2xl border p-5">
      <div className="flex items-start gap-3">
        <span className="bg-muted text-foreground flex size-10 shrink-0 items-center justify-center rounded-xl">
          <LogIn className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">
            {t("account.shared.signInTitle")}
          </p>
          <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
            {t("account.shared.signInBody")}
          </p>
          <Link<RegisteredRouter, string, string>
            href={`/login?${new URLSearchParams({ callbackURL })}`}
            preload={false}
            className={buttonVariants({
              variant: "outline",
              className: "mt-3",
            })}
          >
            {tEditor("signIn")}
          </Link>
        </div>
      </div>
    </div>
  );
}
