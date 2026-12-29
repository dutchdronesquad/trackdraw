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
  <a href="docs/roadmap/ROADMAP.md"><strong>Roadmap</strong></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/assets/guides/friday-split-dark.webp">
    <img alt="TrackDraw Studio with a 2D plan, a 3D preview of the same gates and the Race Line elevation profile" src="public/assets/guides/friday-split-light.webp" width="960">
  </picture>
</p>

## Build your first lap

[Open Studio](https://trackdraw.app/studio) in a desktop or mobile browser. You can design, save and share a track as a guest.

1. Choose **Start designing** if prompted. Open **New project**, choose **Indoor hall** and name your track.
2. Place three gates from the **Catalog** in a wide triangle. Turn each opening towards the approaching pilot.
3. Open **Race Line** with **Snap** on. Place a point before and after each gate, select **Close loop** and fly the lap in **FPV**.

Studio saves your work in this browser. Check the save status beside the project name before leaving. Export a **Project File** for an editable backup or use **Share → Link** for a temporary read-only preview. Anyone with the link can download the full 2D layout as a PNG from **Track info**.

## Plan a race day

- **Lay out the field.** Set dimensions in metres or feet, align the plan with a map and compare the obstacles you place with your club’s inventory.
- **Check the flight path.** Edit turns and heights in split view. Use **Track Check** to find missed gates, clearance issues and missing equipment.
- **Brief the crew.** Export a **Race Pack** with a numbered map and setup list. Send pilots a 3D preview or a video of the lap.

Sign in to sync projects across devices, publish a link you can update and embed a track on your website. In **Teams**, viewers can review and export the saved version while one editor works. Choose **Finish editing** to hand the project to the next editor.

## Guides and integrations

- [Studio guides](docs/README.md#studio-guides) cover canvas controls, venues, Race Lines and sharing.
- [Connect an AI assistant](docs/mcp.md#quick-start) to compare layouts or prepare a material list.
- [Developer resources](docs/README.md#developer-resources) cover embeds, the REST API and SDK examples.

## Related repositories

- [TrackDraw SDK](https://github.com/dutchdronesquad/track-sdk) provides the standalone 2D and 3D viewer and the shared track schema.
- [Track assets](https://github.com/dutchdronesquad/track-assets) contains obstacle artwork, templates and textures. Use the [artwork designer](https://designer.trackdraw.app/) to customise gate and flag sheets.

## Credits and sources

MultiGP obstacle dimensions and visual references are based on the official [MultiGP Drone Race Course Obstacles](https://www.multigp.com/multigp-drone-race-course-obstacles/) guide. MultiGP names and artwork belong to MultiGP. TrackDraw is not affiliated with or endorsed by MultiGP.

## Sponsors

If TrackDraw helps your club, event, or race-day workflow, you can help fund continued development and maintenance.

- Support the project through [GitHub Sponsors](https://github.com/sponsors/klaasnicolaas)
- Send a one-off contribution through [Ko-fi](https://ko-fi.com/klaasnicolaas)

## Contributing

See [Contributing](CONTRIBUTING.md) for local setup, tests and pull requests.

<a href="https://github.com/dutchdronesquad/trackdraw/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=dutchdronesquad/trackdraw" alt="Contributors" />
</a>

Want to help translate TrackDraw? See the [Translation Workflow](CONTRIBUTING.md#translation-workflow).

<a href="https://crowdin.com/project/trackdraw"><picture>
<source media="(prefers-color-scheme: dark)" srcset="https://badges.crowdin.net/badge/light/crowdin-on-dark.png 1x, https://badges.crowdin.net/badge/light/crowdin-on-dark@2x.png 2x">
<source media="(prefers-color-scheme: light)" srcset="https://badges.crowdin.net/badge/dark/crowdin-on-light.png 1x, https://badges.crowdin.net/badge/dark/crowdin-on-light@2x.png 2x">
<img style="width:140px;height:40px" src="https://badges.crowdin.net/badge/dark/crowdin-on-light.png" srcset="https://badges.crowdin.net/badge/dark/crowdin-on-light.png 1x, https://badges.crowdin.net/badge/dark/crowdin-on-light@2x.png 2x" alt="Crowdin | Agile localization for tech companies" />
</picture></a>

## License

Distributed under the **AGPL-3.0-only** License - see [LICENSE](LICENSE) for details.

The AGPL applies to the source code. See [NOTICE.md](NOTICE.md) for notes about the TrackDraw name, logos, brand assets, hosted service, and user-created content.
