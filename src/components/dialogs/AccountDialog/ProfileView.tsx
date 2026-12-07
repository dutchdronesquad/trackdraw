import { accountInteractionClassName } from "./interaction-style";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  AccountDialogError,
  AccountDialogLoading,
  AccountDialogNotSignedIn,
} from "./shared";
import { getDisplayName } from "./utils";
import { LanguagePicker } from "@/components/LanguagePicker";
import { useTranslations } from "next-intl";

type ProfileUser = {
  email?: string | null;
  name?: string | null;
};

type ProfileViewProps = {
  autoSave?: boolean;
  isPending: boolean;
  isMobile: boolean;
  user: ProfileUser | null;
  name: string;
  saving: boolean;
  changingEmail: boolean;
  hasNameChanged: boolean;
  error: string | null;
  onNameChange: (name: string) => void;
  onResetError: () => void;
  onSave: () => void;
};

export function AccountProfileView({
  autoSave = false,
  isPending,
  isMobile,
  user,
  name,
  saving,
  changingEmail,
  hasNameChanged,
  error,
  onNameChange,
  onResetError,
  onSave,
}: ProfileViewProps) {
  const t = useTranslations("dialogs");
  const tCommon = useTranslations("common");

  if (isPending) {
    return <AccountDialogLoading />;
  }

  if (!user) {
    return <AccountDialogNotSignedIn />;
  }

  return (
    <div className={autoSave ? "desktop-settings-profile" : "space-y-6"}>
      <div className="flex items-center gap-4">
        <span className="bg-foreground text-background flex size-12 shrink-0 items-center justify-center rounded-full text-sm font-medium">
          {user.name?.trim()?.[0]?.toUpperCase() ??
            user.email?.trim()?.[0]?.toUpperCase() ??
            "T"}
        </span>
        <div className="min-w-0">
          <p className="text-base leading-snug font-medium">
            {getDisplayName(user)}
          </p>
          <p className="text-muted-foreground mt-0.5 text-sm">
            {user.email ?? t("account.profile.fallback.noAccountEmail")}
          </p>
        </div>
      </div>

      <div className="border-border/60 space-y-4 border-t pt-5">
        <label className="block">
          <span className="mb-2 block text-sm font-medium">
            {t("account.profile.displayName.label")}
          </span>
          <Input
            type="text"
            autoComplete="name"
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            onBlur={() => {
              if (autoSave && hasNameChanged && !saving) onSave();
            }}
            onKeyDown={(event) => {
              if (autoSave && event.key === "Enter") event.currentTarget.blur();
            }}
            disabled={saving}
            aria-busy={saving}
            placeholder={t("account.profile.displayName.placeholder")}
            className="h-9 rounded-lg px-3 shadow-none"
          />
        </label>

        {!autoSave && (
          <div
            className={cn(
              "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
              isMobile && "flex-col gap-2"
            )}
          >
            <Button
              type="button"
              onClick={onSave}
              disabled={saving || changingEmail || !hasNameChanged}
              className={cn("h-8 rounded-lg px-2.5", isMobile && "w-full")}
            >
              {saving
                ? t("account.profile.status.saving")
                : tCommon("actions.saveChanges")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onNameChange(user.name ?? "");
                onResetError();
              }}
              disabled={saving || changingEmail || !hasNameChanged}
              className={cn(
                "h-8 rounded-lg px-2.5",
                isMobile &&
                  "text-muted-foreground hover:text-foreground w-full border-0 bg-transparent shadow-none"
              )}
            >
              {tCommon("actions.reset")}
            </Button>
          </div>
        )}
      </div>

      <AccountDialogError error={error} />

      <div className="border-border/60 flex items-center justify-between gap-4 border-t pt-5">
        <div>
          <p className="text-sm font-medium">{tCommon("labels.language")}</p>
          <p className="text-muted-foreground mt-0.5 text-xs">
            {t("account.profile.language.description")}
          </p>
        </div>
        <LanguagePicker
          variant="full"
          className="h-9 w-40"
          contentClassName={accountInteractionClassName}
        />
      </div>
    </div>
  );
}
