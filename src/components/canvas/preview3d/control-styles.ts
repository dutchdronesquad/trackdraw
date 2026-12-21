export const previewControlGroup =
  "absolute top-3 flex rounded-xl border border-sky-200/16 bg-slate-950/72 p-[3px] shadow-[0_12px_32px_rgba(15,23,42,0.28)] backdrop-blur-md select-none";

export type PreviewControlVariant = "overlay" | "drawer" | "menu";

export const segmentGroup = {
  overlay: "rounded-lg bg-white/8",
  drawer: "border-border/70 bg-sidebar/90 h-11 rounded-lg border",
  menu: "bg-muted h-8 rounded-md",
};

export const segmentButton = {
  overlay:
    "h-7 focus-visible:ring-sky-200/60 aria-pressed:bg-white/16 aria-pressed:text-white text-sky-50/70 hover:text-white",
  drawer:
    "focus-visible:ring-ring/50 border border-transparent text-muted-foreground hover:text-foreground aria-pressed:border-brand-primary/60 aria-pressed:bg-brand-primary/38 aria-pressed:text-foreground aria-pressed:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]",
  menu: "focus-visible:ring-ring/50 rounded-sm text-muted-foreground hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs",
};
