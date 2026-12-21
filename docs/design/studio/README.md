# Studio top bar, Inspector and Track Check

Screens for #1272, exported from the design canvas. The baseline is the contextual Inspector from #1271. Two directions were explored; this folder holds the chosen one: a rail on the right for the Inspector and one Track Check for all warnings.

The screens use a sample 50 × 30 m track with gates, flags, a ladder, a dive gate and a Race Line with height. Measurements are illustrative. Every screen exists in `light` and `dark`.

## Screens

| Topic                  | Screens                                                                                |
| ---------------------- | -------------------------------------------------------------------------------------- |
| Inspector destinations | `desktop-inspector-project`, `desktop-inspector-layout`, `desktop-inspector-race-line` |
| Selection and back     | `desktop-inspector-object`, `desktop-inspector-waypoint`                               |
| Collapsed Inspector    | `desktop-inspector-collapsed`                                                          |
| Top bar and Settings   | `desktop-topbar-settings`                                                              |
| Track Check states     | `desktop-check-empty`, `desktop-check-clear`, `desktop-check-issues`                   |
| Find, fix, return      | `desktop-check-locate`, `desktop-check-correct`, `desktop-check-return`                |
| Intentional exception  | `desktop-check-exception`                                                              |
| Feedback while drawing | `desktop-check-drawing`                                                                |
| 3D and Split           | `desktop-view-3d`, `desktop-view-split`                                                |
| 1024 px                | `desktop-1024-de-light` (German labels, keyboard focus), `desktop-1024-waypoint-dark`  |
| Interaction states     | `desktop-states`                                                                       |
| Phone                  | `phone-normal`, `phone-check`, `phone-locate`, `phone-correct`                         |

## Top bar

- Left: sidebar toggle, project name with its menu, save status, Undo, Redo.
- The save status replaces the separate save button: Saved, Saving…, On this device, Not saved with Retry. Clicking it saves now.
- Right: Export, Share, Settings. The centre stays empty, so the bar reads as document actions only.
- Settings holds app preferences only: Theme (Light, Dark, System as preview tiles), Language, Units (Metric, Imperial) and Keyboard shortcuts.

## Canvas view control

- 2D, 3D and Split move from the top bar to the top left of the canvas, next to a View menu. What you see belongs to the canvas, not to the document. The 2D size chip goes; the status bar already shows the field size and grid.
- The View menu holds what the canvas shows: Obstacle numbers for both views, and for 3D the Environment (Grid, Daylight), Ground markers and Planning grid. It replaces the separate View button in the 3D preview.
- Obstacle numbers leave the Layout panel; the list keeps showing the numbers.
- At 1024 px the inactive modes show only their icon.
- On the phone the 2D and 3D switch stays in the header and the View options stay under View in the dock.
- Below 1200 px the name truncates, the status keeps only its icon and Export becomes an icon button.

## Inspector

- A 48 px rail on the right with Project, Layout, Race Line and Track Check. The active item gets a neutral fill and a 3 px marker, not blue.
- Clicking the active item, or pressing `]`, collapses the panel. The rail stays; any item reopens it.
- Selecting an object shows it in the panel with a back link to where you came from. Back restores the destination, filter, scroll position and open sections. Esc does the same.
- Waypoint values (radius, height) live only in the canvas toolbar. The panel shows context: the profile, what the point passes and grade warnings.
- Panel actions use one secondary style, the Lock and Duplicate buttons. Hover is a muted fill. Blue is kept for keyboard focus, the selection and the Race Line.

## Track Check

- One list replaces the preflight card in Layout and the passage warnings on the canvas. Categories: Race Line, Layout, Timing, Inventory.
- One item per object and rule (`objectId + rule`), so nothing is counted twice.
- Three kinds:
  - **Issue**: counts in the rail badge.
  - **To confirm**: for example a flag away from the numbered route. Not counted.
  - **Not on route**: a stored exception on the obstacle, saved with the file, with Restore. The flag is drawn slightly dimmed.
- Opening an item selects the object, fits it in view and shows a strip above its fields: title, measured value, 1 of N, a quick fix where the result is predictable (Give room, Set role, Update stock), and All checks.
- When the item clears, the strip turns green with Undo and Next. All checks returns to the list at the same filter and scroll.
- While dragging or drawing, only the moving segment is measured, as one label near the pointer. The list and badge update after the edit is committed.

## Phone

- Inspect in the dock carries the issue count. Track Check is the fourth tab, Check, in the Inspect sheet, with the same list.
- Opening an item lowers the sheet to a strip above the dock with the same 1 of N, quick fix and Next. The sheet has no close button; swipe down or tap outside.

## Performance

- Pan, zoom and selection changes never run checks.
- A full check runs after a committed edit, debounced about 150 ms, off the pointer path (idle callback or worker). Results are cached per object.
- Only the visible destination is mounted. A collapsed panel is unmounted.
- Issue rings render in one canvas layer without animation. The list virtualises past about 50 items.

## Keyboard and accessibility

- The rail is a toolbar: arrow keys move, Enter opens, `aria-pressed` on the active item. Tooltips appear after 400 ms, also when collapsed.
- The Track Check label includes the count, for example "Track Check, 5 to review".
- Items are buttons with a visible 2 px focus ring. Enter opens an item, Esc goes back to the list. Resolved items are announced politely.
- Long translations: rail labels are tooltips, filter chips wrap, titles truncate with the full text in a tooltip.
