import { Delete } from "lucide-react";
import { useTranslations } from "use-intl";

const keys = [
  "1", "2", "3", "4", "5", "back",
  "6", "7", "8", "9", "0", ".",
] as const; // prettier-ignore

/** Own number keys, so the system keyboard never covers the map. */
export function NumberKeys({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("editor.mobileDock");
  const press = (key: (typeof keys)[number]) => {
    if (key === "back") onChange(value.slice(0, -1));
    else if (key === "." && value.includes(".")) return;
    else if (value.length < 6) onChange(value + key);
  };
  return (
    <div
      role="group"
      aria-label={t("numberKeys")}
      className="dock-side:grid-cols-4 dock-side:gap-1 dock-side:py-1 dock-side:px-3 grid grid-cols-6 gap-1.5 px-4 py-2"
    >
      {keys.map((key) => (
        <button
          key={key}
          data-back={key === "back" || undefined}
          type="button"
          aria-label={key === "back" ? t("deleteDigit") : key}
          onClick={() => press(key)}
          className="bg-muted active:bg-border focus-visible:ring-ring dock-side:h-11 dock-side:data-back:order-last grid h-12 cursor-pointer place-items-center rounded-[11px] text-xl tabular-nums outline-none focus-visible:ring-2"
        >
          {key === "back" ? <Delete aria-hidden className="size-5.5" /> : key}
        </button>
      ))}
    </div>
  );
}
