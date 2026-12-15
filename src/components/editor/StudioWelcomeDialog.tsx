import { ArrowRight, Box, FolderOpen, Route, Share2, X } from "lucide-react";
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
import styles from "./StudioWelcomeDialog.module.css";

interface StudioWelcomeDialogProps {
  isMobile: boolean;
  open: boolean;
  onDismiss: () => void;
  onOpenProject: () => void;
}

// Temporary product screenshots. Replace each theme slot with the six final
// course / pilot / overhead WebP captures when applying the approved design.
const WELCOME_SLIDES = [
  {
    id: "course",
    light: "/assets/screenshots/editor-3d-light.jpg",
    dark: "/assets/screenshots/editor-3d-light.jpg",
  },
  {
    id: "pilot",
    light: "/assets/screenshots/editor-3d-flythroug.png",
    dark: "/assets/screenshots/editor-3d-flythroug.png",
  },
  {
    id: "overhead",
    light: "/assets/screenshots/editor-layout-light.jpg",
    dark: "/assets/screenshots/editor-layout-light.jpg",
  },
] as const;

function WelcomeHeader() {
  const theme = useTheme();
  return (
    <div className={styles.hero} aria-hidden="true">
      {WELCOME_SLIDES.map((slide) => (
        <div key={slide.id} className={styles.slide}>
          <img
            src={slide[theme]}
            alt=""
            width={1120}
            height={518}
            className="size-full object-cover"
          />
        </div>
      ))}
      <div className={styles.shade} />
      <div className={styles.progress}>
        {[0, 1, 2].map((index) => (
          <span key={index}>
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
  if (!open) return null;

  const introduction = (
    <div className="px-6 pt-6 pb-7 lg:px-8 lg:pt-7 lg:pb-8">
      {isMobile ? (
        <h2 className="text-foreground text-2xl font-semibold tracking-tight">
          {t("title")}
        </h2>
      ) : (
        <DialogTitle className="text-foreground text-[26px] leading-tight font-semibold tracking-tight">
          {t("title")}
        </DialogTitle>
      )}
      {isMobile ? (
        <DrawerDescription className="text-muted-foreground mt-3 text-sm leading-relaxed">
          {t("lead")}
        </DrawerDescription>
      ) : (
        <DialogDescription className="mt-3 text-sm leading-relaxed">
          {t("lead")}
        </DialogDescription>
      )}
      <ul className="my-6 space-y-4 lg:my-7">
        {(
          [
            ["layout", Box],
            ["fly", Route],
            ["share", Share2],
          ] as const
        ).map(([key, Icon]) => (
          <li key={key} className="flex items-start gap-3">
            <Icon
              className="text-primary mt-0.5 size-[18px] shrink-0"
              aria-hidden="true"
            />
            <div className="text-sm leading-5">
              <span className="text-foreground font-medium">
                {t(`${key}.title`)}
              </span>
              <p className="text-muted-foreground mt-0.5">
                {t(`${key}.description`)}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2.5 lg:flex-row lg:gap-3">
        <Button size="lg" onClick={onDismiss} className="lg:flex-1">
          {t("start")}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
        <Button
          size="lg"
          variant="outline"
          onClick={onOpenProject}
          className="lg:flex-1"
        >
          <FolderOpen className="size-4" aria-hidden="true" />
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
        contentClassName="max-h-[96dvh]"
      >
        <div className="mt-3">
          <WelcomeHeader />
        </div>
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
      <DialogContent className="bg-card max-h-[94dvh] w-[calc(100%-2.5rem)] max-w-[560px] gap-0 overflow-y-auto rounded-3xl p-0 sm:rounded-3xl [&>button:last-child]:hidden">
        <div className="relative">
          <WelcomeHeader />
          <Button
            variant="secondary"
            size="icon"
            className="absolute top-4 right-4 rounded-full bg-black/35 text-white hover:bg-black/50"
            onClick={onDismiss}
            aria-label={t("dismiss")}
          >
            <X className="size-4" />
          </Button>
        </div>
        {introduction}
      </DialogContent>
    </Dialog>
  );
}
