import { Box, FolderOpen, Link, PanelsTopLeft, X } from "lucide-react";
import { useRef } from "react";
import { useTranslations } from "use-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { MobileDrawer } from "@/components/MobileDrawer";
import { DrawerDescription } from "@/components/ui/drawer";
import { useTheme } from "@/hooks/useTheme";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import styles from "./StudioWelcomeDialog.module.css";

interface StudioWelcomeDialogProps {
  isMobile: boolean;
  open: boolean;
  onDismiss: () => void;
  onOpenProject: () => void;
}

// Course at an angle, pilot view through a gate, and the course from above.
// Each theme has its own captures; mobile uses taller 780 x 602 crops.
const WELCOME_SLIDES = ["course", "pilot", "overhead"] as const;

const WELCOME_POINTS = [
  ["layout", PanelsTopLeft],
  ["fly", Box],
  ["share", Link],
] as const;

function WelcomeHeader({ isMobile }: { isMobile: boolean }) {
  const theme = useTheme();
  const suffix = isMobile ? "-mobile" : "";
  return (
    <div className={styles.hero} aria-hidden="true">
      {WELCOME_SLIDES.map((slide) => (
        <img
          key={slide}
          src={`/assets/welcome/${slide}-${theme}${suffix}.webp`}
          alt=""
          width={isMobile ? 780 : 1120}
          height={isMobile ? 602 : 518}
          decoding="async"
          className={styles.slide}
        />
      ))}
      <div className={styles.fade} />
      <div className={styles.progress}>
        {WELCOME_SLIDES.map((slide) => (
          <span key={slide}>
            <i />
          </span>
        ))}
      </div>
    </div>
  );
}

export function StudioWelcomeDialog({
  isMobile,
  open,
  onDismiss,
  onOpenProject,
}: StudioWelcomeDialogProps) {
  const t = useTranslations("editor.welcome");
  const startRef = useRef<HTMLButtonElement>(null);
  if (!open) return null;

  const introduction = (
    <div className={isMobile ? "px-5 pt-0.5 pb-6" : "px-8 pt-1 pb-7"}>
      {isMobile ? (
        <h2 className="text-foreground text-[21px] leading-tight font-semibold tracking-[-0.015em]">
          {t("title")}
        </h2>
      ) : (
        <DialogTitle className="text-foreground text-[22px] leading-tight font-semibold tracking-[-0.015em]">
          {t("title")}
        </DialogTitle>
      )}
      {isMobile ? (
        <DrawerDescription className="text-muted-foreground mt-2 text-[14.5px] leading-[1.55]">
          {t("lead")}
        </DrawerDescription>
      ) : (
        <DialogDescription className="mt-2 text-[14.5px] leading-[1.55]">
          {t("lead")}
        </DialogDescription>
      )}
      <ul
        className={cn(
          "grid text-[13px] leading-[1.45]",
          isMobile ? "mt-5 mb-[22px] gap-3" : "mt-6 mb-[26px] grid-cols-3 gap-4"
        )}
      >
        {WELCOME_POINTS.map(([key, Icon]) => (
          <li key={key} className={cn(isMobile && "flex items-start gap-3")}>
            {isMobile ? <WelcomePointIcon Icon={Icon} /> : null}
            <div>
              <span className="text-foreground mb-1 flex items-center gap-2 text-[13.5px] font-semibold">
                {isMobile ? null : <WelcomePointIcon Icon={Icon} />}
                {t(`${key}.title`)}
              </span>
              <p className="text-muted-foreground">{t(`${key}.description`)}</p>
            </div>
          </li>
        ))}
      </ul>
      <div
        className={cn("flex gap-2.5", isMobile ? "flex-col" : "items-center")}
      >
        <Button
          ref={startRef}
          onClick={onDismiss}
          className={cn(
            "bg-foreground text-background hover:bg-foreground/90 rounded-[11px] px-5 font-semibold shadow-none",
            isMobile ? "h-12 text-[15px]" : "h-[42px]"
          )}
        >
          {t("start")}
        </Button>
        <Button
          variant="outline"
          onClick={onOpenProject}
          className={cn(
            "rounded-[11px] bg-transparent px-5 shadow-none",
            isMobile ? "h-12 text-[15px]" : "h-[42px]"
          )}
        >
          <FolderOpen aria-hidden="true" />
          {t("open")}
        </Button>
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <MobileDrawer
        open
        onOpenChange={(open) => {
          if (!open) onDismiss();
        }}
        title={t("title")}
        headerless
        handleOnly={false}
        bodyClassName="p-0"
        contentClassName={cn("max-h-[96dvh]", styles.sheet)}
      >
        <WelcomeHeader isMobile />
        {introduction}
      </MobileDrawer>
    );
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onDismiss();
      }}
    >
      <DialogContent
        onOpenAutoFocus={(event) => {
          // Land on the primary action instead of the close button on the image.
          event.preventDefault();
          startRef.current?.focus();
        }}
        className="bg-card max-h-[94dvh] w-[calc(100%-2.5rem)] max-w-[560px] gap-0 overflow-y-auto rounded-[22px] p-0 sm:rounded-[22px] [&>button:last-child]:hidden"
      >
        <div className="relative">
          <WelcomeHeader isMobile={false} />
          <Button
            variant="ghost"
            size="icon"
            className={styles.close}
            onClick={onDismiss}
            aria-label={t("dismiss")}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
        {introduction}
      </DialogContent>
    </Dialog>
  );
}

function WelcomePointIcon({
  Icon,
}: {
  Icon: (typeof WELCOME_POINTS)[number][1];
}) {
  return (
    <span className="bg-brand-primary/10 text-brand-primary grid size-[26px] shrink-0 place-items-center rounded-lg [&_svg]:size-[15px]">
      <Icon aria-hidden="true" />
    </span>
  );
}
