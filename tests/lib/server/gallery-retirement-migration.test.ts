import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { createMigratedDatabase, sqliteD1 } from "../../helpers/sqlite-d1";
import { createDefaultDesign, serializeDesign } from "@/lib/track/design";
import { cleanupAccountDeletionMedia } from "@/lib/server/account-deletion";

vi.mock("@tanstack/react-start/server-only", () => ({}));
const mocks = vi.hoisted(() => ({ db: vi.fn() }));
vi.mock("@/lib/server/db", () => ({ getDatabase: mocks.db }));
import { getSharesByUserId, resolveStoredShare } from "@/lib/server/shares";

let db: DatabaseSync;
const migration = readFileSync(
  new URL("../../../migrations/0040_remove_gallery.sql", import.meta.url),
  "utf8"
);

beforeEach(() => {
  db = createMigratedDatabase("0039_year_number_account_history.sql");
  mocks.db.mockResolvedValue(sqliteD1(db));
  const now = new Date().toISOString();
  db.prepare(
    "INSERT INTO users(id,email,createdAt,updatedAt) VALUES('owner','owner@example.invalid',?,?)"
  ).run(now, now);
  for (const state of ["listed", "featured", "hidden", "unlisted"]) {
    const design = {
      ...createDefaultDesign(state),
      title: `Retained ${state}`,
    };
    db.prepare(
      `INSERT INTO shares(id,token,design_json,title,created_at,updated_at,published_at,owner_user_id,share_type,expires_at,revoked_at)
       VALUES(?,?,?,?,?,?,?,'owner',?,?,?)`
    ).run(
      state,
      state,
      JSON.stringify(serializeDesign(design)),
      design.title,
      now,
      now,
      now,
      state === "unlisted" ? "temporary" : "published",
      state === "unlisted" ? "2020-01-01" : null,
      state === "hidden" ? now : null
    );
    db.prepare(
      `INSERT INTO gallery_entries(id,share_token,owner_user_id,gallery_state,gallery_title,gallery_description,gallery_preview_image,created_at,updated_at)
       VALUES(?,?,'owner',?,'Old gallery title','Old description',?,?,?)`
    ).run(
      state,
      state,
      state,
      state === "listed" ? "custom.webp" : null,
      now,
      now
    );
  }
});

afterEach(() => db.close());

function migrate() {
  db.exec("BEGIN");
  db.exec(migration);
  db.exec("COMMIT");
}

describe("gallery retirement", () => {
  it("preserves every stored snapshot, token, owner, expiry and revocation state", async () => {
    const before = db.prepare("SELECT * FROM shares ORDER BY token").all();
    migrate();
    expect(db.prepare("SELECT * FROM shares ORDER BY token").all()).toEqual(
      before
    );
    expect((await resolveStoredShare("listed")).status).toBe("available");
    expect((await resolveStoredShare("featured")).status).toBe("available");
    expect((await resolveStoredShare("hidden")).status).toBe("revoked");
    expect((await resolveStoredShare("unlisted")).status).toBe("expired");
    const shares = await getSharesByUserId("owner");
    expect(shares.map((share) => share.token).sort()).toEqual([
      "featured",
      "listed",
    ]);
    expect(shares.every((share) => !("galleryState" in share))).toBe(true);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(
      db
        .prepare("SELECT name FROM sqlite_master WHERE name='gallery_entries'")
        .all()
    ).toEqual([]);
    expect(
      db
        .prepare(
          "SELECT name FROM sqlite_master WHERE type='trigger' AND sql LIKE '%gallery_entries%'"
        )
        .all()
    ).toEqual([]);
  });

  it("queues canonical and custom previews for retryable cleanup without deleting shared tracks", async () => {
    migrate();
    const queued = db
      .prepare(
        "SELECT object_key FROM account_deletion_media ORDER BY object_key"
      )
      .all();
    expect(queued).toEqual([
      { object_key: "custom.webp" },
      { object_key: "gallery/previews/featured.webp" },
      { object_key: "gallery/previews/hidden.webp" },
      { object_key: "gallery/previews/listed.webp" },
      { object_key: "gallery/previews/unlisted.webp" },
    ]);
    const bucket = {
      delete: vi
        .fn()
        .mockRejectedValueOnce(new Error("Offline"))
        .mockResolvedValue(undefined),
    };
    await expect(
      cleanupAccountDeletionMedia(sqliteD1(db), bucket)
    ).rejects.toThrow();
    expect(
      db
        .prepare(
          "SELECT object_key FROM account_deletion_media ORDER BY object_key"
        )
        .all()
    ).toEqual(queued);
    await cleanupAccountDeletionMedia(sqliteD1(db), bucket);
    expect(db.prepare("SELECT * FROM account_deletion_media").all()).toEqual(
      []
    );
    expect(db.prepare("SELECT count(*) AS count FROM shares").get()).toEqual({
      count: 4,
    });
  });
});
