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
  segmented?: boolean;
}) {
  const t = useTranslations("common");
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  if (segmented)
    return (
      <div className="bg-muted flex gap-0.5 rounded-md p-0.5">
        {(["light", "dark", "system"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={value === theme}
            className="text-muted-foreground hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground flex h-7 min-w-0 flex-1 items-center justify-center gap-1 rounded-sm text-xs aria-pressed:shadow-xs [&_svg]:size-3"
            onClick={() => applyTheme(value)}
          >
            {icons[value]}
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
