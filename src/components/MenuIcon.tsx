import { cn } from "@/lib/utils";

/** Three lines that turn into a cross while the menu is open. */
export function MenuIcon({ open }: { open: boolean }) {
  const line =
    "absolute left-0 h-0.5 w-4.5 rounded-full bg-current transition duration-250 motion-reduce:transition-none";
  return (
    <span aria-hidden="true" className="text-foreground relative h-3.5 w-4.5">
      <span
        className={cn(line, "top-0", open && "translate-y-1.5 rotate-45")}
      />
      <span className={cn(line, "top-1.5", open && "opacity-0")} />
      <span
        className={cn(line, "top-3", open && "-translate-y-1.5 -rotate-45")}
      />
    </span>
  );
}
