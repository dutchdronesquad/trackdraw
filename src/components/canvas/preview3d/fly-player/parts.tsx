import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import * as SliderPrimitive from "@radix-ui/react-slider";
import { Check, type LucideIcon } from "lucide-react";
import { s } from "./context";

/*
 * The player can be the fullscreen element, and the browser then paints
 * nothing outside it. So its tooltips and menus stay inside the player
 * instead of going through the portals of the shared components.
 */

export function Tip({ label, shortcut }: { label: string; shortcut?: string }) {
  return (
    <span className={s("tip")} aria-hidden="true">
      {label}
      {shortcut && <kbd>{shortcut}</kbd>}
    </span>
  );
}

export function PlayerButton({
  icon: Icon,
  label,
  shortcut,
  keys = shortcut,
  expanded,
  className,
  tip = "above",
  onClick,
  children,
}: {
  icon?: LucideIcon;
  label: string;
  shortcut?: string;
  keys?: string;
  expanded?: boolean;
  className?: string;
  tip?: "above" | "below" | "left" | "end";
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      className={s("btn", className)}
      aria-label={label}
      aria-expanded={expanded}
      aria-keyshortcuts={keys}
      data-tip={tip}
      onClick={onClick}
    >
      {Icon && <Icon aria-hidden="true" />}
      {children}
      <Tip label={label} shortcut={shortcut} />
    </button>
  );
}

export function PlayerMenu<T extends string | number>({
  label,
  value,
  options,
  onPick,
  className,
  children,
}: {
  label: string;
  value: T;
  options: { value: T; text: string; note?: string }[];
  onPick: (value: T) => void;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    root.current
      ?.querySelector<HTMLElement>("[aria-checked=true]")
      ?.focus({ preventScroll: true });
    function outside(event: Event) {
      if (!(event.target instanceof Node)) return;
      if (!root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [open]);
  function onKeyDown(event: KeyboardEvent) {
    if (!open) return;
    if (event.key === "Tab") return setOpen(false);
    const items = Array.from(
      root.current?.querySelectorAll<HTMLElement>("[role=menuitemradio]") ?? []
    );
    const at = items.findIndex((item) => item === document.activeElement);
    const to = {
      ArrowDown: at + 1,
      ArrowUp: at - 1,
      Home: 0,
      End: items.length - 1,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    items[(to + items.length) % items.length]?.focus();
  }
  return (
    <div
      ref={root}
      className={s("menu", className)}
      data-player-menu={open ? "open" : undefined}
      onKeyDown={onKeyDown}
    >
      <button
        type="button"
        className={s("btn text")}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        data-menu-trigger
        data-tip={open ? "none" : "above"}
        onClick={() => setOpen(!open)}
      >
        {children}
        <Tip label={label} />
      </button>
      {open && (
        <div role="menu" aria-label={label} className={s("pop")}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="menuitemradio"
              aria-checked={option.value === value}
              onClick={() => {
                onPick(option.value);
                setOpen(false);
                root.current?.querySelector("button")?.focus();
              }}
            >
              <Check aria-hidden="true" />
              {option.text}
              {option.note && <small>{option.note}</small>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function PlayerSlider({
  label,
  text,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  text: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className={s("slider")}>
      <span>
        {label}
        <output>{text}</output>
      </span>
      <SliderPrimitive.Root
        className={s("sliderRoot")}
        value={[value]}
        min={min}
        max={max}
        step={1}
        onValueChange={([next]) => {
          if (typeof next === "number") onChange(next);
        }}
      >
        <SliderPrimitive.Track className={s("sliderTrack")}>
          <SliderPrimitive.Range className={s("sliderRange")} />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          className={s("sliderThumb")}
          aria-label={label}
          aria-valuetext={text}
        />
      </SliderPrimitive.Root>
    </div>
  );
}

export function PlayerToggle({
  label,
  note,
  shortcut,
  on,
  disabled,
  onChange,
}: {
  label: string;
  note?: string;
  shortcut?: string;
  on: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      aria-keyshortcuts={shortcut}
      disabled={disabled}
      className={s("toggle")}
      onClick={() => onChange(!on)}
    >
      <span>
        {label}
        {note && <small>{note}</small>}
      </span>
      <i aria-hidden="true" />
    </button>
  );
}

export function PlayerSegment<T extends string | number>({
  label,
  value,
  options,
  disabled,
  onPick,
}: {
  label: string;
  value: T;
  options: { value: T; text: string; icon?: LucideIcon }[];
  disabled?: boolean;
  onPick: (value: T) => void;
}) {
  return (
    <div className={s("field")} role="group" aria-label={label}>
      <span>{label}</span>
      <div
        className={s("seg")}
        style={
          {
            "--n": options.length,
            "--i": options.findIndex((option) => option.value === value),
          } as CSSProperties
        }
      >
        {options.map(({ value: option, text, icon: Icon }) => (
          <button
            key={option}
            type="button"
            disabled={disabled}
            aria-pressed={option === value}
            onClick={() => onPick(option)}
          >
            {Icon && <Icon aria-hidden="true" />}
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
