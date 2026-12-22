# Environment picker on the canvas bar

Screens for #1289, exported from an interactive prototype. The picker replaces the View menu and builds on the location model from #1287. These are proposals, not shipped UI.

The 3D and 2D backgrounds are captures of the #1287 preview with a sample track. Sportpaleis Alkmaar is the only real location; the other names in the long list are invented to test search. Every screen exists in `light` and `dark`.

## Screens

| Topic                                 | Screens                                                                     |
| ------------------------------------- | --------------------------------------------------------------------------- |
| Canvas bar in 2D, 3D and Split        | `desktop-2d`, `desktop-location-2d`, `desktop-location-3d`, `desktop-split` |
| Picker and search                     | `desktop-picker`, `desktop-search`                                          |
| Location changes the field, with Undo | `desktop-location-set`, `desktop-back-to-scene`                             |
| Safety nets                           | `desktop-nets-outline`, `desktop-fly-through`                               |
| Location in Project                   | `desktop-project-panel`                                                     |
| Tablet and foldable                   | `tablet-picker`, `foldable-location`                                        |
| Phone                                 | `phone-3d`, `phone-picker`, `phone-overlays`, `phone-split`                 |
| Shared link                           | `shared-location`                                                           |

## Rules

- The bar answers three questions in order: how do I look (2D, 3D, Split), where do I fly (environment), what is drawn on top (overlay toggles).
- Scenes are personal, labelled "Only for you". Locations belong to the project, labelled "Saved in project".
- In 2D without a location the button reads "Location", because scenes do nothing there.
- Only toggles that do something in the current view and environment are shown.
- Turning on safety nets in the 3D overview shows their outline for about two seconds. The nets themselves are only visible in fly-through.
- Viewers of a shared link see the location and its size, but cannot change it.

Behaviour, implementation notes and acceptance criteria are in #1289.
