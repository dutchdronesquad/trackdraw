import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const state = vi.hoisted(() => ({
  teamsAccess: false,
  calls: [] as Request[],
}));
vi.mock("@/lib/server/desktop/settings-session", () => ({
  getDesktopSettingsHeaders: async () => ({
    ok: true,
    origin: "https://trackdraw.app",
    teamsAccess: state.teamsAccess,
    headers: new Headers({
      cookie: "server-only",
      origin: "https://trackdraw.app",
      "content-type": "application/json",
    }),
  }),
}));
vi.mock("@/app/api/teams/route", () => ({
  GET: async (request: Request) => {
    state.calls.push(request);
    return Response.json({ ok: true, team: { id: "club" } });
  },
  POST: async (request: Request) => {
    state.calls.push(request);
    return Response.json({ ok: true });
  },
}));
vi.mock("@/app/api/teams/succession/route", () => ({
  GET: async (request: Request) => {
    state.calls.push(request);
    return Response.json({ ok: true, cases: [] });
  },
  POST: async (request: Request) => {
    state.calls.push(request);
    return Response.json({ ok: true });
  },
}));
import { POST } from "@/app/api/desktop/settings/route";
const call = async (path: string, method: string, body?: unknown) =>
  (
    await POST(
      new Request("https://trackdraw.app/api/desktop/settings", {
        method: "POST",
        body: JSON.stringify({ path, method, body }),
        headers: { "content-type": "application/json" },
      })
    )
  ).json();
afterEach(() => {
  state.teamsAccess = false;
  state.calls.length = 0;
});
describe("desktop team adapter", () => {
  it("keeps settings-only grants out of team rosters, commands and recovery", async () => {
    for (const [path, method] of [
      ["/api/teams?teamId=club", "GET"],
      ["/api/teams", "POST"],
      ["/api/teams/succession", "GET"],
    ])
      expect(
        (await call(path, method, { action: "create", name: "Club" })).status
      ).toBe(403);
    expect(state.calls).toHaveLength(0);
  });
  it("delegates opted-in actions to the existing permission-checking handlers", async () => {
    state.teamsAccess = true;
    expect((await call("/api/teams?teamId=club", "GET")).status).toBe(200);
    expect(
      (
        await call("/api/teams", "POST", {
          action: "invite",
          teamId: "club",
          email: "pilot@example.invalid",
          role: "viewer",
        })
      ).status
    ).toBe(200);
    expect(new URL(state.calls[0].url).searchParams.get("teamId")).toBe("club");
    expect(await state.calls[1].json()).toMatchObject({
      action: "invite",
      role: "viewer",
    });
    expect(state.calls[1].headers.get("cookie")).toBe("server-only");
    expect(
      (
        await call("/api/teams", "POST", {
          action: "role",
          teamId: "club",
          userId: "pilot",
          role: "admin",
        })
      ).status
    ).toBe(400);
    expect(state.calls).toHaveLength(2);
  });
  it("permits member recovery while refusing staff operations", async () => {
    state.teamsAccess = true;
    expect(
      (await call("/api/teams/succession?teamId=club", "GET")).status
    ).toBe(200);
    expect(
      (
        await call("/api/teams/succession", "POST", {
          action: "apply",
          caseId: "case",
        })
      ).status
    ).toBe(200);
    expect((await call("/api/teams/succession?admin=1", "GET")).status).toBe(
      403
    );
    expect(
      (
        await call("/api/teams/succession", "POST", {
          action: "confirm-notice",
          caseId: "case",
        })
      ).status
    ).toBe(403);
    expect(state.calls).toHaveLength(2);
  });
});
