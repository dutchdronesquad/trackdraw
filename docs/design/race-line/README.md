# Race Line design reference

Screens from the Race Line design round, exported from the design canvas so issues and agents can see them. Files named `current` show how TrackDraw behaves today; the others are proposals.

The 3D proposals are drawn on top of real captures of the app, so proportions are close but not exact. Dimensions in example values (heights, radii, lengths) are illustrative.

| Topic                        | Issue | Screens                                                                                                                                        |
| ---------------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Epic                         | #1241 | `desktop-hall-3d-light`, `desktop-hall-turns-light`                                                                                            |
| Height colours and elevation | #1226 | `desktop-race-line-edit2d-light`, `desktop-race-line-edit3d-light`                                                                             |
| Route inspector              | #1227 | `desktop-race-line-edit2d-dark`, `desktop-race-line-current-waypoints`                                                                         |
| Point menu and height rail   | #1228 | `desktop-race-line-edit3d-dark`, `phone-race-line-edit-light`                                                                                  |
| Drawing feedback             | #1229 | `desktop-race-line-draw-light`, `phone-race-line-draw-light`, `phone-race-line-current-draw`                                                   |
| Turns with a radius          | #1230 | `desktop-hall-turns-light`, `phone-hall-turns-dark`                                                                                            |
| Start lead-in                | #1231 | `desktop-hall-turns-dark`                                                                                                                      |
| Passages and Detach          | #1232 | `desktop-hall-2d-light`, `desktop-hall-3d-light`, `phone-hall-light`                                                                           |
| In front, behind, through    | #1233 | `desktop-hall-3d-dark`, `desktop-race-line-maneuver2d-light`, `desktop-race-line-maneuver-current2d`                                           |
| Figure 8 and power loop      | #1234 | `desktop-race-line-pattern-light`, `desktop-race-line-maneuver3d-light`, `desktop-race-line-maneuver2d-dark`, `phone-race-line-maneuver-light` |
| Route suggestion             | #1235 | `desktop-race-line-suggest-light`, `phone-race-line-suggest-light`, `desktop-race-line-current-generated`                                      |
| Seamless video loop          | #1236 | `desktop-export-loop-light`, `phone-export-loop-dark`                                                                                          |
| Indoor ceiling               | #1238 | `desktop-hall-3d-light`                                                                                                                        |
| 3D handle values             | #1239 | `desktop-3d-handles-current`, `desktop-3d-handles-light`, `desktop-3d-rotate-light`, `desktop-3d-rotate-dark`                                  |
| Side by side on phones       | #1240 | `phone-split-stacked-light`, `phone-split-stacked-dark`, `foldable-split-dark`                                                                 |

## v3: 2D drawing and editing (#1251)

Screens from the v3 round, based on the interactive prototype in `prototype-v3/`. Where v3 and the screens above disagree about 2D editing, v3 wins.

- A waypoint without a radius is **Auto**: the line flows through it. A radius makes it a true arc. There is no sharp corner and no Make turn or Make point.
- The radius grip starts at the radius the Auto curve already has, so the first drag does not jump. Below 0.5 m it snaps back to Auto.
- One fixed bar holds Radius and Height. Type a value or drag the label sideways. Radius stays visible but disabled where a point cannot turn.
- On touch, tap the line to show the plus, then tap the plus. One finger on the line pans; long press is not used.

| Topic                          | Issue | Screens                                                                          |
| ------------------------------ | ----- | -------------------------------------------------------------------------------- |
| Radius grip and Auto waypoints | #1252 | `v3-desktop-hall-turns-*`, `v3-states-edit-*`, `v3-phone-hall-turns-*`           |
| Fixed point bar                | #1253 | `v3-desktop-edit-auto-plus-*`, `v3-states-edit-*`                                |
| Drawing with drag-to-round     | #1254 | `v3-desktop-draw-*`, `v3-phone-draw-*`, `v3-states-draw-*`                       |
| Insert plus                    | #1250 | `v3-desktop-edit-auto-plus-*`, `v3-phone-edit-tap-plus-*`, `v3-states-touch-*`   |
| Touch editing on phones        | #1255 | `v3-states-touch-*`, `v3-phone-*`                                                |
