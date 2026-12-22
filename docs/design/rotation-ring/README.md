# Rotation ring in 3D

Screens for #1297, exported from an interactive prototype. They show a quieter version of the ring that rotates a selected obstacle in 3D (#1239, #1281). These are proposals, not shipped UI.

The scene is drawn for the prototype and is not a capture of Studio. The "Now" panels redraw the current control from its measurements in the code. Every screen exists in `light` and `dark`.

## Screens

| Topic                                                  | Screens                                      |
| ------------------------------------------------------ | -------------------------------------------- |
| Current and proposed ring side by side                 | `desktop-now-and-new`                        |
| Selected and hover                                     | `desktop-selected`, `desktop-hover`          |
| Rotating in 15° steps, and in 1° steps with Shift      | `desktop-rotating`, `desktop-rotating-shift` |
| All states, including behind, far away, close up, flag | `desktop-states`                             |
| Phone                                                  | `phone-selected`, `phone-rotating`           |

## Rules

- Selected shows a thin ring and one grip. Hover adds nearby ticks and the angle. Only rotating shows the full dial.
- The pointer on the grip shows the fly-through direction. There is no separate needle or knob.
- The change is an amber band along the ring, never a filled wedge, so the ground stays visible.
- The ring has a minimum and maximum size on screen. The grip has a fixed screen size.
- The grip shows through the obstacle when it is behind it.
- On the phone the value sits in the bottom bar, clear of the finger.

Not in these screens: the ring next to the height and tilt handles of a dive gate, and environments other than Grid.

Behaviour, implementation notes and acceptance criteria are in #1297.
