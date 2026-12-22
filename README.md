<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/dutchdronesquad/trackdraw/main/public/assets/brand/trackdraw-logo-color-darkbg.svg">
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/dutchdronesquad/trackdraw/main/public/assets/brand/trackdraw-logo-color-lightbg.svg">
    <img alt="TrackDraw" src="https://raw.githubusercontent.com/dutchdronesquad/trackdraw/main/public/assets/brand/trackdraw-logo-color-lightbg.svg" width="320">
  </picture>
</p>

<p align="center">
  <strong>Design FPV race layouts to scale, review them in 3D, and hand off a race-day plan.</strong>
</p>

<p align="center">
  <a href="https://github.com/dutchdronesquad/trackdraw/actions/workflows/linting.yaml"><img
    src="https://github.com/dutchdronesquad/trackdraw/actions/workflows/linting.yaml/badge.svg"
    alt="Linting"
  /></a>
  <a href="https://github.com/dutchdronesquad/trackdraw/actions/workflows/deploy-prod.yaml"><img
    src="https://github.com/dutchdronesquad/trackdraw/actions/workflows/deploy-prod.yaml/badge.svg"
    alt="Deployment"
  /></a>
  <a href="LICENSE"><img
    src="https://img.shields.io/badge/license-AGPL--3.0--only-blue"
    alt="License"
  /></a>
</p>

<p align="center">
  <a href="https://trackdraw.app/"><strong>Home</strong></a>
  &middot;
  <a href="https://trackdraw.app/studio"><strong>Open Studio</strong></a>
  &middot;
  <a href="https://trackdraw.app/contact"><strong>Contact</strong></a>
  &middot;
  <a href="https://github.com/dutchdronesquad/trackdraw/discussions/106"><strong>Roadmap</strong></a>
</p>

<p align="center">
  TrackDraw is a browser-based track designer for FPV race directors.
  Build layouts on a real-scale canvas, review route flow in 3D, and turn the result into a shareable race-day handoff.
</p>

<p align="center">
  <img alt="TrackDraw Studio showing the DDS track in 3D with MultiGP gates, a blue race line and the project inventory" src="docs/assets/studio-dds-track.png" width="800">
</p>

## Plan, validate, and hand off

TrackDraw keeps the full race-planning workflow in one design:

- **Design on the real venue.** Work at real-world scale in Metric or Imperial units, place MultiGP-style or custom obstacles, and align the layout with a satellite map when needed.
- **Rotate obstacles in 2D and 3D.** Drag the blue grip or ring in 15° steps, or hold Shift for 1° steps. Alt also works in 2D. The ring follows the selection as you zoom. It stays large enough for fine adjustments at overview scale and stops growing when it reaches the limits of the pane. Press Escape to cancel. In 3D, use the purple height control and orange tilt arc where available. On phones, the bottom bar shows the value while you drag.
- **Edit and preview side by side.** On phones, tap the middle button at the top left of the canvas to stack 2D above 3D. Drag the divider to adjust the heights or expand either view and tap again to return. Wide mobile screens and foldables place the views side by side. Rotations appear in both views during the drag, and the 3D view follows track items as you move them in 2D. On desktop, drag the divider or choose a preset from the layout menu. Double-click the divider to center it.
- **Frame the course in 3D.** Studio and shared previews open on the course. Use **Fit course** to return to the overview, or select an item and use **Focus item** for a closer look.
- **Choose a 3D environment.** Use the thumbnail at the top left of Studio or a shared preview to choose **Grid**, **Daylight** or **Sports hall**. Your browser remembers the choice for previews, fly-throughs and opaque 3D images. Grid has scale marks along the field edge. Toggle **Planning grid** separately for Daylight and Sports hall. In the hall, the grid replaces the court markings until you switch it off. All three environments use the same field dimensions. In Sports hall, the court matches the field exactly. The surrounding walkway and bleachers sit outside it. Without a ceiling height, the hall roof is illustrative.
- **Desktop controls.** Click the save status beside the project name to save a snapshot. Open Settings for theme, language, units and shortcuts. Switch between 2D, 3D and side by side at the top left of the canvas. Press **1**, **2** or **3** to switch views. Toggle numbers, the planning grid and ground markers beside the environment thumbnail. On phones, find overlays in **View** in the dock. Use the right rail to switch inspector panels. Click the active panel or the bottom toggle to collapse it.
- **Navigate the inspector.** Use **Project** for the field, map reference and inventory, **Layout** for track items and numbering, and **Race Line** for drawing, generation and editing. Selecting an obstacle opens its properties. Use **Back** to return to the previous tab or choose a linked waypoint to edit that pass.
- **Draw a Race Line.** Click or tap for automatic bends. From the second point, press and drag to set a radius before placing the next point. The preview shows the next leg’s length and inherited height. Hold Alt to place freely. Choose **Finish**, press Enter or Escape, or select the last point again for an open route. Choose **Close loop** or select the first point to complete a lap. Undo removes the finished line in one step.
- **Suggest a new route.** Choose **Suggest a new route** in Race Line or, before drawing a line, in Layout. An existing linked line keeps its passage order, repeated visits, ladder levels and dive directions. Otherwise the proposal starts in item order. Check amber passage numbers before accepting. Drag the handles to change the order or use their arrow keys. Flip a passage to approach from the other side. On a phone, tap the preview title to review the order. **Discard** leaves the design untouched. **Use route** creates a line or replaces the selected one in one undo step.
- **Start from the pads.** Start pads connect automatically to the start/finish gate on a closed Race Line. If you have not marked a gate yet, select the suggested gate and choose **Set as start/finish**. For older laps through the pads, this action separates the start from the lap. Drag the dotted line’s handles to adjust the approach. Select the dotted line and use the trash icon beside its distance to remove just the approach. **Restore dotted start line** reconnects it. The fly-through lifts off from the pads and ends at the gate after one lap. Only the lap counts towards lap distance.
- **Fly through obstacles.** With Snap on, draw before and after a gate. TrackDraw adds editable waypoints at crossings and gives nearby flags room. Repeated ladder passes start high and step down, aiming 30 cm above each sill. The approach and exit heights determine whether you dive or climb through a dive gate. A flat sketch starts with a dive and alternates direction on return visits. Split view previews the new line in 3D. Moving an obstacle carries its passages along. Moving a waypoint or changing its height makes that point independent. Hold Alt for free placement. Existing lines stay unchanged.
- **Edit a Race Line.** Select the line and drag a point in the elevation profile to adjust its height. Select an obstacle in **On this route** to inspect it. Each pass shows its own height. Select a waypoint in 3D and use the bottom toolbar to adjust its height. Open **Layout → Elevation details** for the full profile and route warnings.
- **Edit points on the canvas.** Select a point to change its height by 0.1 m or hold Shift for 0.5 m steps. Click the blue plus to insert a point. On touch, tap the line to show the plus, then tap it to insert or drag it to bend the line. On a phone, drag the line itself to pan or use two fingers to pan and zoom, even while drawing. Drag a waypoint or grip to see its value above your finger. Tap a value in the bottom bar to enter it precisely. In 3D, drag the grip vertically to snap to a nearby opening.
- **Round a waypoint.** New lines are smoothed automatically. Older lines adopt the same smoothing on the first shape edit, keeping existing curve adjustments and fixed radii. Drag the line to reshape nearby segments without moving waypoints. Drag the purple grip at a bend to adjust both sides. For a precise radius, enter a value and fine-tune with the blue grip. Drag back below 0.5 m to restore **Auto** smoothing. Type a value in the bottom bar or drag the Radius or Height label sideways. When a turn is too tight, the line uses the radius that fits and keeps your requested value. Only waypoints with a bend can be rounded.
- **Sportpaleis Alkmaar.** Choose **New project → Sportpaleis Alkmaar** for a 46 × 42 m sport floor with an editable lap above the banked track. Choose **Sportpaleis Alkmaar** from the canvas environment picker or **Project → Field** to save the venue with a design. The sport floor stays 46 × 42 m with an 11 m roof peak. Switching back to a scene restores your previous field dimensions. If the course extends beyond the new floor, TrackDraw centers it without scaling. Switching back reverses that shift. A warning appears if the course is too large to fit. The 2D plan shows the track and pillars. Switch off **Safety nets** in the canvas or fly-through bar to fly between the infield and cycle track. The setting also applies to 3D images and fly-through videos. Set waypoint heights relative to the flat floor. The [venue dimensions](https://sportpaleis-alkmaar.nl/faciliteiten/) inform the model, with approximate banking and architecture. Track Check does not detect collisions with the venue. Shared links open at the project location. Planning grid and safety nets are personal preferences.
- **Outdoor surroundings.** Add a tree, hedge or site fence from **Catalog → Outdoor surroundings**. Set the canopy or hedge length, depth and height in the Inspector, or adjust a fence's width and height. These objects stay in the design across scene and quality changes. They appear in shared views, JSON, plan images, SVG, 3D images and fly-throughs. Course framing, gate numbers, inventory, setup estimates and simulator exports exclude them. Use **Barriers → Fence** for race equipment. Standalone viewer archives and API snapshots using schema 1.3 retain fences but omit trees and hedges. Use a TrackDraw share link or project JSON to keep all three.
- **Tiny Whoop gym.** Choose **New project → Tiny Whoop gym** for an editable 22.3 × 15.4 m circuit with a 5.5 m ceiling. Add a gym bench or vaulting box to any track from **Catalog → Gym equipment**. Adjust the length, depth, height and rotation in the Inspector. Both items appear in the setup list and stay outside gate numbering. TrackDraw share links and new standalone viewer archives show both items at their full dimensions. Use TrackDraw Viewer 1.3.0 or later to open these archives.
- **Indoor ceiling.** In **Project → Field**, enter the ceiling height or clear it for an unlimited field. **Race Line → Hall** shows the highest point and remaining space. Track Check flags lines within 0.5 m of the ceiling or above it. This compares the sampled line to a flat ceiling and does not include drone size, beams or fixtures.
- **Track Check.** Open the checklist in the right rail or **Inspect → Check** on a phone. Review Race Line, layout, timing and inventory together. Select a finding to locate it, then use **All checks** to return. The badge counts issues only. Flags outside the numbered route can be marked **Not on route** and restored later. This choice is saved with the track. Clearance still applies to every flag. The menu sets the clearance target. Gate and ladder passage changes are compared with the first checked line in the open project.
- **Read the Race Line by height.** Each line runs from blue at its lowest point through violet to orange at its highest. Flat lines stay blue. A translucent curtain shows elevation in 3D. Toggle **Race Line curtain** in the canvas controls or **View** on phones. The line and its ground trace stay visible. Your browser remembers the setting for orbit views and regular 3D images. Fly-throughs and transparent PNGs hide the curtain automatically. Returning to orbit restores your preference.
- **Validate before race day.** Review an editable race line in 2D, 3D, elevation, and [FPV fly-through](docs/fpv-flythrough.md) views with adjustable camera settings and flight speed, and catch route or inventory problems before loading the van.
- **Hand off one clear plan.** Publish a read-only link or export a Race Pack with the course map, obstacle numbering, material requirements, stock status, and setup guidance.

The inspector separates obstacle type and dimensions from appearance. Select multiple compatible obstacles to change their artwork together; locked items keep their current appearance. MultiGP artwork follows Race Timing, including the red start/finish gate. Switching to an obstacle type without a compatible artwork template restores its original catalog artwork.

## Start without an account

The Studio opens with a short introduction: choose **Start designing** for an empty field or **Open a project** to continue an existing design. Projects are stored in the browser, can be restored to earlier versions, and can be imported, exported, and temporarily shared without signing in. An account adds cross-device sync, durable published links, embeds, and share management.

You can archive personal projects from Studio’s Cloud projects list. Archiving revokes their share links while keeping copies already saved on your devices.

TrackDraw supports English, Dutch, German, Simplified Chinese, and Spanish, with an independent choice of Metric or Imperial units. Untranslated messages use English until reviewed translations arrive through Crowdin. The editor supports desktop and mobile, while shared designs open in a dedicated read-only view.

TrackDraw is actively developed. See the [public roadmap discussion](https://github.com/dutchdronesquad/trackdraw/discussions/106) for current priorities and progress.

## Use TrackDraw with an AI assistant

The [MCP connection guide](docs/mcp.md#quick-start) explains how to configure ChatGPT, Claude (web, Desktop and Code), Codex CLI and other remote MCP clients, with example prompts for material lists, track comparisons, new layouts and reviewed edits. Connect using `https://trackdraw.app/api/mcp` and authorize access through your TrackDraw account.

## Related repositories

- [TrackDraw Viewer](https://github.com/dutchdronesquad/track-viewer) — the standalone 2D and 3D viewer for embedding TrackDraw tracks in other websites and applications, including offline viewing. Explore the [live demo](https://viewer.trackdraw.app/) or use the [developer examples](https://viewer.trackdraw.app/develop) for integration code.
- [Track assets](https://github.com/dutchdronesquad/track-assets) — obstacle artwork collections, editable templates and the shared catalog textures used by TrackDraw and the viewer, with a [browser artwork designer](https://designer.trackdraw.app) for gate and flag sheets.

## Credits and sources

MultiGP obstacle dimensions and visual references are based on the official [MultiGP Drone Race Course Obstacles](https://www.multigp.com/multigp-drone-race-course-obstacles/) guide. MultiGP names and artwork belong to MultiGP; TrackDraw is not affiliated with or endorsed by MultiGP.

## Sponsors

If TrackDraw helps your club, event, or race-day workflow, you can help fund continued development and maintenance.

- Support the project through [GitHub Sponsors](https://github.com/sponsors/klaasnicolaas)
- Send a one-off contribution through [Ko-fi](https://ko-fi.com/klaasnicolaas)

Sponsorship helps cover ongoing development, infrastructure, and the polish that keeps TrackDraw practical for real race use.

## Contributing

You are welcome to contribute to TrackDraw. You can find a guide on how to contribute in [CONTRIBUTING.md](CONTRIBUTING.md).

<a href="https://github.com/dutchdronesquad/trackdraw/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=dutchdronesquad/trackdraw" alt="Contributors" />
</a>

Want to help translate TrackDraw? See the [Translation Workflow](CONTRIBUTING.md#translation-workflow) in CONTRIBUTING.md.

<a href="https://crowdin.com/project/trackdraw"><picture>
<source media="(prefers-color-scheme: dark)" srcset="https://badges.crowdin.net/badge/light/crowdin-on-dark.png 1x, https://badges.crowdin.net/badge/light/crowdin-on-dark@2x.png 2x">
<source media="(prefers-color-scheme: light)" srcset="https://badges.crowdin.net/badge/dark/crowdin-on-light.png 1x, https://badges.crowdin.net/badge/dark/crowdin-on-light@2x.png 2x">
<img style="width:140px;height:40px" src="https://badges.crowdin.net/badge/dark/crowdin-on-light.png" srcset="https://badges.crowdin.net/badge/dark/crowdin-on-light.png 1x, https://badges.crowdin.net/badge/dark/crowdin-on-light@2x.png 2x" alt="Crowdin | Agile localization for tech companies" />
</picture></a>

## License

Distributed under the **AGPL-3.0-only** License - see [LICENSE](LICENSE) for details.

The AGPL applies to the source code. See [NOTICE.md](NOTICE.md) for notes about the TrackDraw name, logos, brand assets, hosted service, and user-created content.
