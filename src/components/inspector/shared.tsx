import { InspectorPosition } from "./views/layout";
import { createContext, useContext, useEffect, useId, useState } from "react";
import type { ReactNode } from "react";
import { useHistorySession } from "@/hooks/account/useHistorySession";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { useSessionActions } from "@/store/actions";
import {
  formatMeasurementInputValue,
  parseMeasurementInput,
  type MeasurementUnitSystem,
} from "@/lib/track/units";
import { ChevronDown } from "lucide-react";

export const fmt = (value: number | null | undefined) =>
  Number(
    (typeof value === "number" && Number.isFinite(value) ? value : 0).toFixed(2)
  );

const RowLabelContext = createContext<string | undefined>(undefined);

export function useInspectorInputBatch() {
  const { beginInteraction, endInteraction, pauseHistory, resumeHistory } =
    useSessionActions();
  const { startSession, finishSession, cancelSession } = useHistorySession({
    beginInteraction,
    endInteraction,
    pauseHistory,
    resumeHistory,
  });

  const startBatch = () => {
    startSession();
  };

  const finishBatch = () => {
    finishSession();
  };

  useEffect(
    () => () => {
      cancelSession();
    },
    [cancelSession]
  );

  return {
    startBatch,
    finishBatch,
    commitBatch: finishSession,
  };
}

export function PanelHeader({
  title,
  actions,
}: {
  title: string;
  actions?: ReactNode;
}) {
  return (
    <div className="border-border/60 bg-card/95 supports-backdrop-filter:bg-card/90 sticky top-0 z-10 flex h-11 shrink-0 items-center justify-between border-b px-4 backdrop-blur lg:h-9 lg:px-3">
      <span className="text-foreground/80 text-xs font-medium tracking-widest uppercase lg:text-[13px]">
        {title}
      </span>
      {actions && <div className="flex gap-1 lg:gap-0.5">{actions}</div>}
    </div>
  );
}

export function Row({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const labelId = useId();

  return (
    <div className="flex min-h-9 items-center gap-3 py-1 lg:min-h-8 lg:py-0.5">
      <span
        id={labelId}
        className="text-muted-foreground w-19.5 shrink-0 text-[13px] tracking-[0.02em] lg:w-22"
      >
        {label}
      </span>
      <RowLabelContext.Provider value={label}>
        <div aria-labelledby={labelId} className="min-w-0 flex-1">
          {children}
        </div>
      </RowLabelContext.Provider>
    </div>
  );
}

export function Section({
  title,
  children,
  className,
  collapsible = true,
  defaultOpen = true,
  summary,
}: {
  title: string;
  children: ReactNode;
  className?: string;
  collapsible?: boolean;
  defaultOpen?: boolean;
  /** Short status shown at the end of the section header. */
  summary?: ReactNode;
}) {
  const contentId = useId();
  const panel = useContext(InspectorPosition);
  const sectionKey =
    panel && panel.key !== "selection"
      ? JSON.stringify([panel.key, title, defaultOpen])
      : undefined;
  const [openState, setOpenState] = useState(() => ({
    defaultOpen,
    open:
      (sectionKey ? panel?.sections.get(sectionKey) : undefined) ?? defaultOpen,
  }));
  const open =
    openState.defaultOpen === defaultOpen ? openState.open : defaultOpen;
  const isOpen = !collapsible || open;

  return (
    <div
      className={cn(
        "border-border/20 border-t pt-3 first:border-t-0 first:pt-0",
        isOpen && className
      )}
    >
      {collapsible ? (
        <button
          type="button"
          onClick={() => {
            if (sectionKey) panel?.sections.set(sectionKey, !open);
            setOpenState({ defaultOpen, open: !open });
          }}
          aria-expanded={isOpen}
          aria-controls={contentId}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/40 mb-2 flex min-h-9 w-full shrink-0 items-center justify-between gap-3 rounded-sm text-left text-[13px] font-medium tracking-[0.12em] uppercase transition-colors focus-visible:ring-2 focus-visible:outline-hidden lg:min-h-8"
        >
          <span>{title}</span>
          <span className="flex shrink-0 items-center gap-2">
            {summary}
            <ChevronDown
              className={cn(
                "size-3.5 shrink-0 transition-transform",
                !isOpen && "-rotate-90"
              )}
            />
          </span>
        </button>
      ) : (
        <p className="text-muted-foreground mb-2 flex shrink-0 items-center justify-between gap-3 text-[13px] font-medium tracking-[0.12em] uppercase">
          <span>{title}</span>
          {summary}
        </p>
      )}
      <div
        id={contentId}
        hidden={!isOpen}
        className={cn(
          "space-y-1 lg:space-y-0.5",
          isOpen && className && "flex min-h-0 flex-1 flex-col"
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function Num({
  value,
  onChange,
  step = 0.1,
  min,
  max,
  ariaLabel,
}: {
  value: number;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
  max?: number;
  ariaLabel?: string;
}) {
  const { startBatch, finishBatch } = useInspectorInputBatch();
  const rowLabel = useContext(RowLabelContext);

  return (
    <Input
      type="number"
      step={step}
      min={min}
      max={max}
      aria-label={ariaLabel ?? rowLabel}
      value={value}
      onFocus={startBatch}
      onBlur={finishBatch}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.currentTarget.blur();
        }
      }}
      onChange={(event) => onChange(+event.target.value)}
      className="bg-background border-border/50 focus-visible:border-ring focus-visible:ring-ring/35 h-8 rounded-md px-2.5 font-mono text-[13px] shadow-none focus-visible:ring-2 lg:h-9 lg:px-2"
    />
  );
}

export function MeasurementNum({
  readOnly,
  valueMeters,
  onClear,
  placeholder,
  unitSystem,
  onChange,
  minMeters,
  maxMeters,
  ariaLabel,
  className,
}: {
  readOnly?: boolean;
  valueMeters: number | undefined;
  onClear?: () => void;
  placeholder?: string;
  unitSystem: MeasurementUnitSystem;
  onChange: (valueMeters: number) => void;
  minMeters?: number;
  maxMeters?: number;
  ariaLabel?: string;
  className?: string;
}) {
  const { startBatch, commitBatch } = useInspectorInputBatch();
  const rowLabel = useContext(RowLabelContext);
  const [draft, setDraft] = useState<string | null>(null);
  const displayValue =
    (readOnly ? null : draft) ??
    (valueMeters === undefined
      ? ""
      : formatMeasurementInputValue(valueMeters, unitSystem));

  const commit = () => {
    if (draft === null) return;
    if (
      valueMeters !== undefined &&
      draft === formatMeasurementInputValue(valueMeters, unitSystem)
    ) {
      setDraft(null);
      return;
    }

    if (onClear && !draft.trim()) {
      if (valueMeters !== undefined) onClear();
      setDraft(null);
      return;
    }
    const parsed = parseMeasurementInput(draft, unitSystem);
    if (parsed === null) {
      setDraft(null);
      return;
    }

    let nextValue = parsed;
    if (typeof minMeters === "number")
      nextValue = Math.max(minMeters, nextValue);
    if (typeof maxMeters === "number")
      nextValue = Math.min(maxMeters, nextValue);
    onChange(nextValue);
    setDraft(null);
  };

  return (
    <Input
      type="text"
      inputMode="decimal"
      aria-label={ariaLabel ?? rowLabel}
      value={displayValue}
      readOnly={readOnly}
      placeholder={placeholder}
      onFocus={() => {
        if (readOnly) return;
        setDraft(displayValue);
        startBatch();
      }}
      onBlur={() => {
        if (readOnly) return;
        // The text draft is local. Resume history before writing the single edit.
        commitBatch(commit);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.currentTarget.blur();
        }
      }}
      onChange={(event) => setDraft(event.target.value)}
      className={cn(
        "bg-background border-border/50 focus-visible:border-ring focus-visible:ring-ring/35 h-8 rounded-md px-2.5 font-mono text-[13px] shadow-none focus-visible:ring-2 lg:h-9 lg:px-2",
        className
      )}
    />
  );
}

export function IconBtn({
  onClick,
  title,
  children,
  danger,
  label,
}: {
  onClick: () => void;
  title: string;
  children: ReactNode;
  danger?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`focus-visible:ring-ring/40 inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md border px-2.5 text-[13px] font-medium transition-colors focus-visible:ring-2 focus-visible:outline-hidden lg:h-9 lg:px-2 ${
        danger
          ? "border-red-500/20 bg-red-500/6 text-red-700 hover:bg-red-500/12 dark:text-red-400"
          : "border-border/50 bg-background text-foreground/82 hover:bg-muted hover:text-foreground"
      }`}
    >
      {children}
      {label ? <span>{label}</span> : null}
    </button>
  );
}

export const inspectorSelectTriggerClass =
  "border-border/45 bg-muted/30 hover:bg-muted/50 focus:ring-ring/35 h-10 w-full rounded-lg px-3 text-[13px] shadow-none transition-colors lg:h-9";
export const inspectorSelectItemClass = "text-[13px]";
