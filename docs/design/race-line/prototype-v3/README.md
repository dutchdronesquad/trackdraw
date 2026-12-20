# TrackDraw — Race Line v3 | Design brief for Claude

Update the **TrackDraw — Race Line** design artifacts. Add a v3 proposal alongside the existing boards and preserve the original “current” screens. Open [index.html](index.html) locally to try the interactions. It is a standalone 2D experiment. Reloading resets it.

## The central decision

A waypoint can have a radius. Remove the Make turn / Make point switch from the proposed UI, including the point menu. Angle alone never changes a waypoint into a turn. A radius of zero uses the ordinary waypoint behaviour. A positive radius makes a turn. Preserve position, elevation and selection across this transition.

Try **Training · Hal 01**. Point 2 starts at 1.3 m height with a radius of 0 m. Drag the hollow purple handle away from the waypoint, then back to zero. Undo the whole drag once. Try entering zero and dragging the Radius label horizontally too. Keep the bottom controls in place throughout.

| View | Interaction to illustrate | Background |
| --- | --- | --- |
| [Point](v3-point.jpg) → [turn](v3-turn.jpg) → point | The blue circle moves the waypoint. The hollow purple handle rounds it. Once rounded, the diamond moves the vertex and the filled round handle changes the radius. Show the circle, centre and tangent markers. Keep a direct numeric input in 0.1 m steps. | #1228, #1230, PR #1249 |
| [Draw](02-draw.jpg) | Choose Leeg veld. Click or tap to place a point. Press and drag from the second point onwards to set a radius. Preview the outgoing leg with distance and elevation before placement. Show temporary alignment guides to neighbouring points. Alt bypasses alignment. | #1229 |
| [Close loop](03-close.jpg) | Show a preview when the pointer reaches Start with at least three points. Distinguish finishing an open route from closing a lap. Include explicit touch actions. | #1229 |
| [Insert](06-insert.jpg) | One blue plus follows the nearest location on the visible segment. Clicking inserts and selects a point with interpolated height. Pulling the segment sideways creates a bend in this experiment. Existing points and handles have priority. | #1250 |
| [Mobile](v3-mobile.jpg) | Keep the bottom bar above Studio navigation. Tapping the number allows exact input. Horizontal label drags adjust height or radius. Keep Delete separate. | #1228 |
| [Tight bends](v3-limit.jpg) | Keep the requested 6 m while showing the fitting 2 m and why. Give the point more space to restore the requested radius. | #1230 |
| [Hairpin](v3-u.jpg) | A single point at the apex of a semicircle. Keep gates, radius handle and label distinguishable at low zoom. | #1230 |

The drawing, closing and insertion images come from v2 and document gestures carried into v3. Use the v3 screenshots for all point controls.

## Fit this into Studio

- Use the existing Studio shell, tokens, English product copy, measurement settings, toolbar and inspector. Leave out the demo scenario picker, prototype badge, numbered test list and reset controls.
- Preserve height colouring throughout (#1226). Keep the selected waypoint, draggable height chart and inspector in sync (#1227). Retain the real route passages and obstacle rows. Use the keyboard arrows for 0.1 m nudges, Shift for 1 m and one undo per drag.
- Update Studio-Hall-Turns and Mobile-Studio-Hall-Turns, plus the 2D drawing and editing boards. Deliver desktop and 390 px phone variants in both themes. The supplied screenshots illustrate light mode. Include resting, hover, selected, dragging, limited and zero-radius states.
- Show a proposed touch interaction for the blue plus without hover. Compare against the existing long press. Show how to avoid accidental insertion while panning and how to keep targets clear of the keyboard.
- A straight or coincident pair of legs has no unique rounding direction. In the demo, move the point off the line first. Open endpoints lack a second leg. Show the feedback when finishing on a pending turn. Review the compact radius handle at low zoom around gates.
- Provide the updated boards and a short decision list for review. The experiment covers 2D editing only. Preserve the existing viewer, 3D and export designs. The broader epic is #1241.
