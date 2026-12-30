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
- **Edit and preview side by side.** On wide workspaces, edit in 2D and 3D side by side. Rotations appear in both views during the drag, and the 3D view follows track items as you move them in 2D. Drag the divider or choose a preset from the layout menu. Double-click the divider to center it.
- **Frame the course in 3D.** Studio and shared previews open on the course. Use **Fit course** to return to the overview, or select an item and use **Focus item** for a closer look.
- **Present your track outdoors.** Open **View** in the 3D view and switch from the design grid to a daylight field, in Studio or a shared link. Opaque 3D images and fly-throughs can use the same surroundings.
- **Draw a Race Line.** Follow the obstacle numbers and distance as you place points. On mobile, zoom in or select an obstacle to reveal numbers hidden in tight groups. Choose **Done** or press Escape to finish, or select the first point to close the loop. Undo removes the whole finished line in one step.
- **Edit a Race Line.** Select the line and drag a point in the elevation profile to adjust its height. Select an obstacle in **On this route** to inspect it. Each pass shows its own height. On mobile, tap a point and open **Elevation Profile** to see up to five consecutive waypoints and their obstacle numbers. Tap a point on the profile to select it. Choose **Height** to adjust it. Use **Previous** and **Next** to edit consecutive points. On a closed line, you can step from the last point to the first. Tap **Inspect** on the point toolbar to keep the selected point and its height above the route list. At a repeated obstacle, tap a numbered pass to select its waypoint or the arrow to inspect the obstacle.
- **Edit points on the canvas.** Select a point to change its height by 0.1 m or hold Shift for 0.5 m steps. Click the blue plus on a segment or hold it on touch to insert a point. In 3D, drag the grip vertically to snap to a nearby opening.
- **Round a waypoint.** New lines are smoothed automatically. Older lines adopt the same smoothing on the first shape edit, keeping existing curve adjustments and fixed radii. Drag the line to reshape nearby segments without moving waypoints. Drag the purple grip at a bend to adjust both sides. For a precise radius, enter a value and fine-tune with the blue grip. Drag back below 0.5 m to restore **Auto** smoothing. Type a value in the bottom bar or drag the Radius or Height label sideways. When a turn is too tight, the line uses the radius that fits and keeps your requested value. Only waypoints with a bend can be rounded.
- **Check passages.** Select the passage badge in 2D to see changed gate and ladder crossings, check flag clearance or give flags more room. Checks compare the top view with the line at selection.
- **Read the Race Line by height.** Each line runs from blue at its lowest point through violet to orange at its highest. Flat lines stay blue. A translucent curtain shows elevation in 3D.
- **Validate before race day.** Review an editable race line in 2D, 3D, elevation, and [FPV fly-through](docs/fpv-flythrough.md) views with adjustable camera settings and flight speed, and catch route or inventory problems before loading the van.
- **Hand off one clear plan.** Publish a read-only link or export a Race Pack with the course map, obstacle numbering, material requirements, stock status, and setup guidance.

On a phone, choose an obstacle in Tools and tap the field to place it. After a single placement, the three most recently placed models appear above the toolbar. Tap a model to switch back to it, tap Again for one more copy, or turn on Repeat before placing a series. Tap Done to return to selection. Each placement has its own Undo step.

Select a gate on mobile to duplicate it, turn it by 15° in either direction or move it by the step shown next to the arrows. The copy stays selected so you can keep building a slalom.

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
