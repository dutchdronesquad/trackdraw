# Tiny Whoop indoor tracks

Research and GitHub issues, 15 November 2026.

## Proposed starting set

Make three open frames and one straight tunnel available in the existing placement catalog under **Tiny Whoop**. Use the **clear opening** as the editable size. A frame, fabric border, or mount can have a different outside size. Keep dimensions in metres in saved designs and use the editor's measurement units for display.

| Item                        | TrackDraw default                     | Measurement and rationale                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Square gate                 | 50 × 50 cm                            | Clear width × height. A rounded starting point close to the 48.26 × 48.26 cm square in the 2017 MultiGP Tiny Whoop time trial. Allow independent width and height edits for rectangular gates. [MultiGP UTT #7](https://www.multigp.com/wp-content/uploads/2017/12/MultiGP-universal-time-trial-7-tiny-whutt.pdf)                                                                                                                                                                                                                                                                                                                                               |
| Hoop                        | Ø 50 cm                               | Clear diameter. Rounded from the BETAFPV drawing's 48 cm inside diameter and 78 cm outside diameter. weBLEEDfpv lists a larger 28 in (71.12 cm) inside diameter, which an editable hoop can also represent. [BETAFPV specification drawing](https://cdn.shopifycdn.net/s/files/1/1778/6615/files/32a00f232cd5556089ed507cf8638241_600x600.jpg?v=1605867907), [weBLEEDfpv gate specifications](https://webleedfpv.com/products/webleedfpv-micro-drone-racing-gates-wbmdrg)                                                                                                                                                                                       |
| Hexagonal gate              | 60 cm between opposite flat sides     | Clear opening, regular hexagon with horizontal top and bottom flats. The inner tip-to-tip width is approximately 69.3 cm (`2 × 60 / √3`) in that orientation. The size is a TrackDraw choice. iFlight confirms the hexagonal shape exists in a modular kit, but its published dimensions are per part. weBLEEDfpv publishes two hexagon numbers without identifying the measurement axis. [iFlight modular gates](https://iflight-rc.eu/en/products/3d-printed-tiny-whoop-gates-with-optional-led-lighting), [weBLEEDfpv gate specifications](https://webleedfpv.com/products/webleedfpv-micro-drone-racing-gates-wbmdrg)                                       |
| Straight rectangular tunnel | 60 × 60 cm clear opening, 100 cm long | Width, height and travel length are independently editable. Kelajak Muhandislari specifies a straight rectangular tunnel without dimensions. For scale, the REC Foundation's small-drone contest uses a round tunnel of about 60 cm nominal diameter and 48 cm long. Sheen lists an 80 cm-long pop-up barrel. A one-metre rectangular tunnel is a TrackDraw proposal to check against a real setup. [Kelajak Muhandislari course](https://km.edu.uz/public/en/competitions/tinywhoop-racing), [REC Foundation manual, fig. 17](https://online.flippingbook.com/view/332926579/24/), [Sheen obstacle kit](https://www.sheen.bot/store/drone-obstacle-course-set) |

For the three frames, start with a simple high-contrast border. Expose frame thickness independently and measure the height from the floor to the bottom of the clear opening so a raised gate can be reproduced on site. Source the physical dimensions before adding named product presets. For example, Tiny Whoop's detachable fabric cube has openings stated as 24.5 in vertically and 28.5 in horizontally, so the name “cube” alone says little about the opening. [Tiny Whoop Cube Gate V2](https://www.tinywhoop.com/products/cube-gate-v2)

### Competition references

- **MultiGP** lists a 30 × 30 in (76.2 × 76.2 cm) Whoop opening in its current class specifications. Its 2017 UTT #7 is a historical layout with 19 × 19 in (48.26 × 48.26 cm) gates. An exact 76.2 cm square could be a named catalog option if event organizers need it. The v1 generic presets stay editable. [MultiGP class specifications](https://www.multigp.com/class-specifications/), [2017 UTT #7](https://www.multigp.com/wp-content/uploads/2017/12/MultiGP-universal-time-trial-7-tiny-whutt.pdf)
- **RaceGOW** already has its own adjustable PVC gate in TrackDraw. Its default and minimum are 24 in (60.96 cm) on the frame axes, matching the organiser's baseline. A 24 in clear opening would describe different geometry. Shared tubes, fittings and the modular course box are existing follow-up context in #845. Confirm track-specific rules before making event-specific claims. [TrackDraw catalog contract](../implemented/track-element-catalog.md#phase-2-official-element-entries), [#845](https://github.com/dutchdronesquad/trackdraw/issues/845), [RaceGOW Basic Concept](https://docs.google.com/document/d/1gVuj5Sy9m8SGn5isr9FQF6-FF4EzGyM9rJYqjwrTwJM/export?format=txt)

### Size validation before release

Measure one real example of each available shape. Record the free opening at its narrowest point, outside dimensions, mounts or feet, and floor-to-opening height. For the hexagon, record both flat-to-flat and point-to-point dimensions. For the tunnel, check both ends and the centre and measure travel length. Review a compact practice layout and a gym layout with a club builder and a pilot, including an actual passage through the proposed tunnel at the intended practice pace. Use their feedback to adjust the defaults and decide whether a second size or a round tunnel warrants another preset.

## Gym venue and equipment

Let the user enter the venue's measured length, width and clear height independently. Use the **22.3 × 15.4 × 5.5 m** room from KVLO's _De moderne gymzaal_ as an optional example. Support smaller and larger rooms with different proportions, without gym-specific size, floor-area or aspect-ratio limits. Draw the venue with simple walls, sport-floor markings and indoor lighting. Keep the roof and near walls from blocking the overhead editor view. The gym surrounds the field; movable equipment stays independently selectable and can also be used in other venues. [KVLO, De moderne gymzaal, article 2](https://www.kvlo.nl/Downloads/De%20moderne%20gymzaal%3B%20technische%20eisen%20%28artikelen%201-20%29.pdf)

| Placeable prop | Default (length × depth × height) | Reference                                                                                                                                                                                                               |
| -------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gym bench      | 300 × 26 × 32 cm                  | [Janssen-Fritsen 300 cm turnbank](https://www.janssen-fritsen.nl/turnbank-300-cm-met-7-cm-evenwichtslat)                                                                                                                |
| Vaulting box   | 147 × 74 × 110 cm                 | Interpret _kast_ as a movable springkast for the first set. [Janssen-Fritsen standard Multikast](https://www.janssen-fritsen.nl/springkast-multikast-standaard-uitvoering)                                              |
| Gym mat        | 150 × 100 × 6 cm                  | Optional third prop for the demo layout. [KVLO/Janssen-Fritsen equipment list](https://www.janssen-fritsen.nl/media/c2/75/cc/1653393998/handboek_huisvesting_speellokaal_basisinventarislijst_KVLO_Janssen-Fritsen.pdf) |

## TrackDraw feasibility

- [The typed placement catalog](../../../src/lib/track/elements/catalog.ts) and [track-item registry](../../../src/lib/track/items/registry.ts) already own placement, dimensions, numbering and route behavior. Reuse the placement and inspector flows. The current `GateShape` models opening width and height, while the PVC variant uses axis dimensions. Check whether shared frame geometry with an explicit profile and elevation fits the schema. A visual-only change would leave route geometry and exports working with the old opening assumptions. [Shape types](../../../src/lib/types.ts)
- The [gate inspector](../../../src/components/inspector/sections/GateDimensionFields.tsx) currently clamps ordinary openings at 0.50 m and thickness at 0.05 m. The [field inspector](../../../src/components/inspector/views/project-layout.tsx) clamps field sides at 5 m and grid spacing at 0.50 m. Check the shared validators and canvas snap behavior before changing input limits. Try a 0.10 m grid in a compact layout and verify that selection and snapping are usable with nearby items on mobile.
- One tunnel should appear once in equipment inventory. Its two ends define the route through it. Derive the two opening planes and a centreline from one physical object and coordinate entry/exit and sequence semantics with the existing passage issue. A bench, box or mat can appear in the setup list without creating a route passage. [Obstacle passages #1039](https://github.com/dutchdronesquad/trackdraw/issues/1039)
- TrackDraw consumes `@trackdraw/schema` and `@trackdraw/viewer`. Include their contracts in save/import and shared-view compatibility checks for new geometry. The current branch's [outdoor presentation work](../in-progress/outdoor-presentation.md) provides a reference for environment rendering and export checks. A saved gym venue needs project data for room dimensions across Studio, share and export.

## GitHub epic and issues

### Epic — [Design and share Tiny Whoop indoor tracks](https://github.com/dutchdronesquad/trackdraw/issues/1096)

**Outcome.** Build a measured indoor course on desktop or mobile with an editable square gate, hoop, hexagonal gate and tunnel. Share a readable 2D/3D layout with the intended route and physical setup dimensions. Add an optional gym venue with moveable equipment as a second slice.

**Acceptance.** A club layout with all four obstacles survives autosave, undo/redo, JSON reimport and read-only sharing. A Race Pack gives the builder the same opening and length measurements as the inspector. The demo gym can be resized to a measured space. Existing RaceGOW and outdoor layouts continue to render and retain their measurement conventions.

**Related work.** Link [#845](https://github.com/dutchdronesquad/trackdraw/issues/845) for RaceGOW and the original request for shareable layouts. Link [#1039](https://github.com/dutchdronesquad/trackdraw/issues/1039) for route passages. Simulator-specific export mappings and the RaceGOW lattice remain separate follow-up work.

### Studio sidebar and catalog flow ([#1103](https://github.com/dutchdronesquad/trackdraw/issues/1103))

#### Sidebar and catalog roles under review

The first sketch placed a Tiny Whoop and gym picker alongside the existing toolbar. Test the next design with all the current MultiGP entries as well. A catalog that can browse every physical object changes how many object buttons the sidebar needs.

- **Canvas actions** such as Select, Pan and Draw route stay directly accessible. Project actions and multi-item layout presets keep their own workflows.
- **Physical items** use one catalog across generic TrackDraw, MultiGP, Tiny Whoop and gym equipment. Type and collection provide two ways to browse the same entries. A MultiGP gate can appear under both Gates and MultiGP. RaceGOW uses the same catalog ID wherever it is listed.
- **Placement shortcuts** earn a permanent slot when they reduce steps in frequent tasks. Compare the current per-tool sidebar, Catalog with a small set of direct placement actions, and Catalog with last-used placement. Keep established keyboard shortcuts in the comparison. The picker and direct actions should update the same placement state.
- **Mobile** exposes the same catalog through Tools and a way to re-arm the last item. The venue does not determine catalog availability.

Walk through a standard outdoor layout with a generic gate, flag and route; a MultiGP layout with specific gates, ladders and a hurdle; and a mixed indoor layout with a hoop, tunnel and bench. Count steps to find and repeat items and check what becomes harder to discover on the expanded and collapsed desktop sidebar and narrow mobile. Use the current MultiGP catalog as test data. Expanding MultiGP coverage is a separate scope decision.

- **Project (#1100)** owns venue and measured length, width and clear height. Switching venue preserves items and the current measured floor size. Entering example dimensions is an explicit choice.
- **Layout and inventory (#1098, #1101)** list the physical tunnel once and show gym props as equipment without a route number. Passage order is coordinated with #1039.
- **Selection (#1097, #1098, #1101)** displays the selected item's measurement convention and edits its dimensions. A placed item's edits are independent of the placement preset.

### 1. Add adjustable Tiny Whoop frame gates to the catalog ([#1097](https://github.com/dutchdronesquad/trackdraw/issues/1097))

Place square, hoop and regular hexagon from the existing catalog. Use the proposed defaults above and editable opening, frame thickness, elevation and orientation. At acceptance, a resized hoop stays circular, a hexagon retains six regular sides, and the inspector and setup export name the hexagon's flat-to-flat dimension. Test 2D selection and footprint, 3D opening and route target, save/reopen, read-only viewer and existing gate regressions.

### 2. Add a straight Tiny Whoop tunnel with two openings ([#1098](https://github.com/dutchdronesquad/trackdraw/issues/1098))

Place one 60 × 60 × 100 cm tunnel and allow the builder to change clear width, height and travel length. At acceptance, rotation moves both ends together, planning outputs show the footprint and both openings, and routing through it enters one end and leaves the other. Verify the reversed direction and that the tunnel counts as one inventory item. Coordinate the route contract with #1039.

### 3. Validate a compact Tiny Whoop layout and handoff ([#1099](https://github.com/dutchdronesquad/trackdraw/issues/1099))

Build one example using the three frames and tunnel. Test physical measurements with a builder and a pilot, check sub-metre editing, and fix any scale blockers in field settings, snapping, touch selection or camera framing. At acceptance, a mobile user can select and move closely spaced items, the shared layout plays back the intended passage, and the Race Pack retains the measured dimensions. Publish the example as a starter layout if the physical review supports the chosen sizes. Depends on issues 1 and 2.

### 4. Add editable gym equipment ([#1101](https://github.com/dutchdronesquad/trackdraw/issues/1101))

Place a gym bench and vaulting box with the sourced defaults. Include a mat if needed for the gym example. At acceptance, each prop has independent length, depth, height and rotation, renders with its actual footprint in 2D and a recognisable form in 3D, and appears in the setup list without adding a gate number or route passage. Can ship independently of the gym scene.

### 5. Add an optional gymnasium scene and starter layout ([#1100](https://github.com/dutchdronesquad/trackdraw/issues/1100))

Add a room with independently editable length, width and clear height, plus sport-floor lines, walls and indoor lighting. Offer the KVLO dimensions as one example and verify both smaller and larger rooms with different proportions. At acceptance, the room fits the configured field and clear height, gate positions stay in metres when room dimensions change, overhead framing keeps the track visible, and Studio, read-only viewer and scene-capable exports render the same room. Reuse the equipment from issue 4 and the validated obstacles from issues 1–3 in the optional example layout.
