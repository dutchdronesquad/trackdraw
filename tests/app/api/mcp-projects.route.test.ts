import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { viewerSnapshotFromApi } from "@trackdraw/schema/snapshot/api";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { POST, GET } from "@/app/api/mcp/route";
import { z } from "zod";
import * as projects from "@/lib/server/projects";
import { getDatabase } from "@/lib/server/db";
import { createMigratedDatabase, sqliteD1 } from "../../helpers/sqlite-d1";
import { createDefaultDesign, serializeDesign } from "@/lib/track/design";
import {
  getProjectForUser,
  listProjectSummariesForUser,
} from "@/lib/server/projects";
import {
  toApiOverlayPackage,
  toApiProjectSummary,
  toApiProjectSummaryLight,
  toApiTrackPackage,
  toApiViewerSnapshotPackage,
} from "@/lib/server/api-projects";
import { PROJECT_READ_TOOLS } from "@/lib/server/mcp/project-tools";
import { MCP_MAX_RESULT_BYTES } from "@/lib/server/mcp/project-context";
import { TRACK_ANALYSIS_TOOLS } from "@/lib/server/mcp/analysis-tools";
import type { Shape } from "@/lib/types";
vi.mock("@tanstack/react-start/server-only", () => ({}));
const oauth = vi.hoisted(() => ({ claims: vi.fn() }));
vi.mock("@/lib/server/auth", () => ({
  getAuth: async () => ({ api: { verifyMcpAccessToken: oauth.claims } }),
}));
vi.mock("@/lib/server/db", () => ({ getDatabase: vi.fn() }));
let sqlite: ReturnType<typeof createMigratedDatabase>;
let scopes: string;
let client: Client;
const endpoint = "https://trackdraw.app/api/mcp";
const gate: Shape = {
  id: "gate",
  kind: "gate",
  x: 5,
  y: 5,
  rotation: 0,
  width: 3,
  height: 2,
};
function save(
  id: string,
  owner = "owner",
  shapes: Shape[] = [gate],
  archived = false
) {
  const design = createDefaultDesign();
  design.id = id;
  design.title = "Track " + id;
  design.updatedAt = "2026-10-20T10:00:00Z";
  design.shapeOrder = shapes.map((s) => s.id);
  design.shapeById = Object.fromEntries(shapes.map((s) => [s.id, s]));
  sqlite
    .prepare(
      "INSERT INTO projects(id,owner_user_id,title,design_json,field_width,field_height,shape_count,created_at,updated_at,archived_at) VALUES(?,?,?,?,?,?,?,'2026-10-20','2026-10-20',?)"
    )
    .run(
      id,
      owner,
      design.title,
      JSON.stringify(serializeDesign(design)),
      design.field.width,
      design.field.height,
      shapes.length,
      archived ? "2026-10-20" : null
    );
}
async function call(name: string, args: Record<string, unknown> = {}) {
  const response = CallToolResultSchema.parse(
    await client.callTool({ name, arguments: args })
  );
  if (response.isError && !response.structuredContent) {
    const text = response.content.find((item) => item.type === "text");
    return {
      ...response,
      structuredContent:
        text?.type === "text" && text.text.startsWith("{")
          ? JSON.parse(text.text)
          : undefined,
    };
  }
  return response;
}
async function data(name: string, args: Record<string, unknown> = {}) {
  const response = await call(name, args);
  expect(response.isError, JSON.stringify(response.structuredContent)).not.toBe(
    true
  );
  return z.record(z.string(), z.unknown()).parse(response.structuredContent);
}
beforeEach(async () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://trackdraw.app");
  vi.stubEnv("NEXT_PUBLIC_APP_ENV", "production");
  vi.spyOn(console, "info").mockImplementation(() => {});
  scopes = "mcp:read projects:read";
  sqlite = createMigratedDatabase();
  sqlite.exec(
    "INSERT INTO users(id,name,email,createdAt,updatedAt,last_active_at) VALUES('owner','Pilot','owner@example.invalid','2026-10-20','2026-10-20','2099-01-01'),('other','Other','other@example.invalid','2026-10-20','2026-10-20','2099-01-01'); INSERT INTO oauthClient(id,clientId,redirectUris) VALUES('client','client','[]'); INSERT INTO oauthConsent(id,clientId,userId,scopes,resources,createdAt,updatedAt) VALUES('consent','client','owner','[\"mcp:read\",\"projects:read\"]','[\"https://trackdraw.app/api/mcp\"]','2026-10-20','2026-10-20');"
  );
  vi.mocked(getDatabase).mockResolvedValue(sqliteD1(sqlite));
  oauth.claims.mockImplementation(async () => ({
    active: true,
    iss: "https://trackdraw.app/api/auth",
    aud: endpoint,
    sub: "owner",
    client_id: "client",
    scope: scopes,
    exp: Math.floor(Date.now() / 1000) + 3600,
  }));
  client = new Client({ name: "project-test", version: "1" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(endpoint), {
      requestInit: { headers: { Authorization: "Bearer test" } },
      fetch: async (url, init) => {
        const r = new Request(url, init);
        return r.method === "POST" ? POST(r) : GET(r);
      },
    })
  );
});
afterEach(async () => {
  await client?.close();
  sqlite?.close();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
describe("owned project MCP tools with real persistence, serializers and SDK", () => {
  it("does not serialize geometry outside the requested page", async () => {
    save("paged", "owner", [gate, { ...gate, id: "outside" }]);
    const project = (await getProjectForUser("paged", "owner"))!;
    const outside = vi.fn(() => {
      throw new Error("Unrequested geometry serialized");
    });
    Object.defineProperty(project.design.shapeById.outside, "name", {
      enumerable: true,
      get: outside,
    });
    vi.spyOn(projects, "getProjectForUser").mockResolvedValue(project);
    const page = await data("get_track", { project_id: "paged", limit: 1 });
    expect(page.shape_count).toBe(2);
    expect(page.shapes).toMatchObject([{ id: "gate" }]);
    expect(outside).not.toHaveBeenCalled();
  });
  it("does not serialize polyline coordinates outside the requested point page", async () => {
    save("route-page", "owner", [
      {
        id: "route",
        kind: "polyline",
        x: 0,
        y: 0,
        rotation: 0,
        points: [
          { x: 1, y: 2 },
          { x: 3, y: 4 },
        ],
      },
    ]);
    const project = (await getProjectForUser("route-page", "owner"))!;
    const route = project.design.shapeById.route;
    if (route.kind !== "polyline") throw new Error("Expected a route");
    const outside = vi.fn(() => {
      throw new Error("Unrequested point serialized");
    });
    Object.defineProperty(route.points[1], "x", {
      enumerable: true,
      get: outside,
    });
    vi.spyOn(projects, "getProjectForUser").mockResolvedValue(project);
    const summary = await data("get_track", { project_id: "route-page" });
    expect(summary.shapes).toMatchObject([
      { id: "route", point_count: 2, geometry_omitted: true },
    ]);
    const page = await data("get_track", {
      project_id: "route-page",
      shape_id: "route",
      limit: 1,
    });
    expect(page.shape).toMatchObject({
      points: [{ x: 1, y: 2 }],
      point_count: 2,
    });
    expect(outside).not.toHaveBeenCalled();
  });
  it("keeps tool failures readable after SDK output-schema discovery", async () => {
    save(
      "large",
      "owner",
      Array.from({ length: 2001 }, (_, i) => ({ ...gate, id: String(i) }))
    );
    await client.listTools();
    for (const [name, args, code] of [
      ["get_project", { project_id: "missing" }, "not_found"],
      [
        "get_track",
        { project_id: "large", cursor: "invalid" },
        "invalid_cursor",
      ],
      ["analyze_track", { project_id: "large" }, "response_too_large"],
      ["get_overlay", { project_id: "large" }, "response_too_large"],
      ["get_viewer_snapshot", { project_id: "large" }, "response_too_large"],
    ] as const) {
      const response = CallToolResultSchema.parse(
        await client.callTool({ name, arguments: args })
      );
      expect(response.isError).toBe(true);
      expect(response.structuredContent).toBeUndefined();
      expect(response.content).toEqual([
        { type: "text", text: expect.any(String) },
      ]);
      const text = response.content[0];
      expect(text.type === "text" && JSON.parse(text.text)).toMatchObject({
        error: { code },
      });
    }
  });
  it("advertises tools only for live project-read consent", async () => {
    expect((await client.listTools()).tools.map((t) => t.name)).toEqual([
      "get_account",
      "get_track_catalog",
      ...PROJECT_READ_TOOLS,
      ...TRACK_ANALYSIS_TOOLS,
    ]);
    expect((await data("get_account")).mcp).toMatchObject({
      project_reads: true,
      project_writes: false,
    });
    scopes = "mcp:read";
    expect((await client.listTools()).tools.map((t) => t.name)).toEqual([
      "get_account",
      "get_track_catalog",
    ]);
    expect((await data("get_account")).mcp).toMatchObject({
      project_reads: false,
    });
    expect((await call("get_project", { project_id: "private" })).isError).toBe(
      true
    );
    scopes = "mcp:read projects:read";
    sqlite.exec("UPDATE oauthConsent SET scopes='[\"mcp:read\"]'");
    await expect(client.listTools()).rejects.toThrow();
  });
  it("analyzes persisted tracks and compares only two explicitly selected owned projects", async () => {
    save("a");
    save("b", "owner", [gate, { ...gate, id: "second" }]);
    save("secret", "other");
    save("archived", "owner", [gate], true);
    const analysis = await data("analyze_track", { project_id: "b" });
    expect(analysis).toMatchObject({
      type: "track_analysis",
      source: { id: "b" },
      facts: {
        material_item_count: 2,
        materials: [{ kind: "gate", quantity: 2 }],
      },
      measured: { route_length_m: null },
    });
    const comparison = await data("compare_tracks", {
      left_project_id: "a",
      right_project_id: "b",
    });
    expect(comparison).toMatchObject({
      type: "track_comparison",
      left: { source: { id: "a" } },
      right: { source: { id: "b" } },
      differences: {
        direction: "right_minus_left",
        material_item_count: 1,
        route_length_m: null,
      },
    });
    expect(JSON.stringify(comparison)).not.toContain('"materials"');
    for (const id of ["secret", "archived", "missing", "share-token"]) {
      for (const args of [
        { left_project_id: id, right_project_id: "a" },
        { left_project_id: "a", right_project_id: id },
      ]) {
        const response = await call("compare_tracks", args);
        expect(response.isError).toBe(true);
        expect(response.structuredContent).toEqual({
          error: { code: "not_found", message: expect.any(String) },
        });
      }
    }
    scopes = "mcp:read";
    for (const name of TRACK_ANALYSIS_TOOLS)
      expect(
        (
          await call(
            name,
            name === "analyze_track"
              ? { project_id: "a" }
              : { left_project_id: "a", right_project_id: "b" }
          )
        ).isError
      ).toBe(true);
  });
  it("bounds analysis input and output and rejects unsupported requested metrics", async () => {
    save(
      "large",
      "owner",
      Array.from({ length: 2001 }, (_, i) => ({ ...gate, id: String(i) }))
    );
    expect(
      (await call("analyze_track", { project_id: "large" })).structuredContent
    ).toMatchObject({ error: { code: "response_too_large" } });
    save(
      "many",
      "owner",
      Array.from({ length: 300 }, (_, i) => ({
        ...gate,
        id: String(i),
        width: i + 1,
      }))
    );
    expect(
      (await call("analyze_track", { project_id: "many" })).structuredContent
    ).toMatchObject({ error: { code: "response_too_large" } });
    expect(
      (
        await call("compare_tracks", {
          left_project_id: "many",
          right_project_id: "many",
        })
      ).isError
    ).not.toBe(true);
    expect(
      (await call("analyze_track", { project_id: "many", metrics: ["safety"] }))
        .isError
    ).toBe(true);
  });
  it("requires update scope on both token and live consent for preview, apply and recovery", async () => {
    save("track");
    expect(
      (await client.listTools()).tools.some(
        (tool) => tool.name === "preview_track_edit"
      )
    ).toBe(false);
    expect(
      (
        await call("preview_track_edit", {
          project_id: "track",
          base_revision: 1,
          changes: [{ shape_id: gate.id, patch: { x: 15 } }],
        })
      ).isError
    ).toBe(true);
    scopes += " projects:update";
    await expect(client.listTools()).rejects.toThrow();
    sqlite.exec(
      `UPDATE oauthConsent SET scopes='["mcp:read","projects:read","projects:update"]'`
    );
    expect(
      (await data("get_project", { project_id: "track" })).project
    ).toMatchObject({ revision: 1 });
    const proposal = await data("preview_track_edit", {
      project_id: "track",
      base_revision: 1,
      changes: [{ shape_id: gate.id, patch: { x: 15 } }],
    });
    const applied = await data("apply_track_edit", {
      project_id: "track",
      proposal_id: proposal.proposal_id,
      base_revision: 1,
    });
    expect(applied).toMatchObject({ revision: 2 });
    const versions = await data("list_project_versions", {
      project_id: "track",
    });
    expect(versions.versions).toHaveLength(1);
    sqlite.exec(
      `UPDATE oauthConsent SET scopes='["mcp:read","projects:read"]'`
    );
    await expect(client.listTools()).rejects.toThrow();
  });

  it("requires explicit live create consent and creates new projects idempotently", async () => {
    const proposal = {
      version: 2,
      title: "Practice track",
      constraints: {
        field: { width: 30, height: 20 },
        inventory: {
          gate: 2,
          tower: 0,
          ladder: 0,
          divegate: 0,
          startfinish: 0,
          flag: 0,
          cone: 0,
          barrier: 0,
        },
      },
      shapes: [{ ...gate, x: 10, y: 10 }],
    };
    const args = { idempotency_key: "request1", proposal };
    expect((await call("create_track", args)).isError).toBe(true);
    const catalog = await data("get_track_catalog", { limit: 20 });
    expect(catalog).toMatchObject({
      type: "track_catalog",
      design_version: 2,
      proposal_schema: { type: "object" },
    });
    expect(
      new TextEncoder().encode(JSON.stringify(catalog)).byteLength
    ).toBeLessThan(MCP_MAX_RESULT_BYTES);
    scopes += " projects:create";
    await expect(client.listTools()).rejects.toThrow();
    sqlite.exec(
      `UPDATE oauthConsent SET scopes='["mcp:read","projects:read","projects:create"]'`
    );
    expect((await data("get_account")).mcp).toMatchObject({
      project_creation: true,
      project_writes: true,
    });
    save("existing");
    const first = await data("create_track", args);
    expect(first).toMatchObject({
      type: "project",
      replayed: false,
      design_version: 2,
      studio_url: expect.stringContaining("/studio/open/"),
    });
    expect(first.project_id).not.toBe("existing");
    const [again, concurrent] = await Promise.all([
      data("create_track", args),
      data("create_track", args),
    ]);
    expect(again.project_id).toBe(first.project_id);
    expect(concurrent.project_id).toBe(first.project_id);
    expect(again.replayed).toBe(true);
    expect(
      sqlite.prepare("SELECT COUNT(*) AS count FROM projects").get()
    ).toMatchObject({ count: 2 });
    const stored = await getProjectForUser(String(first.project_id), "owner");
    expect(stored?.design.id).toBe(first.project_id);
    expect(stored?.design.field).toMatchObject({ width: 30, height: 20 });
    // A later Studio edit must survive an MCP retry.
    sqlite
      .prepare("UPDATE projects SET title='Edited' WHERE id=?")
      .run(String(first.project_id));
    expect((await data("create_track", args)).title).toBe("Edited");
    const changed = await call("create_track", {
      ...args,
      proposal: { ...proposal, title: "Different" },
    });
    expect(changed.structuredContent).toMatchObject({
      error: { code: "idempotency_conflict" },
    });
    const invalid = await call("create_track", {
      idempotency_key: "invalid",
      proposal: { ...proposal, shapes: [{ ...gate, x: 0 }] },
    });
    expect(invalid.structuredContent).toMatchObject({
      error: { code: "validation_failed", issues: [{ code: "outside_field" }] },
    });
    expect(
      sqlite.prepare("SELECT COUNT(*) AS count FROM mcp_draft_requests").get()
    ).toMatchObject({ count: 1 });
    sqlite
      .prepare("UPDATE projects SET archived_at='2026-10-20' WHERE id=?")
      .run(String(first.project_id));
    expect((await call("create_track", args)).structuredContent).toMatchObject({
      error: { code: "project_unavailable" },
    });
    sqlite
      .prepare("DELETE FROM projects WHERE id=?")
      .run(String(first.project_id));
    expect((await call("create_track", args)).structuredContent).toMatchObject({
      error: { code: "project_unavailable" },
    });
    // Same request key in a different account creates only that account's own project.
    const { createMcpProjectForUser } = await import("@/lib/server/projects");
    const foreign = await createMcpProjectForUser(
      "other",
      stored!.design,
      "request1",
      "other-hash"
    );
    expect(foreign.project.ownerUserId).toBe("other");
    expect(await getProjectForUser(foreign.project.id, "owner")).toBeNull();
    sqlite.exec(
      `UPDATE oauthConsent SET scopes='["mcp:read","projects:read"]'`
    );
    await expect(client.listTools()).rejects.toThrow();
  });
  it("paginates owned summaries using bounded SQL in REST order", async () => {
    save("b");
    save("a");
    save("c");
    save("secret", "other");
    save("archived", "owner", [gate], true);
    const queries: string[] = [];
    vi.mocked(getDatabase).mockResolvedValue(
      sqliteD1(sqlite, (query) => queries.push(query))
    );
    const first = await data("list_projects", { limit: 2 });
    const listingSql = queries.filter((query) => query.includes("field_width"));
    expect(listingSql).toHaveLength(1);
    expect(listingSql[0]).toMatch(/limit \?/i);
    expect(listingSql[0]).not.toContain("design_json");
    const page = first.pagination as { has_more: boolean; next_cursor: string };
    const all = await listProjectSummariesForUser("owner");
    expect(first.data).toEqual(all.slice(0, 2).map(toApiProjectSummaryLight));
    expect(page.has_more).toBe(true);
    const second = await data("list_projects", {
      limit: 2,
      cursor: page.next_cursor,
    });
    expect(second.data).toEqual(all.slice(2).map(toApiProjectSummaryLight));
    expect(second.pagination).toMatchObject({
      has_more: false,
      next_cursor: null,
    });
    expect(JSON.stringify(first)).not.toContain("design");
  });
  it.each(["secret", "archived", "deleted", "share-token"])(
    "conceals unavailable %s projects in every read",
    async (id) => {
      save("secret", "other");
      save("archived", "owner", [gate], true);
      for (const name of [...PROJECT_READ_TOOLS, "analyze_track"].filter(
        (n) => n !== "list_projects"
      )) {
        const r = await call(name, { project_id: id });
        expect(r.isError).toBe(true);
        expect(r.structuredContent).toMatchObject({
          error: { code: "not_found" },
        });
      }
    }
  );
  it("rejects bad and cross-account cursors without project disclosure", async () => {
    save("a");
    save("b");
    save("secret", "other");
    for (const cursor of [
      "!invalid",
      Buffer.from(JSON.stringify("secret")).toString("base64url"),
      Buffer.from(JSON.stringify("missing")).toString("base64url"),
    ])
      expect(
        (await call("list_projects", { cursor })).structuredContent
      ).toMatchObject({ error: { code: "invalid_cursor" } });
    const page = await data("list_projects", { limit: 1 });
    sqlite.exec("UPDATE projects SET archived_at='2026-10-20' WHERE id='a'");
    expect(
      (
        await call("list_projects", {
          cursor: (page.pagination as { next_cursor: string }).next_cursor,
        })
      ).isError
    ).toBe(true);
  });
  it("preserves REST metadata, shape geometry and derived package contracts", async () => {
    const route: Shape = {
      id: "route",
      kind: "polyline",
      x: 0,
      y: 0,
      rotation: 0,
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 20, y: 10 },
      ],
    };
    save("track", "owner", [gate, route]);
    const project = (await getProjectForUser("track", "owner"))!;
    expect(
      (await data("get_project", { project_id: "track" })).project
    ).toEqual({ ...toApiProjectSummary(project), revision: project.revision });
    const track = await data("get_track", { project_id: "track", limit: 1 });
    expect(track.shapes).toEqual(toApiTrackPackage(project).shapes.slice(0, 1));
    expect(await data("get_overlay", { project_id: "track" })).toEqual(
      toApiOverlayPackage(project)
    );
    expect(await data("get_viewer_snapshot", { project_id: "track" })).toEqual(
      toApiViewerSnapshotPackage(project)
    );
    const viewerSnapshot = viewerSnapshotFromApi(
      await data("get_viewer_snapshot", { project_id: "track" })
    );
    expect(viewerSnapshot.design.shapes).toMatchObject([
      { id: gate.id, kind: "gate", width: gate.width, height: gate.height },
      { id: route.id, kind: "polyline", points: route.points },
    ]);
    const shapePage = await data("get_track", {
      project_id: "track",
      limit: 1,
      cursor: (track.pagination as { next_cursor: string }).next_cursor,
    });
    expect(shapePage.shapes).toMatchObject([
      { id: "route", point_count: 3, geometry_omitted: true },
    ]);
    expect((shapePage.shapes as object[])[0]).not.toHaveProperty("points");
    const points = await data("get_track", {
      project_id: "track",
      shape_id: "route",
      limit: 2,
    });
    const next = await data("get_track", {
      project_id: "track",
      shape_id: "route",
      limit: 2,
      cursor: (points.pagination as { next_cursor: string }).next_cursor,
    });
    expect([
      ...(points.shape as { points: unknown[] }).points,
      ...(next.shape as { points: unknown[] }).points,
    ]).toEqual(toApiTrackPackage(project).shapes[1].points);
  });
  it("rejects cursors reused for another project, shape or revision", async () => {
    save("track", "owner", [gate, { ...gate, id: "two" }]);
    save("another", "owner", [gate, { ...gate, id: "two" }]);
    const first = await data("get_track", { project_id: "track", limit: 1 });
    const cursor = (first.pagination as { next_cursor: string }).next_cursor;
    for (const args of [
      { project_id: "another", cursor },
      { project_id: "track", shape_id: "gate", cursor },
    ])
      expect((await call("get_track", args)).structuredContent).toMatchObject({
        error: { code: "invalid_cursor" },
      });
    const project = (await getProjectForUser("track", "owner"))!;
    project.design.updatedAt = "2026-10-20T11:00:00Z";
    sqlite
      .prepare("UPDATE projects SET design_json=? WHERE id='track'")
      .run(JSON.stringify(serializeDesign(project.design)));
    expect(
      (await call("get_track", { project_id: "track", cursor })).isError
    ).toBe(true);
  });
  it("keeps large geometry inspectable while refusing oversized complete snapshots", async () => {
    const route: Shape = {
      id: "route",
      kind: "polyline",
      x: 0,
      y: 0,
      rotation: 0,
      points: Array.from({ length: 6000 }, (_, i) => ({ x: i, y: i % 20 })),
    };
    save("large", "owner", [route]);
    const summary = await data("get_track", { project_id: "large" });
    expect(summary.shapes).toMatchObject([{ point_count: 6000 }]);
    const points = await data("get_track", {
      project_id: "large",
      shape_id: "route",
      limit: 100,
    });
    expect((points.shape as { points: unknown[] }).points).toHaveLength(100);
    expect(
      new TextEncoder().encode(JSON.stringify(points)).length
    ).toBeLessThan(MCP_MAX_RESULT_BYTES);
    expect(
      (await call("get_viewer_snapshot", { project_id: "large" }))
        .structuredContent
    ).toMatchObject({ error: { code: "response_too_large" } });
  });
  it("returns an actionable error instead of truncating oversized shape pages", async () => {
    save(
      "dense",
      "owner",
      Array.from({ length: 100 }, (_, i) => ({
        ...gate,
        id: "gate-" + i,
        name: "x".repeat(1000),
      }))
    );
    const oversized = await call("get_track", {
      project_id: "dense",
      limit: 100,
    });
    expect(oversized.isError).toBe(true);
    expect(oversized.structuredContent).toMatchObject({
      error: { code: "response_too_large" },
    });
    const small = await data("get_track", { project_id: "dense", limit: 1 });
    expect(small.shapes).toHaveLength(1);
    expect(small.pagination).toMatchObject({ has_more: true });
    expect(new TextEncoder().encode(JSON.stringify(small)).length).toBeLessThan(
      MCP_MAX_RESULT_BYTES
    );
  });
  it("does not fetch or disclose private artwork through derived snapshots", async () => {
    save("art", "owner", [
      {
        ...gate,
        appearance: {
          source: "private",
          templateId: "gate-standard-v1",
          assetId: "other-user-private",
        },
        meta: { privateArtworkUrl: "https://private.invalid/secret" },
      },
    ]);
    const snapshot = await data("get_viewer_snapshot", { project_id: "art" });
    expect(snapshot.assets).toEqual([]);
    expect(JSON.stringify(snapshot)).not.toContain("privateArtworkUrl");
    expect(JSON.stringify(snapshot)).not.toContain("private.invalid");
    expect(
      (snapshot.design as { appearances?: unknown }).appearances
    ).toBeUndefined();
  });
  it("bounds invalid requests and sanitizes malformed stored designs", async () => {
    expect((await call("list_projects", { limit: 1000 })).isError).toBe(true);
    expect((await call("get_project", { project_id: " " })).isError).toBe(true);
    save("broken");
    sqlite.exec(
      "UPDATE projects SET design_json='private malformed document' WHERE id='broken'"
    );
    const r = await call("get_project", { project_id: "broken" });
    expect(r.structuredContent).toMatchObject({
      error: { code: "unavailable" },
    });
    expect(JSON.stringify(r)).not.toContain("private malformed");
  });
});

describe("explicit team MCP consent with real SDK and SQL", () => {
  function team() {
    sqlite.exec(
      "INSERT INTO teams(id,name,slug,createdAt) VALUES('club','Club','club','2026'); INSERT INTO team_members(id,organizationId,userId,role,createdAt) VALUES('member','club','owner','editor','2026')"
    );
    save("team-race");
    sqlite.exec(
      "UPDATE projects SET owner_user_id=NULL,owner_team_id='club' WHERE id='team-race'"
    );
  }
  function consent() {
    scopes =
      "mcp:read projects:read projects:create projects:update teams:access";
    sqlite
      .prepare("UPDATE oauthConsent SET scopes=?")
      .run(JSON.stringify(scopes.split(" ")));
  }
  it("requires token and live consent, then uses explicit team context for every representation", async () => {
    team();
    expect(
      (await call("get_project", { project_id: "team-race", team_id: "club" }))
        .structuredContent
    ).toMatchObject({ error: { code: "team_consent_required" } });
    scopes += " teams:access";
    await expect(client.listTools()).rejects.toThrow();
    consent();
    expect((await client.listTools()).tools.map((t) => t.name)).toContain(
      "list_teams"
    );
    expect(await data("list_teams")).toMatchObject({
      teams: [{ id: "club", name: "Club", role: "editor" }],
    });
    expect(await data("list_projects")).toMatchObject({ data: [] });
    for (const name of [
      "get_project",
      "get_track",
      "get_overlay",
      "get_viewer_snapshot",
    ]) {
      expect(
        (await call(name, { project_id: "team-race" })).structuredContent
      ).toMatchObject({ error: { code: "not_found" } });
      expect(
        (await call(name, { project_id: "team-race", team_id: "club" })).isError
      ).not.toBe(true);
    }
    sqlite.exec("DELETE FROM team_members WHERE userId='owner'");
    expect(await data("list_teams")).toMatchObject({ teams: [] });
    expect(
      (await call("get_project", { project_id: "team-race", team_id: "club" }))
        .structuredContent
    ).toMatchObject({ error: { code: "not_found" } });
  });
  it("creates team projects idempotently and applies reviewed proposals with live permissions", async () => {
    team();
    consent();
    const proposal = {
      version: 2,
      title: "Team draft",
      constraints: {
        field: { width: 30, height: 20 },
        inventory: {
          gate: 2,
          ladder: 0,
          divegate: 0,
          tower: 0,
          startfinish: 0,
          flag: 0,
          cone: 0,
          barrier: 0,
        },
      },
      shapes: [{ ...gate, x: 10, y: 10 }],
    };
    const args = { team_id: "club", idempotency_key: "team-create", proposal };
    const first = await data("create_track", args);
    expect(first.studio_url).toEqual(
      expect.stringContaining("teamId=club&teamProject=")
    );
    expect(await data("create_track", args)).toMatchObject({
      project_id: first.project_id,
      replayed: true,
    });
    const stored = sqlite
      .prepare("SELECT owner_team_id,owner_user_id FROM projects WHERE id=?")
      .get(String(first.project_id));
    expect(stored).toMatchObject({
      owner_team_id: "club",
      owner_user_id: null,
    });
    const metadata = await data("get_project", {
      project_id: "team-race",
      team_id: "club",
    });
    const preview = await data("preview_track_edit", {
      team_id: "club",
      project_id: "team-race",
      base_revision: (metadata.project as { revision: number }).revision,
      changes: [{ shape_id: "gate", patch: { x: 8 } }],
    });
    const apply = {
      team_id: "club",
      project_id: "team-race",
      base_revision: (metadata.project as { revision: number }).revision,
      proposal_id: preview.proposal_id,
    };
    sqlite.exec("UPDATE team_members SET role='viewer' WHERE userId='owner'");
    expect(
      (await call("apply_track_edit", apply)).structuredContent
    ).toMatchObject({ error: { code: "not_found" } });
    sqlite.exec("UPDATE team_members SET role='editor' WHERE userId='owner'");
    expect(await data("apply_track_edit", apply)).toMatchObject({
      revision: Number((metadata.project as { revision: number }).revision) + 1,
    });
  });
});
