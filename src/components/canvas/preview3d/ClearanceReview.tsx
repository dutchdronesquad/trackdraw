import { useState, useEffect, useMemo } from "react";
import { useTranslations } from "use-intl";
import {
  ChevronLeft,
  ChevronRight,
  ScanLine,
  X,
  Settings2,
} from "lucide-react";
import { Line } from "@react-three/drei";
import { useClearance } from "@/components/editor/Clearance";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectItem,
  SelectContent,
} from "@/components/ui/select";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { getShapeKindLabel, type Translate } from "@/lib/track/items/registry";
import { formatMeasurement } from "@/lib/track/units";
import type { Request, Review, Hit } from "@/lib/track/clearance";
import type { Shape, PolylineShape } from "@/lib/types";
import type { FrameTrack } from "./OrbitCamera";

function useReport(request: Request | null) {
  const [state, set] = useState<{ request: Request; review: Review | null }>();
  const exceedsLimit =
    request &&
    (request.line.points.length > 512 || request.shapes.length > 512);
  if (state && state.request !== request) set(undefined);
  useEffect(() => {
    if (!request || exceedsLimit) return;
    let worker: Worker | undefined;
    const fail = () => {
      worker?.terminate();
      set({ request, review: null });
    };
    const timer = setTimeout(() => {
      try {
        worker = new Worker(
          new URL("../../../lib/track/clearance.worker.ts", import.meta.url),
          { type: "module" }
        );
        worker.onmessage = ({ data }: MessageEvent<Review>) => {
          worker?.terminate();
          set({ request, review: data });
        };
        worker.onerror = fail;
        worker.postMessage(request);
      } catch {
        fail();
      }
    }, 160);
    return () => {
      clearTimeout(timer);
      worker?.terminate();
    };
  }, [request, exceedsLimit]);
  if (exceedsLimit) return { hits: [], limited: true, unsupported: [] };
  return state && state.request === request ? state.review : undefined;
}

function Sections({ hits, selected }: { hits: Hit[]; selected?: Hit }) {
  // Batch by severity, even on dense courses. Selection only moves the dot.
  const batches = useMemo(() => {
    const contact: Hit["points"] = [],
      low: Hit["points"] = [];
    for (const hit of hits) {
      const segments = hit.gap <= 0 ? contact : low;
      for (let i = 1; i < hit.points.length; i++)
        segments.push(hit.points[i - 1], hit.points[i]);
    }
    return [contact, low];
  }, [hits]);
  return (
    <group name="clearance-review">
      {batches.map(
        (points, i) =>
          points.length > 0 && (
            <Line
              key={i}
              segments
              points={points}
              color={i ? "#fbbf24" : "#ef4444"}
              lineWidth={5}
              dashed={i === 1}
              dashSize={0.12}
              gapSize={0.07}
              depthTest={false}
              transparent
              renderOrder={20}
              raycast={() => null}
            />
          )
      )}
      {selected && (
        <mesh
          position={selected.position}
          raycast={() => null}
          renderOrder={21}
        >
          <sphereGeometry args={[0.09, 12, 8]} />
          <meshBasicMaterial
            color={selected.gap <= 0 ? "#ef4444" : "#fbbf24"}
            depthTest={false}
            transparent
          />
        </mesh>
      )}
    </group>
  );
}

export function useClearanceReview(
  shapes: readonly Shape[],
  field: { width: number; height: number; ceilingHeight?: number },
  hasLocation: boolean,
  active: boolean,
  frame: FrameTrack,
  viewer = false
) {
  const ceiling = field.ceilingHeight;
  const control = useClearance();
  const t = useTranslations("editor.clearance");
  const [id, choose] = useState("");
  const [diameter, size] = useState(0.25),
    [margin, pad] = useState(0.1);
  const [selection, select] = useState<{ hit: Hit; index: number }>();
  const [settings, expand] = useState(true);
  const open = control?.open && active;
  const lines = useMemo(
    () =>
      open
        ? shapes.filter(
            (s): s is PolylineShape =>
              s.kind === "polyline" && s.points.length >= 2
          )
        : [],
    [open, shapes]
  );
  const line =
    lines.find((l) => l.id === id) ??
    (!id && lines.length === 1 ? lines[0] : undefined);
  const request = useMemo<Request | null>(
    () =>
      line
        ? {
            line,
            diameter,
            margin,
            ceiling,
            hallCenter: hasLocation
              ? [field.width / 2, field.height / 2]
              : undefined,
            shapes: shapes.filter((s) => s.kind !== "polyline"),
          }
        : null,
    [
      line,
      shapes,
      diameter,
      margin,
      ceiling,
      field.width,
      field.height,
      hasLocation,
    ]
  );
  const review = useReport(request);
  const hits = review?.hits;
  const selected =
    selection && hits?.[selection.index] === selection.hit
      ? selection
      : undefined;
  const focus = (index: number) => {
    const hit = hits?.[index];
    if (!hit) return;
    select({ index, hit });
    expand(false);
    frame(undefined, hit.position);
  };
  const { unitSystem } = useMeasurementUnitSystem();
  const labels = useTranslations("shapes") as unknown as Translate;
  const measure = (m: number) =>
    formatMeasurement(m, unitSystem, { precision: 2 });
  const stop = () => {
    control?.stop();
    choose("");
    expand(true);
    select(undefined);
  };
  const entry =
    viewer && active && control && !open ? (
      <Button
        variant="outline"
        size="sm"
        className="absolute bottom-20 left-3 z-20 rounded-xl lg:bottom-3"
        onClick={control.start}
      >
        <ScanLine />
        {t("title")}
      </Button>
    ) : null;
  if (!open) return { panel: entry, overlay: null, open: false };
  const hit = selected?.hit ?? hits?.[0];
  const index = selected?.index ?? 0;
  const target = hit?.id ? shapes.find((s) => s.id === hit.id) : undefined;
  const name = target
    ? target.name ||
      getShapeKindLabel(target.kind, labels) +
        " " +
        (shapes.filter((s) => s.kind === target.kind).indexOf(target) + 1)
    : hit?.surface === "wall"
      ? t("wall")
      : hit?.surface === "ceiling"
        ? t("ceiling")
        : t("floor");
  const panel = (
    <section
      aria-label={t("title")}
      style={{ touchAction: "pan-y" }}
      className="bg-popover text-popover-foreground absolute bottom-20 left-3 z-30 max-h-[50%] w-[min(21rem,calc(100%-1.5rem))] space-y-2 overflow-auto rounded-xl border p-3 text-xs shadow-lg lg:bottom-3"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <header className="flex items-center gap-2">
        <ScanLine className="size-4" />
        <strong className="mr-auto">{t("title")}</strong>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={t("settings")}
          aria-expanded={settings}
          onClick={() => expand(!settings)}
        >
          <Settings2 />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={t("close")}
          onClick={stop}
        >
          <X />
        </Button>
      </header>
      {!lines.length ? (
        <p>{t("empty")}</p>
      ) : (
        <>
          {(settings || !line) && (
            <>
              {(lines.length > 1 || !line) && (
                <Select value={line?.id ?? ""} onValueChange={choose}>
                  <SelectTrigger
                    aria-label={t("line")}
                    className="w-full text-xs"
                  >
                    <SelectValue placeholder={t("line")} />
                  </SelectTrigger>
                  <SelectContent>
                    {lines.map((l, i) => (
                      <SelectItem key={l.id} value={l.id}>
                        {l.name || t("route", { n: i + 1 })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <div className="flex gap-2">
                <Dimension
                  label={t("diameter")}
                  value={diameter}
                  change={size}
                  min={0.01}
                />
                <Dimension
                  label={t("margin")}
                  value={margin}
                  change={pad}
                  min={0}
                />
              </div>
              <p className="text-muted-foreground">{t("hint")}</p>
            </>
          )}
          {line && (
            <div aria-live="polite" className="space-y-2">
              {review === undefined ? (
                <p>{t("pending")}</p>
              ) : review === null ? (
                <p>{t("error")}</p>
              ) : (
                <>
                  {review.limited && (
                    <p className="font-semibold">{t("limited")}</p>
                  )}
                  {hit && hits ? (
                    <div className="flex items-center gap-1 border-t pt-2">
                      <Button
                        size="icon"
                        className="size-8"
                        variant="ghost"
                        aria-label={t("prev")}
                        onClick={() =>
                          focus((index + hits.length - 1) % hits.length)
                        }
                      >
                        <ChevronLeft />
                      </Button>
                      <button
                        type="button"
                        className="hover:bg-muted flex-1 cursor-pointer rounded-lg px-1 py-1 text-left"
                        title={t("focus")}
                        onClick={() => focus(index)}
                      >
                        <strong>
                          {index + 1}/{hits.length} ·{" "}
                          {Number.isFinite(hit.gap)
                            ? t(hit.gap <= 0 ? "contact" : "tight")
                            : t("direction")}
                        </strong>
                        <div>
                          {name}
                          {hit.level &&
                            " · " + t("level", { n: hit.level })} ·{" "}
                          {t("at", { distance: measure(hit.at) })}
                        </div>
                        {Number.isFinite(hit.gap) && (
                          <div>
                            {t("gap", {
                              distance: formatMeasurement(
                                Math.max(0, hit.gap),
                                unitSystem,
                                { precision: 3 }
                              ),
                            })}
                            {hit.wrongWay && " · " + t("direction")}
                          </div>
                        )}
                      </button>
                      <Button
                        size="icon"
                        className="size-8"
                        variant="ghost"
                        aria-label={t("next")}
                        onClick={() => focus((index + 1) % hits.length)}
                      >
                        <ChevronRight />
                      </Button>
                    </div>
                  ) : (
                    !review.limited && <strong>{t("clear")}</strong>
                  )}
                  {(settings || review.limited) && (
                    <p className="text-muted-foreground">
                      {t("excluded", {
                        items: [
                          t(hasLocation ? "scenery" : "walls"),
                          ...(!ceiling ? [t("ceiling")] : []),
                          ...(line.leadIn ? [t("start")] : []),
                          ...review.unsupported.map((kind) =>
                            getShapeKindLabel(kind, labels)
                          ),
                        ].join(", "),
                      })}
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
  return {
    panel,
    open: true,
    overlay: hits?.length ? <Sections hits={hits} selected={hit} /> : null,
  };
}

function Dimension({
  label,
  value,
  change,
  min,
}: {
  label: string;
  value: number;
  change: (v: number) => void;
  min: number;
}) {
  return (
    <label className="flex-1">
      {label}
      <Input
        key={value}
        className="mt-1 h-8"
        type="number"
        step={1}
        min={min * 100}
        max={500}
        defaultValue={Math.round(value * 100)}
        onBlur={(e) => {
          const n = e.currentTarget.valueAsNumber;
          if (e.currentTarget.validity.valid && Number.isFinite(n))
            change(n / 100);
          else e.currentTarget.value = String(Math.round(value * 100));
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    </label>
  );
}
