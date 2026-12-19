import { motion, useInView } from "framer-motion";
import { useTranslations } from "use-intl";
import { useRef } from "react";
import { cn } from "@/lib/utils";

// ── Section screenshot — quiet frame, natural image proportions ──
export function Screenshot({
  src,
  alt,
  presentation = "screen",
  frameClassName = "",
  imageClassName = "",
  className = "",
}: {
  src: string;
  alt: string;
  presentation?: "screen" | "phone";
  frameClassName?: string;
  imageClassName?: string;
  className?: string;
}) {
  const isPhone = presentation === "phone";
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className={`relative ${className}`}
    >
      <div
        className={cn(
          "relative border shadow-[0_20px_48px_-24px_rgba(15,23,42,0.35)]",
          isPhone
            ? "rounded-[1.8rem] border-slate-700 bg-slate-800 p-[3px] dark:border-slate-600"
            : "rounded-[1.15rem] border-slate-900/10 bg-white/80 p-1.5 dark:border-white/12 dark:bg-slate-900/70",
          frameClassName
        )}
      >
        <div
          className={cn(
            "overflow-hidden ring-1 ring-black/5 dark:ring-white/10",
            isPhone ? "rounded-[1.55rem]" : "rounded-xl"
          )}
        >
          <img
            src={src}
            alt={alt}
            loading="lazy"
            decoding="async"
            className={`block h-auto w-full ${imageClassName}`}
          />
        </div>
      </div>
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
