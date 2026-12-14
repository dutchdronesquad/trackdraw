// @vitest-environment happy-dom
import { useState } from "react";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import {
  StudioDialogsProvider,
  useStudioDialogs,
} from "@/components/editor/StudioDialogsProvider";
import { parseUrlSearch, stringifyUrlSearch } from "@/lib/url-search";
vi.unmock("@tanstack/react-router");
afterEach(cleanup);
it("preserves the mounted editor and other query values across dialog switches and browser history", async () => {
  function Editor() {
    const dialogs = useStudioDialogs()!;
    const [edits, setEdits] = useState(0);
    return (
      <>
        <output data-testid="dialog">{dialogs.dialog ?? "closed"}</output>
        <output data-testid="edits">{edits}</output>
        <button onClick={() => setEdits((n) => n + 1)}>Edit</button>
        <button onClick={() => dialogs.setDialog("projects", true)}>
          Projects
        </button>
        <button onClick={() => dialogs.setDialog("export", true)}>
          Export
        </button>
      </>
    );
  }
  const root = createRootRoute({ component: Outlet });
  const studio = createRoute({
    getParentRoute: () => root,
    path: "/studio",
    component: () => (
      <StudioDialogsProvider>
        <Editor />
      </StudioDialogsProvider>
    ),
  });
  const history = createMemoryHistory({ initialEntries: ["/studio?view=3d"] });
  const router = createRouter({
    routeTree: root.addChildren([studio]),
    history,
    parseSearch: parseUrlSearch,
    stringifySearch: stringifyUrlSearch,
  });
  render(<RouterProvider router={router} />);
  await screen.findByText("Edit");
  await act(async () => screen.getByText("Edit").click());
  await act(async () => screen.getByText("Projects").click());
  await waitFor(() =>
    expect(screen.getByTestId("dialog").textContent).toBe("projects")
  );
  expect(history.location.href).toBe("/studio?view=3d&dialog=projects");
  await act(async () => screen.getByText("Export").click());
  await waitFor(() =>
    expect(screen.getByTestId("dialog").textContent).toBe("export")
  );
  await act(async () => history.back());
  await waitFor(() =>
    expect(screen.getByTestId("dialog").textContent).toBe("closed")
  );
  expect(history.location.href).toBe("/studio?view=3d");
  await act(async () => history.forward());
  await waitFor(() =>
    expect(screen.getByTestId("dialog").textContent).toBe("export")
  );
  expect(screen.getByTestId("edits").textContent).toBe("1");
});
