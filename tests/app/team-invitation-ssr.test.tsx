import { expectCleanConsole } from "../helpers/console";
import { IntlProvider } from "use-intl";
import { renderToReadableStream } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { dialogs } from "@lang/en-US";
import InvitationRoute from "@/app/teams/invitation/[invitationId]/page";

expectCleanConsole();

vi.mock("@/i18n/catalogs", () => ({
  pickCatalogNamespaces: async () => ({ dialogs }),
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    useSession: () => ({ data: null, isPending: false }),
  },
}));

it("renders the direct invitation route with its own translations", async () => {
  const page = (
    <IntlProvider locale="en" timeZone="UTC" messages={{ dialogs }}>
      <InvitationRoute invitationId="invite" />
    </IntlProvider>
  );
  const onError = vi.fn();
  const stream = await renderToReadableStream(page, { onError });
  const html = await new Response(stream).text();
  expect(onError).not.toHaveBeenCalled();
  expect(html).toContain("Team invitation");
  expect(html).toContain("Sign in or create an account");
  expect(html).toContain("/login?callbackURL=%2Fteams%2Finvitation%2Finvite");
});
