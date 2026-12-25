import { useSyncExternalStore } from "react";
import { useTranslations } from "use-intl";
import { Sun, Moon, Monitor } from "lucide-react";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/AppTooltip";
import {
  parseThemePreference,
  resolveTheme,
  RESOLVED_THEME_COOKIE,
  THEME_COOKIE,
  THEME_COOKIE_MAX_AGE,
  THEME_STORAGE_KEY,
  type ThemePreference,
} from "@/lib/theme";
import { cn } from "@/lib/utils";

const NEXT: Record<ThemePreference, ThemePreference> = {
  light: "dark",
  dark: "system",
  system: "light",
};
const EVENT = "trackdraw-theme";

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function getSnapshot(): ThemePreference {
  try {
    const stored = parseThemePreference(
      localStorage.getItem(THEME_STORAGE_KEY)
    );
    if (stored) return stored;
  } catch {}
  return "system";
}

function applyTheme(theme: ThemePreference) {
  const resolvedTheme = resolveTheme(
    theme,
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
  document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
  document.documentElement.style.colorScheme = resolvedTheme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {}
  document.cookie = `${THEME_COOKIE}=${theme}; Max-Age=${THEME_COOKIE_MAX_AGE}; Path=/; SameSite=Lax`;
  document.cookie = `${RESOLVED_THEME_COOKIE}=${resolvedTheme}; Max-Age=${THEME_COOKIE_MAX_AGE}; Path=/; SameSite=Lax`;
  window.dispatchEvent(new Event(EVENT));
}

const getServerSnapshot = (): ThemePreference => "system";

const icons: Record<ThemePreference, React.ReactNode> = {
  light: <Sun className="size-4" />,
  dark: <Moon className="size-4" />,
  system: <Monitor className="size-4" />,
};

export function ThemeToggle({
  className,
  segmented = false,
}: {
  className?: string;
  segmented?: boolean | "icons";
}) {
  const t = useTranslations("common");
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  if (segmented === "icons")
    return (
      <div
        role="group"
        aria-label={t("labels.theme")}
        className={cn("flex", className)}
      >
        {(["light", "dark", "system"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-label={t(`themeToggle.labels.${value}`)}
            aria-pressed={value === theme}
            className="group text-muted-foreground hover:text-foreground aria-pressed:text-foreground grid size-11 place-items-center transition-colors"
            onClick={() => applyTheme(value)}
          >
            <span className="group-aria-pressed:bg-muted grid size-9 place-items-center rounded-lg transition-colors [&_svg]:size-4.5">
              {icons[value]}
            </span>
          </button>
        ))}
      </div>
    );
  if (segmented)
    return (
      <div className="grid grid-cols-3 gap-2">
        {(["light", "dark", "system"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={value === theme}
            className="group text-muted-foreground hover:text-foreground aria-pressed:text-foreground flex min-w-0 flex-col gap-1 rounded-lg text-xs aria-pressed:font-semibold"
            onClick={() => applyTheme(value)}
          >
            <span
              aria-hidden="true"
              className={cn(
                "border-border group-aria-pressed:ring-foreground group-aria-pressed:ring-offset-popover relative h-12 w-full overflow-hidden rounded-lg border group-aria-pressed:ring-2 group-aria-pressed:ring-offset-1",
                value === "system"
                  ? "bg-linear-to-br from-white from-50% to-slate-950 to-50%"
                  : value === "dark"
                    ? "bg-slate-950"
                    : "bg-white"
              )}
            >
              <span className="absolute top-2 left-2 h-1 w-2/5 rounded bg-slate-400/50" />
              <span className="absolute top-4 left-2 h-1 w-1/4 rounded bg-slate-400/50" />
              <span className="absolute right-2 bottom-2 h-1 w-4 rounded bg-blue-500" />
            </span>
            <span className="truncate">{t(`themeToggle.labels.${value}`)}</span>
          </button>
        ))}
      </div>
    );
  const currentThemeLabel = t(`themeToggle.labels.${theme}`);
  const nextThemeLabel = t(`themeToggle.labels.${NEXT[theme]}`);

  return (
    <Tooltip>
      <TooltipTrigger
        type="button"
        onClick={() => applyTheme(NEXT[theme])}
        aria-label={t("themeToggle.ariaLabel", { theme: currentThemeLabel })}
        className={cn(
          "text-muted-foreground hover:text-foreground hover:bg-muted flex size-8 items-center justify-center rounded-md transition-colors",
          className
        )}
      >
        {icons[theme]}
      </TooltipTrigger>
      <TooltipContent>
        {t("themeToggle.tooltip", {
          current: currentThemeLabel,
          next: nextThemeLabel,
        })}
      </TooltipContent>
    </Tooltip>
  );
}
