import type { ReactNode } from "react";
import { Reveal } from "@/components/landing/Motion";

/** The heading block every homepage section starts with. */
export function SectionIntro({
  id,
  eyebrow,
  heading,
  description,
  children,
}: {
  id: string;
  eyebrow: string;
  heading: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <Reveal className="mb-12">
      <p className="text-muted-foreground flex items-center gap-2 text-[11px] font-semibold tracking-[0.2em] uppercase">
        <span className="bg-muted-foreground/50 size-1 rounded-full" />
        {eyebrow}
      </p>
      <h2
        id={id}
        className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl"
      >
        {heading}
      </h2>
      {description ? (
        <p className="text-muted-foreground mt-4 max-w-2xl text-sm leading-7">
          {description}
        </p>
      ) : null}
      {children}
    </Reveal>
  );
}
