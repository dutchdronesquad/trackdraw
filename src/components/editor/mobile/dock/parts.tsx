import type { ComponentProps, ReactNode } from "react";
import { ChevronUp, Undo2, type LucideIcon } from "lucide-react";
import { useTranslations } from "use-intl";
import { cn } from "@/lib/utils";

const focus =
  "focus-visible:ring-ring outline-none focus-visible:ring-2 cursor-pointer disabled:cursor-default disabled:opacity-35 motion-safe:transition-[background-color,transform] motion-safe:active:scale-95";

/** An icon with its label below it. Used for every action in the dock. */
export function DockAction({
  icon: Icon,
  label,
  tone,
  className,
  children,
  ...props
}: ComponentProps<"button"> & {
  icon: LucideIcon;
  label: string;
  tone?: "danger" | "warning";
}) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        focus,
        "text-muted-foreground active:bg-muted aria-pressed:bg-brand-primary/16 aria-pressed:ring-brand-primary/45 aria-pressed:text-foreground relative flex h-13 min-w-11 flex-1 flex-col items-center justify-center gap-1 rounded-[10px] text-xs aria-pressed:ring-1 aria-pressed:ring-inset",
        tone === "danger" && "text-destructive",
        className
      )}
    >
      <Icon
        aria-hidden
        className={cn(
          "text-foreground size-5.5 shrink-0",
          tone === "danger" && "text-destructive",
          tone === "warning" && "text-amber-700 dark:text-amber-400"
        )}
        strokeWidth={1.9}
      />
      <span className="max-w-full truncate px-0.5">{label}</span>
      {children}
    </button>
  );
}

export function DockIconButton({
  className,
  ...props
}: ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        focus,
        "active:bg-muted grid size-11 shrink-0 place-items-center rounded-[10px]",
        className
      )}
    />
  );
}

export function DockPill({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        focus,
        "border-border bg-card active:bg-muted aria-pressed:border-brand-primary/50 aria-pressed:bg-brand-primary/16 flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-[11px] border px-3 text-sm font-semibold whitespace-nowrap [&_svg]:size-4.5",
        className
      )}
    />
  );
}

export function DockTitle({
  title,
  detail,
}: {
  title: ReactNode;
  detail?: ReactNode;
}) {
  return (
    <div role="status" className="min-w-0 flex-1 text-left">
      <strong className="block truncate text-[17px] leading-5.5 font-semibold tracking-tight">
        {title}
      </strong>
      {detail ? (
        <span className="text-muted-foreground block truncate text-[13px] leading-4.5 tabular-nums">
          {detail}
        </span>
      ) : null}
    </div>
  );
}

/** Top row of the sheet: what is selected, its value and the way to the details. */
export function DockHeader({
  children,
  expanded,
  onExpandedChange,
}: {
  children: ReactNode;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
}) {
  const t = useTranslations("editor.mobileDock");
  return (
    <div
      data-dock-header=""
      className="bg-card dock-side:rounded-none dock-side:h-13.5 dock-side:pt-2 dock-side:pl-3 relative z-10 flex h-16 shrink-0 touch-none items-center gap-1.5 rounded-t-2xl pt-4.5 pl-4"
    >
      <span
        aria-hidden
        className="bg-border dock-side:hidden absolute top-2 left-1/2 h-1 w-8.5 -translate-x-1/2 rounded-full"
      />
      {children}
      {onExpandedChange && (
        <DockIconButton
          aria-expanded={!!expanded}
          aria-label={t(expanded ? "closeDetails" : "openDetails")}
          onClick={() => onExpandedChange(!expanded)}
        >
          <ChevronUp
            aria-hidden
            className={cn(
              "text-muted-foreground size-5 motion-safe:transition-transform",
              expanded && "rotate-180"
            )}
          />
        </DockIconButton>
      )}
    </div>
  );
}

/** Bottom row of the sheet. Undo is always left, the way out always right. */
export function DockBar({
  children,
  undo,
  undoLabel,
  canUndo,
  done,
}: {
  children: ReactNode;
  undo: () => void;
  undoLabel?: string;
  canUndo: boolean;
  done: { label?: string; quiet?: boolean; onClick: () => void };
}) {
  const t = useTranslations("editor.mobileDock");
  return (
    <div className="bg-card dock-side:w-full dock-side:sticky dock-side:bottom-0 dock-side:mt-auto dock-side:flex-wrap dock-side:justify-between dock-side:gap-y-1.5 dock-side:px-3 dock-side:py-2 flex min-h-15 shrink-0 items-center pr-4 pl-0.5">
      <DockAction
        icon={Undo2}
        label={t("undo")}
        aria-label={undoLabel ?? t("undo")}
        disabled={!canUndo}
        onClick={undo}
        className="w-14 flex-none max-[359px]:w-11"
      />
      <div className="dock-side:order-first dock-side:basis-full dock-side:flex-wrap flex min-w-0 flex-1 items-center">
        {children}
      </div>
      <button
        type="button"
        onClick={done.onClick}
        className={cn(
          focus,
          "ml-1 h-11 min-w-16 shrink-0 rounded-[11px] px-4 text-[15px] font-semibold",
          done.quiet
            ? "bg-muted text-foreground"
            : "bg-foreground text-background"
        )}
      >
        {done.label ?? t("done")}
      </button>
    </div>
  );
}

/** Scrollable layer between the header and the control. */
export function DockDetails({ children }: { children: ReactNode }) {
  return (
    <div
      data-dock-details=""
      className="dock-side:max-h-none dock-side:flex-1 border-border relative mt-1.5 mb-1 max-h-[36dvh] min-h-0 shrink-0 overflow-y-auto overscroll-contain border-y"
    >
      {children}
    </div>
  );
}

/** The one thing to drag. Swiping the sheet down hides it, the actions stay. */
export function DockControl({ children }: { children: ReactNode }) {
  return (
    <div
      data-dock-control=""
      className="shrink-0 group-data-[low=true]/dock:hidden"
    >
      {children}
    </div>
  );
}
