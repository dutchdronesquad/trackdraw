# Generated Flightpath Assistance Research

## Route refinement evaluation (#1063)

Studio now uses the linked waypoint sequence when a line has passages. Each visit has an independent direction, opening and review status. Unlinked guides stay in the line. Without linked passages, review the item order, suggested flag sides and approach directions before accepting. A proposal remains local until **Use route**. A conflicting opening, overlapping points or exhausted budget leaves the design untouched.

### Frozen comparisons

The fixtures in `tests/lib/track/route-refinement.test.ts` use the three shipped starter layouts in their original item order. The repeated ladder, overpass, return gate, direction and dive cases use fixed geometry in the same test. The original generator takes item order and facing only. It cannot represent repeated visits or explicit levels, so the linked lap was compared against the authored curve using the same linked inputs separately.

![Original and refined plan views with height profiles](assets/route-refinement.png)

The top row shows the original generator and the bottom row shows the refined suggestions. Black bars mark gates, green bars ladders and orange dots flags. The small plot below each route shows height by sample index. Each column uses the same scale before and after.

| Layout                             | Passages to review before → after | 3D metres     | Peak turn between samples | Peak change in slope angle |
| ---------------------------------- | --------------------------------- | ------------- | ------------------------- | -------------------------- |
| Compact race start                 | 3 → 1                             | 52.7 → 54.2   | 170° → 19°                | 0° → 0.3°                  |
| Technical ladder                   | 2 → 1                             | 41.1 → 46.1   | 80° → 23°                 | 31° → 4°                   |
| Open practice                      | 1 → 0                             | 28.8 → 32.7   | 19° → 15°                 | 0° → 0.6°                  |
| Local closed lap, 15 linked visits | 0 → 0                             | 219.0 → 219.1 | 28.6° → 24.2°             | 28.6° → 19.2°              |

For reproduction, compare `generateRaceLineDraft` and `refineGeneratedRoute` on each starter with `reviewCurve`, using the same visit order and sampled XYZ segments. Counts represent distinct visits flagged for inspection against the proposed directions. Angle changes are sampling-dependent continuity indicators. Length is measured along the 3D curve. Studio's plan view reports horizontal distance.

Visual review showed a wider return around the compact layout's last flags and a steadier height through the ladder. Both still have a potential extra frame crossing to inspect. On the local lap two guides shape the dive while preserving both ladder levels. A pilot still needs to judge the flow. The private lap is excluded from the repository.

### Cost and limits

Warm Chrome development measurements include generation and deriving the 2D preview, excluding UI painting. Median and p95 use 20 runs after four warmups. The 390 px run used 4× CPU throttling in desktop Chrome. Physical phone performance remains unverified.

| Input     | Previous median, desktop / throttled | Refined median, desktop / throttled | Refined p95, desktop / throttled |
| --------- | ------------------------------------ | ----------------------------------- | -------------------------------- |
| Local lap | 0.2 / 0.5 ms                         | 2.3 / 9.7 ms                        | 3.5 / 10.8 ms                    |
| 80 gates  | 0.5 / 2.2 ms                         | 6.1 / 24.5 ms                       | 6.5 / 26.2 ms                    |
| 150 gates | 1.0 / 4.0 ms                         | 5.9 / 22.1 ms                       | 6.3 / 23.5 ms                    |

The 150-gate case took 45.1 ms median under throttling with four candidate profiles. Above 96 visits the search compares two profiles, bringing that median down to 22.1 ms. The gate benchmark spaces gates 6 m apart along X with Y varying by 4 m times the sine of the index. Generation only runs on request, flip or drop. The search caps fresh proposals at 160 visits, total waypoints at 192 and input shapes at 1,024. Cooperative time checks reserve part of a 100 ms budget for final validation.

Final checks use centreline samples and segment intersections against nominal opening planes. The review margin is 10 cm around frames and ground and 45 cm outside a flag's footprint. Unsupported shapes, exact mesh clearance and drone dimensions need separate review (#1185). Portable Viewer snapshots carry sampled XYZ coordinates because their schema omits passage and flow controls. Studio, JSON and native sharing keep the editable points.

## Original research

Generated flightpath should create an editable first-pass Race Line from the user's intended obstacle order. It should not try to infer the perfect racing line, simulate a drone, or replace manual route authoring.

Recommended first slice:

1. Make obstacle order easy to edit with drag-to-reorder in the track items list.
2. Add explicit generated-route metadata to the track item registry.
3. Generate a normal polyline draft from ordered pass-through obstacles.
4. Show a preview with warnings, then let the user accept or cancel.
5. Validate on real layouts before adding curvature optimization or simulation-heavy behavior.

## Context

TrackDraw already has manual Race Line authoring, elevation-aware 3D preview, obstacle numbering, route overlay preparation, flythrough/export consumers, and Catmull-Rom smoothing. Generated flightpath should build on that foundation by creating a suggested route that becomes a normal editable polyline.

The core product question is:

> Given my intended obstacle order, can TrackDraw create a reasonable editable first-pass Race Line?

Out of scope for the first version:

- fastest possible racing line
- automatic sequence inference from arbitrary geometry
- drone physics or turn-radius simulation
- replacing explicit Race Line editing

## Existing Foundation

Useful existing pieces:

- `TrackDesign.shapeOrder` stores the current item order.
- `useEditor.reorderShapes(fromId, beforeId)` already exists and is tested.
- `useEditor.addShape` / `updateShape` are the right commit paths for accepted generated routes.
- `obstacleNumbering.ts` can validate whether obstacles sit on a route.
- `polyline-derived.ts` and `geometry.ts` already provide the Catmull-Rom smoothing used by normal routes.

Important technical note: route projection math is currently duplicated in `obstacleNumbering.ts` and `overlay-prep.ts`. Before adding a third caller, extract shared projection helpers into something like `src/lib/track/route-projection.ts`.

## First Algorithm

Use obstacle order first, geometry second.

Input:

- ordered pass-through obstacles from `shapeOrder`
- optional start/finish or timing markers later
- optional existing route when regenerating

Output:

- a draft `PolylineShape`
- warnings/confidence report

Basic pipeline:

1. Collect supported route obstacles in `shapeOrder`.
2. Resolve each obstacle's anchor, heading, traversal type, and approach distance from registry metadata.
3. Add approach, center/pass-through, and exit waypoints for gate-like obstacles.
4. Create a normal open Race Line polyline with smoothing enabled.
5. Run obstacle numbering against the generated draft and show warnings.

This intentionally avoids nearest-neighbor, TSP-style ordering, Dubins paths, or simulation. The user already owns the sequence through item order.

## Registry Metadata Needed

Do not overload existing fields like `numberedObstacle` or raw `rotation`. They are related, but not specific enough for generation.

Add explicit route-generation capability metadata to `trackItemAdapters`:

- `routeAnchor(shape)`: defaults to `{ x: shape.x, y: shape.y }`
- `routeHeading(shape)`: pass-through direction for gate-like shapes
- `routeApproachDistance(shape)`: distance before/after an obstacle
- `routeTraversal`: `through`, `around`, `marker`, or `none`
- `supportsGeneratedRoute`: true for shapes the generator can use

Start with obstacles where traversal is clear: gates, ladders, towers, dive gates, and launch gates. Keep cones, barriers, labels, map references, and decorative items out of phase 1.

## UI Shape

Prerequisite:

- Drag-to-reorder in the track items list should ship first or alongside generation.

Suggested flow:

- Add `Generate Race Line` in the project layout / route-numbering inspector area.
- Show a preview route before committing.
- Actions: `Accept`, `Replace existing Race Line`, `Create as new Race Line`, `Cancel`.
- Keep warnings short and actionable:
  - "3 obstacles are not supported for route generation."
  - "2 gates are very close together; review the generated turn."
  - "No start/finish found; route starts at the first ordered obstacle."

Mobile should use the same inspector action and a compact accept/cancel sheet. It should not introduce a new canvas mode.

## Implementation Shape

Add a pure module first:

- `src/lib/track/generated-route.ts`

Suggested API:

```ts
generateRaceLineDraft(design, options): {
  draft: ShapeDraft<PolylineShape> | null;
  report: GeneratedRouteReport;
}
```

Keep generation logic out of React and out of the Zustand store. The store should only commit an accepted draft through existing shape mutation paths.

Tests to add:

- generated waypoint order and warnings
- no supported obstacles
- one/two obstacle edge cases
- overlapping obstacles and degenerate segments
- generated route maps source obstacles without off-route issues
- accepted route is undoable and behaves like a normal polyline
- replacing an existing route requires explicit user intent

## Why Not Dubins Or Simulation First

Dubins paths are useful for shortest bounded-curvature paths with known headings. That may become relevant later, but it is too heavy for the first product slice.

TrackDraw's first version should stay explainable: ordered obstacles produce editable waypoints, and existing Catmull-Rom smoothing makes the route look natural enough for review and manual adjustment.

## Recommendation

Do the practical version first:

1. Drag-to-reorder obstacles.
2. Registry metadata for route generation.
3. Pure obstacle-order generator.
4. Preview/accept UI.
5. Real-layout validation.

Only after that should TrackDraw consider ambiguity detection, curvature constraints, or simulation-style route optimization.

## References

- `docs/research/planned/path-curve-ux.md`
- `docs/research/planned/maneuver-curve-optimization.md`
- Centripetal Catmull-Rom splines: `https://en.wikipedia.org/wiki/Centripetal_Catmull%E2%80%93Rom_spline`
- Dubins paths: `https://en.wikipedia.org/wiki/Dubins_path`
- Ayala, Kirszenblat, Rubinstein, "A geometric approach to shortest bounded curvature paths": `https://arxiv.org/abs/1403.4899`
