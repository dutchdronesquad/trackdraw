import { useSyncExternalStore, type ReactNode } from "react";
import { Link, type RegisteredRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

const BACKDROPS = ["s-curve", "loop", "long-line"] as const;

type AuthBackdrop = (typeof BACKDROPS)[number];

let pickedBackdrop: AuthBackdrop | undefined;
const subscribeToBackdrop = () => () => {};

function getPickedBackdrop() {
  pickedBackdrop ??= BACKDROPS[Math.floor(Math.random() * BACKDROPS.length)];
  return pickedBackdrop;
}

type AuthShellProps = {
  homeLabel: string;
  back: { href: string; label: string };
  width?: "default" | "wide";
  labelledBy?: string;
  children: ReactNode;
};

function backdropSrc(backdrop: AuthBackdrop, theme: "light" | "dark") {
  return `/assets/auth/lightrail-${backdrop}-${theme}.svg`;
}

/**
 * Full-screen frame for sign-in and access pages: a drawn light-trail
 * backdrop with one floating card that holds the logo and the way back.
 * The trail colour is picked per visit after hydration, so server and
 * client markup stay identical.
 */
export function AuthShell({
  homeLabel,
  back,
  width = "default",
  labelledBy,
  children,
}: AuthShellProps) {
  const backdrop = useSyncExternalStore(
    subscribeToBackdrop,
    getPickedBackdrop,
    () => null
  );

  return (
    <main className="bg-background text-foreground relative min-h-dvh overflow-x-hidden">
      {backdrop ? (
        <div
          aria-hidden="true"
          className="animate-in fade-in pointer-events-none fixed inset-0 duration-700"
        >
          <img
            src={backdropSrc(backdrop, "light")}
            alt=""
            className="size-full object-cover object-[70%_50%] dark:hidden"
            draggable={false}
          />
          <img
            src={backdropSrc(backdrop, "dark")}
            alt=""
            className="hidden size-full object-cover object-[70%_50%] dark:block"
            draggable={false}
          />
        </div>
      ) : null}

      <div className="relative flex min-h-dvh items-center px-4 py-6 sm:px-8 sm:py-10 lg:px-[72px]">
        <section
          aria-labelledby={labelledBy}
          className={cn(
            "border-border bg-card/90 mx-auto w-full rounded-[20px] border p-6 shadow-[0_24px_60px_rgba(2,8,23,0.22)] backdrop-blur-xl sm:px-10 sm:pt-8 sm:pb-9 lg:mx-0",
            width === "wide" ? "max-w-[540px]" : "max-w-[440px]"
          )}
        >
          <header className="mb-7 flex items-center justify-between gap-4">
            <Link
              to="/"
              preload={false}
              aria-label={homeLabel}
              className="rounded-sm opacity-90 transition-opacity hover:opacity-100"
            >
              <span className="relative block h-7 w-[140px]">
                <img
                  src="/assets/brand/trackdraw-logo-mono-lightbg.svg"
                  alt=""
                  fetchPriority="high"
                  loading="eager"
                  className="absolute inset-0 size-full object-contain object-left dark:hidden"
                  draggable={false}
                />
                <img
                  src="/assets/brand/trackdraw-logo-mono-darkbg.svg"
                  alt=""
                  fetchPriority="high"
                  loading="eager"
                  className="absolute inset-0 hidden size-full object-contain object-left dark:block"
                  draggable={false}
                />
              </span>
            </Link>
            <Link<RegisteredRouter, string, string>
              href={back.href}
              preload={false}
              className="text-muted-foreground hover:text-foreground flex shrink-0 items-center gap-1.5 text-sm font-medium transition-colors"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              {back.label}
            </Link>
          </header>
          {children}
        </section>
      </div>
    </main>
  );
}
