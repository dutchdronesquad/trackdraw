# Rotation ring in 2D and 3D

Screens for #1297 (3D) and #1303 (2D), exported from an interactive prototype. They show a quieter version of the ring that rotates a selected obstacle, with the same look, steps and keys in both views. These are proposals, not shipped UI.

The scene is drawn for the prototype and is not a capture of Studio. The "Now" panels redraw the current control from its measurements in the code. Every screen exists in `light` and `dark`.

## Screens

| Topic                                  | 3D                                 | 2D                                       |
| -------------------------------------- | ---------------------------------- | ---------------------------------------- |
| Current and proposed ring side by side | `desktop-now-and-new`              | `desktop-2d-now-and-new`                 |
| Selected                               | `desktop-selected`                 | `desktop-2d-selected`                    |
| Hover                                  | `desktop-hover`                    | `desktop-2d-hover`                       |
| Rotating in 15° steps                  | `desktop-rotating`                 | `desktop-2d-rotating`                    |
| Rotating in 1° steps with Shift        | `desktop-rotating-shift`           | `desktop-2d-rotating-shift`              |
| All states                             | `desktop-states`                   | `desktop-2d-states`                      |
| Phone                                  | `phone-selected`, `phone-rotating` | `phone-2d-selected`, `phone-2d-rotating` |

`desktop-split-rotating` shows both views turning together.

## Rules

- Selected shows a thin ring and one grip. Hover adds nearby ticks and the angle. Only rotating shows the full dial.
- The pointer on the grip shows the fly-through direction. There is no separate needle or knob.
- The change is an amber band along the ring, never a filled wedge, so the ground stays visible.
- The ring extends one metre beyond the item’s footprint and zooms with the track. The blue grip follows the arc and points outwards from the pivot. Its hit area stays the same size on screen.
- In 3D the grip shows through the obstacle when it is behind it.
- In 2D the 0°, 90°, 180° and 270° numbers sit outside the ring, and the pointer replaces the "Front" label.
- In 2D the value moves along the ring when there is no room beyond the pointer.
- On the phone the value sits in the bottom bar, clear of the finger.

Not in these screens: the ring next to the height and tilt handles of a dive gate, environments other than Grid, and a 2D field with a map reference.

Behaviour, implementation notes and acceptance criteria are in #1297 and #1303.

## Studio zoom comparison

The [2D canvas](zoom-2d.webp) and [3D preview](zoom-3d.webp) show the same three-metre gate at three zoom levels in Chrome. Each image shows the original screen-dependent ring above the item-relative ring. The 2D views use 50%, 150% and 350% zoom. The 3D views move the camera closer along the same line of sight.
