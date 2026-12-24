import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, Link } from "@tanstack/react-router";
import { Search, CornerDownLeft } from "lucide-react";
import { useTranslations } from "use-intl";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Button } from "@/components/ui/button";
import { findSections, popular, useGuides } from "./catalog";

export function SearchButton({
  open,
  hero = false,
}: {
  open: () => void;
  hero?: boolean;
}) {
  const t = useTranslations("landing.docs");
  return (
    <button
      type="button"
      className={hero ? "doc-search hero-search" : "doc-search"}
      onClick={open}
    >
      <Search size={hero ? 20 : 17} />
      <span className={hero ? undefined : "max-md:sr-only"}>{t("search")}</span>
      <Kbd>{hero ? "/" : "Ctrl K"}</Kbd>
    </button>
  );
}

function Matches({ text, query }: { text: string; query: string }) {
  const terms = query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return (
    <>
      {text
        .split(/([\p{L}\p{N}]+)/u)
        .map((part, i) =>
          terms.some((term) => part.toLowerCase().startsWith(term)) ? (
            <mark key={i}>{part}</mark>
          ) : (
            part
          )
        )}
    </>
  );
}

type Snapshot = { query: string; active: number; scroll: number };
// Keep search out of shared URLs. Only restore the history entry that launched a result.
const previousSearch = new Map<string, Snapshot>();
export function SearchDialog({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (value: boolean) => void;
}) {
  const t = useTranslations("landing.docs");
  const catalog = useGuides();
  const navigate = useNavigate();
  const key = useLocation({
    select: (l) => l.state.__TSR_index + ":" + l.href,
  });
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const restore = useRef(0);
  const selecting = useRef(false);
  const typing = query.trim().length >= 2;
  const results = typing
    ? findSections(catalog, query)
    : popular.map((slug) => ({ slug, id: "", detail: catalog[slug].outcome }));
  useEffect(() => {
    if (!key) return;
    const snapshot = previousSearch.get(key);
    if (snapshot) {
      const frame = requestAnimationFrame(() => {
        previousSearch.delete(key);
        setQuery(snapshot.query);
        setActive(snapshot.active);
        restore.current = snapshot.scroll;
        setOpen(true);
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [key, setOpen]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLElement &&
        e.target.closest(
          "input,textarea,select,[contenteditable=true],[role=dialog]"
        )
      )
        return;
      if (
        e.key === "/" ||
        ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")
      ) {
        e.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [setOpen]);
  function select(index: number) {
    const result = results[index];
    if (!result) return;
    if (key) {
      if (previousSearch.size >= 10)
        previousSearch.delete([...previousSearch.keys()][0]);
      previousSearch.set(key, {
        query,
        active: index,
        scroll: list.current?.scrollTop ?? 0,
      });
    }
    selecting.current = true;
    setOpen(false);
    void navigate({
      to: "/docs/$",
      params: { _splat: result.slug },
      hash: result.id || undefined,
    });
  }
  function reset() {
    setQuery("");
    setActive(0);
    input.current?.focus();
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        aria-describedby={undefined}
        className="docs-search-layer translate-y-0"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          selecting.current = false;
          trigger.current = document.activeElement as HTMLElement;
          input.current?.focus();
          if (list.current) list.current.scrollTop = restore.current;
          restore.current = 0;
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          if (!selecting.current) trigger.current?.focus();
        }}
      >
        <DialogTitle className="sr-only">{t("search")}</DialogTitle>
        <div className="flex h-15 items-center gap-3 border-b px-5 pr-14">
          <Search size={20} />
          <Input
            aria-label={t("search")}
            className="border-none bg-transparent px-0 shadow-none focus-visible:ring-0 md:text-lg"
            ref={input}
            placeholder={t("search")}
            role="combobox"
            aria-expanded
            aria-autocomplete="list"
            aria-controls="doc-results"
            aria-activedescendant={
              results.length ? "doc-hit-" + active : undefined
            }
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
              if (list.current) list.current.scrollTop = 0;
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Enter") {
                e.preventDefault();
                select(active);
              }
              if (
                results.length &&
                (e.key === "ArrowDown" || e.key === "ArrowUp")
              ) {
                e.preventDefault();
                const next =
                  (active + (e.key === "ArrowDown" ? 1 : -1) + results.length) %
                  results.length;
                setActive(next);
                document
                  .getElementById("doc-hit-" + next)
                  ?.scrollIntoView({ block: "nearest" });
              }
            }}
          />
        </div>
        <div className="sr-only" role="status">
          {t("results", { count: results.length })}
        </div>
        <div className="overflow-y-auto p-2" ref={list}>
          {!typing && (
            <p className="text-muted-foreground px-3 py-2 text-sm">
              {t("popular")}
            </p>
          )}
          <div id="doc-results" role="listbox" aria-label={t("search")}>
            {results.map(({ slug, id, detail }, index) => (
              <div
                key={slug + id}
                id={"doc-hit-" + index}
                role="option"
                tabIndex={-1}
                aria-selected={index === active}
                onMouseMove={(event) => {
                  if (event.movementX || event.movementY) setActive(index);
                }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => select(index)}
                className="aria-selected:bg-muted cursor-pointer rounded-lg px-4 py-3"
              >
                {index === active && (
                  <CornerDownLeft className="float-right" size={16} />
                )}
                <div className="font-medium">
                  {catalog[slug].nav}
                  {id && (
                    <>
                      {" "}
                      ›{" "}
                      <Matches
                        text={catalog[slug].sections[id].heading}
                        query={query}
                      />
                    </>
                  )}
                </div>
                <p className="text-muted-foreground mt-1 text-sm">
                  <Matches text={detail} query={query} />
                </p>
              </div>
            ))}
          </div>
          {!results.length && (
            <div className="p-8 text-center wrap-anywhere">
              <p className="font-semibold">{t("empty", { query })}</p>
              <p className="my-4">{t("retry")}</p>
              <Button variant="outline" onClick={reset}>
                {t("clear")}
              </Button>
              <Button asChild variant="link">
                <Link to="/docs" preload={false} onClick={() => setOpen(false)}>
                  {t("browse")}
                </Link>
              </Button>
            </div>
          )}
        </div>
        <div className="text-muted-foreground hidden items-center gap-2 border-t px-5 py-3 text-xs md:flex">
          <Kbd>↑ ↓</Kbd>
          {t("move")}
          <Kbd>{t("enterKey")}</Kbd>
          {t("enter")}
          <Kbd>{t("escKey")}</Kbd>
          {t("escape")}
        </div>
      </DialogContent>
    </Dialog>
  );
}
