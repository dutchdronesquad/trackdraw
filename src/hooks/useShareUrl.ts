import { useEffect } from "react";
import { useEditor } from "@/store/editor";
import { decodeDesign } from "@/lib/share";
import { useParams } from "@tanstack/react-router";

export function useShareUrl() {
  const replaceDesign = useEditor((s) => s.replaceDesign);
  const params = useParams({ strict: false });

  useEffect(() => {
    const token = params?.token;
    if (!token) return;
    const design = decodeDesign(token);
    if (design) {
      replaceDesign(design);
    }
  }, [params?.token, replaceDesign]);
}
