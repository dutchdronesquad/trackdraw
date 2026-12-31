import * as React from "react";
import { Drawer as DrawerPrimitive } from "vaul";
import {
  Drawer,
  DrawerDescription,
  DrawerPortal,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { cn } from "@/lib/utils";

interface MobileDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  title: string;
  subtitle?: string;
  headerless?: boolean;
  children: React.ReactNode;
  pinnedContent?: React.ReactNode;
  footerContent?: React.ReactNode;
  nested?: boolean;
  repositionInputs?: boolean;
  bodyClassName?: string;
  contentClassName?: string;
  overlayClassName?: string;
}

interface MobileDrawerHeaderProps {
  title: string;
  subtitle?: string;
  className?: string;
  headerClassName?: string;
}

export function MobileDrawerHeader({
  title,
  subtitle,
  className,
  headerClassName,
}: MobileDrawerHeaderProps) {
  return (
    <div
      className={cn(
        "border-border/40 bg-card/96 shrink-0 border-b backdrop-blur-xs",
        className
      )}
    >
      <DrawerHeader
        className={cn("px-4 pt-3 pb-3 text-left!", headerClassName)}
      >
        <div className="min-w-0">
          <DrawerTitle className="text-foreground text-[17px] leading-5.5 font-semibold tracking-tight">
            {title}
          </DrawerTitle>
          {subtitle ? (
            <DrawerDescription className="text-muted-foreground pt-0.5 text-[13px] leading-4.5">
              {subtitle}
            </DrawerDescription>
          ) : null}
        </div>
      </DrawerHeader>
    </div>
  );
}

export function MobileDrawer({
  open,
  onOpenChange,
  onEscapeKeyDown,
  title,
  subtitle,
  headerless = false,
  children,
  pinnedContent,
  footerContent,
  nested = false,
  repositionInputs = false,
  bodyClassName,
  contentClassName,
  overlayClassName,
}: MobileDrawerProps) {
  const content = (
    <DrawerPortal>
      <DrawerPrimitive.Overlay
        data-slot="mobile-drawer-overlay"
        className={cn(
          "data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-50 bg-black/20",
          overlayClassName
        )}
      />
      <DrawerPrimitive.Content
        onEscapeKeyDown={onEscapeKeyDown}
        data-slot="mobile-drawer-content"
        className={cn(
          "group/drawer-content border-border/50 bg-card fixed inset-x-0 bottom-0 z-50 flex h-auto max-h-[85dvh] flex-col gap-0 overflow-hidden rounded-t-2xl border text-sm shadow-[0_-16px_36px_rgba(0,0,0,0.14)] lg:hidden",
          contentClassName
        )}
      >
        <DrawerPrimitive.Handle className="bg-border! mx-auto mt-2 h-1 w-8.5! shrink-0 self-center rounded-full opacity-100!" />
        {headerless ? (
          <DrawerTitle className="sr-only">{title}</DrawerTitle>
        ) : (
          <MobileDrawerHeader title={title} subtitle={subtitle} />
        )}
        {pinnedContent}
        <div
          className={cn(
            "min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-y-contain px-4 pt-3 pb-6 [-webkit-overflow-scrolling:touch]",
            bodyClassName
          )}
        >
          {children}
        </div>
        {footerContent}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  );

  const drawerProps = {
    direction: "bottom" as const,
    modal: true,
    onOpenChange,
    open,
    repositionInputs,
  };

  const Root = nested ? DrawerPrimitive.NestedRoot : Drawer;
  return <Root {...drawerProps}>{content}</Root>;
}
