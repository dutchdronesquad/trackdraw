import { motion, useInView } from "framer-motion";
import { useTranslations } from "use-intl";
import { useRef, type ReactNode } from "react";
import { LockKeyhole } from "lucide-react";
import { cn } from "@/lib/utils";
import styles from "./Screenshot.module.css";

type ScreenAccent = "blue" | "purple" | "green" | "orange";

export function ScreenFrame({
  children,
  presentation = "screen",
  accent = "blue",
  className,
}: {
  children: ReactNode;
  presentation?: "screen" | "phone";
  accent?: ScreenAccent;
  className?: string;
}) {
  const isPhone = presentation === "phone";

  return (
    <div
      className={cn(styles.stage, className)}
      data-accent={accent}
      data-presentation={presentation}
    >
      <div
        className={cn(styles.frame, isPhone ? styles.phone : styles.browser)}
      >
        {isPhone ? (
          <div className={styles.phoneTop} aria-hidden="true">
            <span className={styles.speaker} />
            <span className={styles.camera} />
          </div>
        ) : (
          <div className={styles.browserChrome} aria-hidden="true">
            <div className={styles.windowControls}>
              <span />
              <span />
              <span />
            </div>
            <div className={styles.address}>
              <LockKeyhole size={10} strokeWidth={1.5} />
              <span>{"trackdraw.app"}</span>
            </div>
            <span className={styles.browserMenu}>
              <span />
              <span />
            </span>
          </div>
        )}
        <div className={styles.display}>{children}</div>
        {isPhone ? (
          <div className={styles.phoneBottom} aria-hidden="true">
            <span />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function Screenshot({
  src,
  alt,
  presentation = "screen",
  accent = "blue",
  imageClassName,
  className,
}: {
  src: string;
  alt: string;
  presentation?: "screen" | "phone";
  accent?: ScreenAccent;
  imageClassName?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      <ScreenFrame presentation={presentation} accent={accent}>
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          className={cn("block h-auto w-full", imageClassName)}
        />
      </ScreenFrame>
    </motion.div>
  );
}

export function ScreenshotPlaceholder({
  title,
  filename,
  note,
  badge,
  aspect = "landscape",
  accentClassName = "from-brand-primary/16 via-brand-primary/6 to-transparent",
  frameClassName = "",
  className = "",
}: {
  title: string;
  filename: string;
  note: string;
  badge?: string;
  aspect?: "landscape" | "portrait";
  accentClassName?: string;
  frameClassName?: string;
  className?: string;
}) {
  const t = useTranslations("landing.screenshotPlaceholder");
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const isPortrait = aspect === "portrait";

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 28 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
      className={`relative ${className}`}
    >
      <div
        className={`border-border/60 bg-card/35 from-background via-muted/18 to-background relative overflow-hidden rounded-[1.75rem] border bg-linear-to-br shadow-[0_24px_60px_rgba(0,0,0,0.18)] ring-1 ring-white/5 ${frameClassName}`}
      >
        <div className={`h-16 bg-linear-to-br ${accentClassName}`} />

        <div className="px-5 py-5">
          <div
            className={`border-border/60 bg-background/55 relative overflow-hidden rounded-[1.35rem] border border-dashed ${
              isPortrait
                ? "mx-auto aspect-9/18 max-w-62.5"
                : "aspect-16/10 w-full"
            }`}
          >
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.03),rgba(255,255,255,0.01))]" />
            {isPortrait ? (
              <div className="bg-foreground/12 absolute top-3 left-1/2 h-2.5 w-20 -translate-x-1/2 rounded-full" />
            ) : null}
            <div className="border-border/50 absolute inset-x-4 top-4 h-10 rounded-xl border border-dashed" />
            <div className="border-border/50 absolute right-4 bottom-4 left-4 h-14 rounded-xl border border-dashed opacity-80" />
          </div>

          <div className="mt-4 flex items-center gap-2">
            <p className="text-muted-foreground text-[10px] font-semibold tracking-[0.18em] uppercase">
              {t("label")}
            </p>
            {badge ? (
              <span className="border-border/60 bg-muted/65 text-muted-foreground rounded-full border px-2 py-0.5 text-[9px] font-semibold tracking-[0.12em] uppercase">
                {badge}
              </span>
            ) : null}
          </div>

          <h3 className="text-foreground mt-3 text-lg font-semibold tracking-tight">
            {title}
          </h3>
          <p className="text-muted-foreground mt-2 text-sm leading-6">{note}</p>

          <div className="border-border/60 bg-background/72 mt-4 rounded-2xl border px-3 py-2.5 backdrop-blur-xs">
            <p className="text-muted-foreground text-[10px] tracking-[0.16em] uppercase">
              {t("plannedAsset")}
            </p>
            <p className="text-foreground mt-1 font-mono text-sm">{filename}</p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
