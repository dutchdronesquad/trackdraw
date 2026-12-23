import { useTranslations } from "use-intl";
import { Maximize2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogTitle,
} from "@/components/ui/dialog";
import images from "./figures.json";

export function Rich({ value }: { value: string }) {
  return (
    <>
      {value
        .split("**")
        .map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))}
    </>
  );
}

type Frame = {
  base: string;
  w: number;
  h: number;
  marks?: (string | number)[][];
};
type Illustration = Frame & {
  themed?: boolean;
  phone?: Frame[];
  width?: number;
  pair?: string;
};
function Capture({
  frame,
  themed,
  alt,
  width,
}: {
  frame: Frame;
  themed?: boolean;
  alt: string;
  width?: number;
}) {
  const t = useTranslations("landing.docs");
  // Keep the version and consent choices at the bottom of the dialogs readable.
  const zoomAtTop = frame.base === "versions" || frame.base === "consent";
  const picture = (
    <>
      {(themed ? ["light", "dark"] : [""]).map((mode) => (
        <img
          key={mode}
          className={
            mode === "dark"
              ? "hidden dark:block"
              : mode === "light"
                ? "dark:hidden"
                : ""
          }
          loading="lazy"
          src={
            "/assets/guides/" + frame.base + (mode ? "-" + mode : "") + ".webp"
          }
          alt={alt}
          width={frame.w}
          height={frame.h}
        />
      ))}
    </>
  );
  return (
    <Dialog>
      <DialogTrigger
        aria-label={t("zoom") + " · " + alt}
        className="doc-photo"
        style={{ maxWidth: width }}
      >
        {picture}
        {frame.marks?.map(([mark, x, y]) => (
          <span
            className="doc-mark absolute -translate-x-1/2 -translate-y-1/2"
            key={mark}
            style={{ left: x + "%", top: y + "%" }}
          >
            {mark}
          </span>
        ))}
        <Maximize2
          className={`absolute right-2 rounded-lg bg-black/70 p-2 text-white ${zoomAtTop ? "top-2" : "bottom-2"}`}
          size={34}
        />
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="doc-zoom">
        <DialogTitle className="sr-only">{alt}</DialogTitle>
        <div>{picture}</div>
      </DialogContent>
    </Dialog>
  );
}
function Clearance() {
  const t = useTranslations("landing.docs");
  return (
    <svg
      viewBox="0 0 640 215"
      role="img"
      aria-label={t("figures.height.alt")}
      className="fill-current text-[14px]"
    >
      <rect
        x="44"
        y="24"
        width="590"
        height="16"
        fill="#f59e0b"
        opacity=".18"
      />
      <path d="M44 24H634M44 195H634" stroke="currentColor" />
      <text x="0" y="28">
        {t("ceilingValue")}
      </text>
      <text x="44" y="17">
        {t("ceiling")}
      </text>
      <text x="50" y="57">
        {t("warning")}
      </text>
      <path
        d="M44 177 Q160 175 214 149 C270 123 280 34 335 34 S402 181 474 181 H634"
        fill="none"
        stroke="var(--brand-primary)"
        strokeWidth="3"
      />
      <path
        d="M307 45 Q335 20 361 45"
        stroke="#f97316"
        strokeWidth="3"
        fill="none"
      />
      <circle
        cx="335"
        cy="34"
        r="6"
        stroke="#f97316"
        fill="white"
        strokeWidth="3"
      />
      <path d="M214 195V134h-20v26h20" stroke="currentColor" fill="none" />
      <text x="224" y="188">
        {t("gate")}
      </text>
      <text x="412" y="65">
        {t("gap")}
      </text>
      <text x="412" y="86">
        {t("highest")}
      </text>
    </svg>
  );
}
export function Figure({ id }: { id: string }) {
  const t = useTranslations("landing.docs.figures");
  if (id === "clearance") return <Clearance />;
  const item: Illustration = images[id as keyof typeof images];
  const alt = t(id + ".alt");
  return (
    <figure>
      <div
        className={item.phone ? "hidden md:flex" : "flex justify-center gap-4"}
      >
        <Capture
          frame={item}
          themed={item.themed}
          alt={alt}
          width={item.width}
        />
        {item.pair && (
          <Capture
            frame={{ ...item, base: item.pair }}
            themed
            alt={t(id + ".pairAlt")}
            width={item.width}
          />
        )}
      </div>
      {item.phone && (
        <div className="grid gap-3 md:hidden">
          {item.phone.map((frame) => (
            <Capture key={frame.base} frame={frame} themed alt={alt} />
          ))}
        </div>
      )}
      <figcaption>
        {item.marks ? (
          <div className="grid gap-2 sm:grid-cols-3">
            {item.marks.map(([mark], i) => (
              <span key={mark} className="flex items-center gap-2">
                <span className="doc-mark">{mark}</span>
                <span>
                  <Rich value={t(id + ".legend." + i)} />
                </span>
              </span>
            ))}
          </div>
        ) : (
          <Rich value={t(id + ".caption")} />
        )}
      </figcaption>
    </figure>
  );
}
