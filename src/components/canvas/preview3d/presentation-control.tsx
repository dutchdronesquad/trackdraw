import { useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "use-intl";
import {
  Check,
  ChevronDown,
  ChevronRight,
  MapPin,
  User,
  Folder,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { MobileDrawer } from "@/components/MobileDrawer";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useStudioDialog } from "@/components/editor/StudioDialogsProvider";
import { usePhoneBar, useIsMobile } from "@/hooks/use-mobile";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import {
  locations,
  findLocation,
  type LocationDefinition,
  type LocationId,
} from "@/lib/track/locations";
import { formatFieldSize, formatMeasurement } from "@/lib/track/units";
import { cn } from "@/lib/utils";
import { useEditor } from "@/store/editor";
import { usePresentationStore, type Scene } from "@/store/presentation";

const scenes = [
  { id: "design", label: "environmentGrid" },
  { id: "outdoor", label: "environmentDaylight" },
  { id: "hall", label: "environmentSportsHall" },
] as const;
const thumbnail = (id: Scene) => "/assets/environments/" + id + ".webp";
type Choice = LocationId | Scene;
const maxSpan = Math.max(
  ...locations.flatMap((l) => [l.floor.width, l.floor.height])
);

function Preview({
  venue,
  scene,
  className,
}: {
  venue?: LocationDefinition;
  scene?: Scene;
  className: string;
}) {
  const src = venue?.thumbnail ?? (scene && thumbnail(scene));
  return (
    <span
      aria-hidden="true"
      className={cn(
        "bg-muted flex shrink-0 items-center justify-center overflow-hidden rounded-md",
        className
      )}
    >
      {src ? (
        <img
          src={src}
          alt=""
          draggable={false}
          className="size-full object-cover"
        />
      ) : venue ? (
        <svg
          className="size-full p-1"
          viewBox={[-maxSpan / 2, -maxSpan / 2, maxSpan, maxSpan].join(" ")}
        >
          <rect
            x={-venue.floor.width / 2}
            y={-venue.floor.height / 2}
            width={venue.floor.width}
            height={venue.floor.height}
            stroke="currentColor"
            fill="none"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ) : (
        <MapPin className="size-4" />
      )}
    </span>
  );
}

function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key))
    return;
  const input = event.target instanceof HTMLInputElement;
  if (input && ["ArrowLeft", "ArrowRight"].includes(event.key)) return;
  const items = Array.from(
    event.currentTarget.querySelectorAll<HTMLButtonElement>(
      "button:not(:disabled)"
    )
  );
  if (!items.length) return;
  event.preventDefault();
  const index = items.indexOf(document.activeElement as HTMLButtonElement);
  const step = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
  const next =
    index < 0
      ? step === 1
        ? 0
        : items.length - 1
      : (index + step + items.length) % items.length;
  items[next].focus();
}

type PickerProps = { preview: boolean; readOnly?: boolean; project?: boolean };
export function EnvironmentPicker({
  preview,
  readOnly = false,
  project = false,
}: PickerProps) {
  const t = useTranslations("editor.preview3dOverlay");
  const phone = usePhoneBar();
  const narrowScreen = useIsMobile();
  const [open, setOpen] = useState(false);
  const escape = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const { unitSystem } = useMeasurementUnitSystem();
  const location = useEditor((s) => s.track.design.location?.id);
  const scene = usePresentationStore((s) => s.mode);
  const venue = findLocation(location);
  const showScene = preview && !project;
  const label =
    venue?.name ??
    (showScene
      ? t(scenes.find((item) => item.id === scene)!.label)
      : t("location"));
  if (readOnly && !venue && !showScene) return null;

  function choose(choice: Choice) {
    const editor = useEditor.getState();
    const presentation = usePresentationStore.getState();
    const previous = editor.track.design;
    const next = locations.find((item) => item.id === choice)?.id;
    if (readOnly && (next || location)) return;
    const selected = scenes.find((s) => s.id === choice);
    if (selected) presentation.setMode(selected.id);
    if (next !== location) {
      const placement = editor.setLocation(next);
      const applied = useEditor.getState().track.design;
      const size = formatFieldSize(
        applied.field.width,
        applied.field.height,
        unitSystem
      ).replace(" x ", " × ");
      const message =
        placement === "oversized"
          ? "locationTooLarge"
          : placement === "centered"
            ? "locationCentered"
            : next
              ? "locationSet"
              : "locationRemoved";
      toast(t(message, { size }), {
        id: "project-location",
        position: "bottom-center",
        duration: 5000,
        action: {
          label: t("undoLocation"),
          onClick: () => {
            // A later obstacle edit must survive Undo. Ignore stale messages after a project switch.
            const current = useEditor.getState().track.design;
            if (
              current.id !== previous.id ||
              current.location !== applied.location
            )
              return;
            editor.setLocation(previous.location?.id, previous.location);
            presentation.setMode(presentation.mode);
          },
        },
      });
    }
    if (phone || narrowScreen) setOpen(false);
  }
  const content = (
    <EnvironmentOptions
      preview={showScene}
      readOnly={readOnly}
      onChoose={choose}
      close={() => setOpen(false)}
    />
  );
  const button = (
    <button
      ref={trigger}
      onClick={phone ? () => setOpen(true) : undefined}
      type="button"
      aria-expanded={open}
      aria-haspopup="dialog"
      aria-label={label}
      className={cn(
        "hover:bg-muted focus-visible:ring-ring flex min-w-0 cursor-pointer items-center gap-1.5 rounded-md px-1.5 text-xs font-medium focus-visible:ring-2",
        project ? "h-11 w-full" : "h-8 max-w-52"
      )}
    >
      <Preview
        className={project ? "h-7 w-12" : "h-5 w-8"}
        venue={venue}
        scene={showScene ? scene : undefined}
      />
      <span className={cn("min-w-0 truncate", phone && !project && "sr-only")}>
        {label}
      </span>
      {project ? (
        <ChevronRight className="ml-auto size-4 shrink-0 opacity-60" />
      ) : (
        <ChevronDown
          className={cn(
            "size-3 shrink-0 opacity-65 motion-safe:transition-transform",
            open && "rotate-180"
          )}
        />
      )}
    </button>
  );
  if (phone)
    return (
      <>
        {button}
        <MobileDrawer
          headerless
          nested={project}
          title={t("environment")}
          open={open}
          onOpenChange={setOpen}
          onEscapeKeyDown={(e) => {
            e.stopPropagation();
            trigger.current?.focus();
          }}
        >
          {open && content}
        </MobileDrawer>
      </>
    );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent
        aria-label={t("environment")}
        align={project ? "end" : "start"}
        sideOffset={7}
        collisionPadding={10}
        onEscapeKeyDown={(e) => {
          e.stopPropagation();
          escape.current = true;
        }}
        onCloseAutoFocus={(e) => {
          if (escape.current) {
            escape.current = false;
            e.preventDefault();
            trigger.current?.focus({ preventScroll: true });
          }
        }}
        className={cn(
          "bg-card text-card-foreground max-h-[var(--radix-popover-content-available-height)] max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-xl p-3 shadow-xl motion-reduce:animate-none!",
          readOnly && venue ? "w-72" : "w-[22rem]"
        )}
      >
        {content}
      </PopoverContent>
    </Popover>
  );
}

export function EnvironmentOptions({
  preview,
  readOnly,
  onChoose,
  close,
}: {
  preview: boolean;
  readOnly: boolean;
  onChoose: (choice: Choice) => void;
  close: () => void;
}) {
  const t = useTranslations("editor.preview3dOverlay");
  const { unitSystem } = useMeasurementUnitSystem();
  const active = useEditor((s) => s.track.design.location?.id);
  const scene = usePresentationStore((s) => s.mode);
  const venue = findLocation(active);
  const [, feedback] = useStudioDialog("feedback");
  const [query, setQuery] = useState("");
  const search = query.trim().toLocaleLowerCase();
  const matches = locations
    .filter((l) => l.name.toLocaleLowerCase().includes(search))
    .sort(
      (a, b) =>
        Number(b.id === active) - Number(a.id === active) ||
        a.name.localeCompare(b.name)
    );
  const size = (l: LocationDefinition) =>
    formatFieldSize(l.floor.width, l.floor.height, unitSystem);
  const height = (l: LocationDefinition) =>
    formatMeasurement(l.ceilingHeight, unitSystem);
  const heading =
    "mb-2 flex items-center justify-between gap-2 text-xs font-semibold";
  const note =
    "text-muted-foreground flex items-center gap-1 text-[11px] font-normal";
  if (readOnly && venue)
    return (
      <div className="space-y-2 text-xs">
        <Preview venue={venue} className="aspect-video w-full" />
        <p className="font-semibold">{venue.name}</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <dt className="text-muted-foreground">{t("floor")}</dt>
          <dd>{size(venue)}</dd>
          <dt className="text-muted-foreground">{t("peak")}</dt>
          <dd>{height(venue)}</dd>
          {venue.lapLength && (
            <>
              <dt className="text-muted-foreground">{t("lap")}</dt>
              <dd>{formatMeasurement(venue.lapLength, unitSystem)}</dd>
            </>
          )}
        </dl>
      </div>
    );
  return (
    <div
      data-environment-picker
      onKeyDown={(e) => {
        e.stopPropagation();
        moveFocus(e);
      }}
      className="space-y-4"
    >
      {preview && !search && (
        <div role="group" aria-label={t("scenes")}>
          <p className={heading}>
            {t("scenes")}
            <span className={note}>
              <User className="size-3" />
              {t("personal")}
            </span>
          </p>
          <div className="grid grid-cols-3 gap-2">
            {scenes.map(({ id, label }) => (
              <button
                type="button"
                key={id}
                onClick={() => onChoose(id)}
                aria-pressed={!active && scene === id}
                className="group text-muted-foreground hover:text-foreground aria-pressed:text-foreground flex min-w-0 cursor-pointer flex-col items-center gap-1 rounded-md text-xs focus-visible:ring-2 aria-pressed:font-semibold"
              >
                <Preview
                  scene={id}
                  className="ring-foreground ring-offset-card aspect-[1.7] w-full ring-offset-2 group-aria-pressed:ring-2 motion-safe:transition-shadow"
                />
                <span className="mt-1 max-w-full break-words">{t(label)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {!readOnly && (
        <div role="group" aria-label={t("locations")}>
          <p className={heading}>
            {t("locations")}
            <span className={note}>
              <Folder className="size-3" />
              {t("saved")}
            </span>
          </p>
          {locations.length >= 7 && (
            <div className="relative mb-2">
              <Search className="text-muted-foreground absolute top-2.5 left-2 size-4" />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={t("locations")}
                placeholder={t("searchLocations", { count: locations.length })}
                className="h-9 pl-8 text-base lg:text-sm"
              />
            </div>
          )}
          {matches.map((l) => (
            <button
              key={l.id}
              type="button"
              aria-label={l.name}
              aria-pressed={l.id === active}
              onClick={() => onChoose(l.id)}
              className="hover:bg-muted aria-pressed:bg-muted flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-2 text-left text-xs focus-visible:ring-2"
            >
              <Preview venue={l} className="h-9 w-16" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium break-words">{l.name}</span>
                <span className="text-muted-foreground mt-1 flex flex-wrap gap-x-3 text-[11px]">
                  <span>{size(l)}</span>
                  <span>{t("high", { height: height(l) })}</span>
                </span>
              </span>
              {l.id === active && <Check className="size-4 shrink-0" />}
            </button>
          ))}
          {!matches.length && (
            <div className="text-center text-xs">
              {t("noLocations")}{" "}
              <Button
                variant="link"
                onClick={() => {
                  close();
                  feedback(true);
                }}
              >
                {t("suggest")}
              </Button>
            </div>
          )}
          {active && !preview && !search && (
            <Button
              type="button"
              variant="ghost"
              className="mt-1 w-full text-xs"
              onClick={() => onChoose(scene)}
            >
              {t("clearLocation")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
