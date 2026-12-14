import { Suspense } from "react";
import { MagicLinkConfirm } from "./MagicLinkConfirm";

export default function MagicLinkPage() {
  return (
    <Suspense>
      <MagicLinkConfirm />
    </Suspense>
  );
}
