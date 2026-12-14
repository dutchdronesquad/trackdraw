// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createDefaultDesign } from "@/lib/track/design";
import { useEditor } from "@/store/editor";
import { createMemoryStorage } from "../helpers/storage";
vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@tanstack/react-router")>();
  const { createRouterDouble } = await import("../helpers/router");
  return {
    ...actual,
    ...createRouterDouble({
      useSearchParams: () => new URLSearchParams("view=2d"),
    }),
  };
});
vi.mock("@/lib/auth-client", () => ({
  authClient: {
    useSession: () => ({ data: { user: { id: "owner", name: "Owner" } } }),
  },
}));
vi.mock("@/lib/browser-lazy", () => ({ browserLazy: () => () => null }));
vi.mock("@/components/SidebarDialog", () => ({
  SidebarDialog: ({
    children,
    navItems,
    onItemChange,
  }: {
    children: React.ReactNode;
    navItems: { id: string; label: string }[];
    onItemChange: (id: string) => void;
  }) => (
    <div>
      {navItems.map((item) => (
        <button key={item.id} onClick={() => onItemChange(item.id)}>
          {item.label}
        </button>
      ))}
      {children}
    </div>
  ),
}));
import ShareDialog from "@/components/dialogs/ShareDialog";
const fetched = vi.fn();
beforeEach(() => {
  vi.stubGlobal("localStorage", createMemoryStorage());
  vi.stubGlobal("fetch", fetched);
  useEditor.getState().replaceDesign({
    ...createDefaultDesign(),
    id: "private-id",
    title: "Saved team race",
  });
  fetched.mockImplementation(async (_url: string, options?: RequestInit) => ({
    ok: true,
    status: 200,
    json: async () =>
      options?.method
        ? {
            ok: true,
            share: {
              token: "snapshot",
              path: "/share/snapshot",
              expiresAt: null,
              shareType: "published",
            },
          }
        : { ok: true, share: null, shares: [] },
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it("explains the public audience and publishes only an explicit saved revision, never the private canvas", async () => {
  render(
    <ShareDialog
      open
      onOpenChange={() => {}}
      teamId="club"
      projectId="race"
      revision={7}
    />
  );
  await screen.findByText("Anyone with the link can view this snapshot.");
  await waitFor(() => expect(fetched).toHaveBeenCalledTimes(1));
  expect(fetched.mock.calls[0][0]).toContain(
    "/api/team-projects/publication?teamId=club&projectId=race"
  );
  fireEvent.click(screen.getByRole("button", { name: "Create link" }));
  await screen.findByRole("button", { name: "Update link" });
  const mutation = fetched.mock.calls.find(
    ([, options]) => options?.method === "POST"
  );
  expect(mutation).toBeTruthy();
  const body = JSON.parse(String(mutation?.[1]?.body));
  expect(body).toEqual({
    action: "publish",
    teamId: "club",
    projectId: "race",
    revision: 7,
    view: "2d",
  });
  expect(localStorage.getItem("trackdraw-anon-share")).toBeNull();
});
it("does not publish an existing snapshot when its dialog opens or its embed tab is selected", async () => {
  fetched.mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({
      ok: true,
      share: {
        token: "stable",
        expiresAt: null,
        shareType: "published",
      },
      shares: [],
    }),
  });
  render(
    <ShareDialog
      open
      onOpenChange={() => {}}
      teamId="club"
      projectId="race"
      revision={7}
    />
  );
  await screen.findByRole("button", { name: "Copy link" });
  fireEvent.click(screen.getByRole("button", { name: "Embed" }));
  await screen.findByRole("button", { name: "Copy code" });
  expect(
    fetched.mock.calls.filter(([, options]) => options?.method === "POST")
  ).toHaveLength(0);
});

it("keeps share links and embeds available without gallery controls", async () => {
  fetched.mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({
      ok: true,
      share: { token: "stable", expiresAt: null, shareType: "published" },
      shares: [],
    }),
  });
  render(
    <ShareDialog
      open
      onOpenChange={() => {}}
      teamId="club"
      projectId="race"
      revision={7}
    />
  );
  await screen.findByRole("button", { name: "Copy link" });
  expect(screen.queryByRole("button", { name: "Gallery" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Embed" }));
  expect(screen.getByDisplayValue(/iframe.*embed\/stable/)).toBeTruthy();
  expect(fetched.mock.calls.every(([, options]) => !options?.method)).toBe(
    true
  );
});

it("keeps a remaining retained link selectable after revoking the selected link", async () => {
  const retained = {
    title: "Older snapshot",
    expiresAt: null,
    shareType: "published",
  };
  fetched.mockImplementation(async (_url: string, options?: RequestInit) => ({
    ok: true,
    status: 200,
    json: async () =>
      options?.method
        ? { ok: true }
        : {
            ok: true,
            share: { ...retained, token: "first" },
            shares: [
              { ...retained, token: "first" },
              { ...retained, token: "second" },
            ],
          },
  }));
  render(
    <ShareDialog
      open
      onOpenChange={() => {}}
      teamId="club"
      projectId="race"
      revision={7}
    />
  );
  fireEvent.click(await screen.findByRole("button", { name: "Revoke" }));
  await screen.findByRole("button", { name: "Create link" });
  expect(
    screen.getByRole("combobox", { name: "Manage published link" })
  ).toBeTruthy();
});
