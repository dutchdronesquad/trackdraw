import { Button, type ButtonProps } from "@/components/ui/button";
import {
  inspectorActionBtnClass,
  inspectorActionBtnDangerClass,
} from "@/lib/inspector/single/view-model";
import { cn } from "@/lib/utils";

type Props = Omit<ButtonProps, "variant" | "size" | "asChild"> & {
  danger?: boolean;
  size?: "default" | "icon";
};

export function InspectorActionButton({
  danger = false,
  size = "default",
  className,
  ...props
}: Props) {
  return (
    <Button
      type="button"
      variant="ghost"
      size={size}
      className={cn(
        danger ? inspectorActionBtnDangerClass : inspectorActionBtnClass,
        "min-w-0 py-0 [&_svg]:size-3",
        danger && "hover:text-red-500",
        size === "icon" && "shrink-0 px-0",
        className
      )}
      {...props}
    />
  );
}
