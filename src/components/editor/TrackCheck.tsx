import { useIsDesktopInspector } from "@/components/inspector/views/layout";
import {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useEffect,
  type ReactNode,
} from "react";
import { useTranslations } from "use-intl";
import { ShieldCheck, TriangleAlert } from "lucide-react";
import { getTrackPreflightReport } from "@/lib/track/preflight";
import { getDesignShapes } from "@/lib/track/design";
import { checkPassages } from "@/lib/track/route-passages";
import { useEditor } from "@/store/editor";
import type { PolylineShape } from "@/lib/types";
import { Button } from "@/components/ui/button";

type Controls = {
  collapsed: boolean;
  toggle: () => void;
  focus: (x: number, y: number) => void;
};
type Review = Controls & {
  ignored: string[];
  setIgnored: (ids: string[]) => void;

  open: boolean;
  show: (open: boolean) => void;
  margin: number;
  setMargin: (value: number) => void;
  base?: PolylineShape;
  path?: PolylineShape;
  passages?: ReturnType<typeof checkPassages>;
  report: ReturnType<typeof getTrackPreflightReport>;
  count: number;
};
const Context = createContext<Review | null>(null);
export const useTrackCheck = () => useContext(Context);

export function TrackCheckProvider({
  children,
  enabled,
  ...controls
}: Controls & { enabled: boolean; children: ReactNode }) {
  const wide = useIsDesktopInspector();
  // Keep the workspace mounted across breakpoint changes.
  return (
    <ReviewProvider {...controls} enabled={enabled && wide}>
      {children}
    </ReviewProvider>
  );
}

function ReviewProvider({
  children,
  enabled,
  collapsed,
  toggle,
  focus,
}: Controls & { enabled: boolean; children: ReactNode }) {
  const design = useEditor((s) => s.track.design);
  const selection = useEditor((s) => s.session.selection);
  const version = useEditor((s) => s.ui.designLoadVersion);
  const [review, setReview] = useState<typeof selection | null>(null);
  const [ignored, setIgnored] = useState<string[]>([]);
  const [margin, setMargin] = useState(0.75);
  const [snapshot, setSnapshot] = useState({ design, version });
  // Preflight only sees settled edits, never transient pointer or camera updates.
  useEffect(() => {
    if (!enabled || design === snapshot.design) return;
    const timer = setTimeout(() => setSnapshot({ design, version }), 160);
    return () => clearTimeout(timer);
  }, [enabled, design, version, snapshot.design]);
  if (version !== snapshot.version || design.id !== snapshot.design.id) {
    setSnapshot({ design, version });
    setReview(null);
    setIgnored([]);
    setMargin(0.75);
  }
  const preflight = useMemo(
    () => (enabled ? getTrackPreflightReport(snapshot.design) : null),
    [enabled, snapshot.design]
  );
  const selected =
    selection.length === 1 ? design.shapeById[selection[0]] : undefined;
  const primary = useMemo(
    () =>
      enabled
        ? getDesignShapes(snapshot.design).find(
            (s): s is PolylineShape =>
              s.kind === "polyline" && s.points.length >= 2
          )
        : undefined,
    [enabled, snapshot.design]
  );
  const path = enabled && selected?.kind === "polyline" ? selected : primary;
  const [baseline, setBaseline] = useState({ path, version });
  if (path?.id !== baseline.path?.id || version !== baseline.version)
    setBaseline({ path, version });
  const base = baseline.path;
  const shapes =
    path === selected ? design.shapeById : snapshot.design.shapeById;
  const passages = useMemo(
    () =>
      base && path && base.id === path.id
        ? checkPassages(base, path, Object.values(shapes), margin)
        : undefined,
    [base, path, shapes, margin]
  );
  const report = useMemo(
    () =>
      preflight && {
        ...preflight,
        issues: preflight.issues.filter(
          (issue) =>
            !(
              issue.type === "off-route" &&
              (ignored.includes(issue.id) ||
                (issue.routeId === path?.id &&
                  issue.shapeIds?.some((id) => passages?.issues.has(id))))
            )
        ),
      },
    [preflight, passages, ignored, path?.id]
  );
  const show = useCallback(
    (open: boolean) => {
      if (open && collapsed) toggle();
      setReview(open ? selection : null);
    },
    [collapsed, toggle, selection]
  );
  const value = useMemo(
    () =>
      report
        ? {
            ignored,
            setIgnored,
            collapsed,
            toggle,
            focus,
            open: review === selection && !collapsed,
            show,
            margin,
            setMargin,
            base,
            path,
            passages,
            report,
            count: report.issues.length + (passages?.issues.size ?? 0),
          }
        : null,
    [
      ignored,
      collapsed,
      toggle,
      focus,
      review,
      show,
      selection,
      margin,
      base,
      path,
      passages,
      report,
    ]
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function TrackCheckButton() {
  const check = useTrackCheck();
  const t = useTranslations("inspector");
  if (!check) return null;
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-expanded={check.open}
      aria-controls="desktop-inspector-panel"
      onClick={() => check.show(!check.open)}
      className="hover:bg-muted hover:text-foreground aria-expanded:bg-muted hidden h-8 shrink-0 gap-1.5 px-2 text-xs lg:flex"
    >
      {check.count ? (
        <TriangleAlert className="text-amber-700 dark:text-amber-400" />
      ) : (
        <ShieldCheck />
      )}
      <span className="hidden xl:inline">{t("trackCheck.title")}</span>
      <span className="sr-only xl:hidden">{t("trackCheck.title")}</span>
      <span
        className={
          check.count
            ? "rounded bg-amber-100 px-1.5 font-semibold text-amber-900 tabular-nums dark:bg-amber-400/15 dark:text-amber-300"
            : "text-muted-foreground"
        }
      >
        {check.count}
      </span>
    </Button>
  );
}
