import { beforeEach, expect, it, vi } from "vitest";
const user = vi.hoisted(() => vi.fn());
const database = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("Privileged query reached");
  })
);
vi.mock("@/lib/server/auth-session", () => ({
  getCurrentUserFromHeaders: user,
}));
vi.mock("@/lib/server/db", () => ({ getDatabase: database }));
import { loadDashboard } from "@/page-loaders/dashboard";
import { loadPage as overview } from "@/page-loaders/dashboard-index";
import { loadPage as audit } from "@/page-loaders/dashboard-audit";
import { loadPage as email } from "@/page-loaders/dashboard-email-preview";
import { loadPage as metrics } from "@/page-loaders/dashboard-metrics";
import { loadPage as planning } from "@/page-loaders/dashboard-metrics-planning";
import { loadPage as year } from "@/page-loaders/dashboard-metrics-year-in-numbers";
import { loadPage as teams } from "@/page-loaders/dashboard-teams";
import { loadPage as users } from "@/page-loaders/dashboard-users";
import { loadPage as keys } from "@/page-loaders/dashboard-api-keys";
import { loadPage as shares } from "@/page-loaders/dashboard-shares";
beforeEach(() => vi.clearAllMocks());
const loaders = [
  loadDashboard,
  () => overview({ data: {} }),
  () => audit({ data: {} }),
  () => email({ data: {} }),
  () => metrics({ data: {} }),
  () => planning({ data: {} }),
  () => year({ data: {} }),
  () => teams({ data: {} }),
  users,
  keys,
  shares,
];
it.each(loaders)(
  "rejects anonymous direct loader calls before querying private data",
  async (loader) => {
    user.mockResolvedValue(null);
    await expect(loader()).rejects.toBeInstanceOf(Error);
    expect(database).not.toHaveBeenCalled();
  }
);
it.each(loaders)(
  "rejects ordinary accounts even when a privileged loader is called directly",
  async (loader) => {
    user.mockResolvedValue({ id: "local", role: "user" });
    await expect(loader()).rejects.toBeInstanceOf(Error);
    expect(database).not.toHaveBeenCalled();
  }
);
