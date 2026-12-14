import { getTranslations } from "@/i18n/server";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { getRequestHeaders } from "@tanstack/react-start/server";
import { notFound } from "@tanstack/react-router";

import { getCurrentUserFromHeaders } from "@/lib/server/auth-session";

export const loadPage = createServerFn({
  method: "GET",
  strict: { output: false },
})
  .validator(
    z.record(
      z.string(),
      z.union([z.string(), z.array(z.string()), z.undefined()])
    )
  )
  .handler(async () => {
    const user = await getCurrentUserFromHeaders(
      new Headers(getRequestHeaders())
    );
    if (user?.role !== "admin") throw notFound();

    return {
      metadata: {
        title: (await getTranslations("dashboard.teams"))("title"),
        robots: { index: false, follow: false },
      },
    };
  });
