# Studio media

The [homepage](../../src/components/landing/HomePage.tsx), [README](../../README.md) and [user guides](manifest.json) share captures where the task is the same. The sample project **Friday practice** has three gates on a 30 × 20 m field. The hall has a 5.5 m ceiling. For Track Check, raise waypoint 7 to 5.2 m to reproduce the warning. Return it to 2.4 m for playback.

## Placement

The [guide images](../../public/assets/guides/) use WebP. The [figure registry](../../src/app/docs/figures.json) records dimensions, phone layouts and theme variants. A themed basename has both `-light` and `-dark` files. The [English catalog](../../lang/en-US/landing.json) supplies descriptions and captions.

| Asset                            | Placement                                      | What to check                                                              |
| -------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------- |
| `friday-split`                   | README, homepage split view, Studio navigation | Plan, hall and elevation profile remain visible together                   |
| `friday-check`, `friday-finding` | Homepage mobile step and Track Check guide     | List of three findings, then the selected ceiling warning                  |
| `phone-plus`                     | Edit turns and heights                         | Tap a segment to show the blue insertion control                           |
| `daylight`                       | Venue setup                                    | Same gate positions on an outdoor field                                    |
| `cinematic`                      | Video export                                   | Director camera, drone trails and timeline                                 |
| `track-info`, `track-phone`      | Share a track                                  | Desktop sidebar and phone sheet with a three-gate list                     |
| `share-embed`                    | Share a track                                  | Embed tab with code for an account publication on the local preview server |
| `versions`                       | Cloud projects                                 | Compare device and account timestamps                                      |
| `team`                           | Teams                                          | Another editor holds the session and the track is read-only                |
| `consent`                        | Connected apps                                 | Example assistant with project read access                                 |
| `catalog`, `race-pack`           | Homepage and the corresponding guides          | Existing catalog and PDF controls                                          |

The share and embed views use a local test account and a published snapshot. The address in the picture only works on that local instance. Team activity, competing versions and consent use the application components with fictional data. No external assistant was connected. Use a reserved example address and keep personal information, credentials and real account links out of captures.

## Homepage demo

The [poster and social preview](../../public/assets/landing/) ship with the application. Upload both videos separately to [Cloudflare R2](../deployment/deployment-setup.md#r2-backed-public-site-media). The silent 28-second Cinetic demo follows Friday practice from the Race Line and hall clearance through split view, FPV and Cinematic race to the exported Race Pack map. For this lap, the three gate waypoints are at 0.72 m. The highest point stays at 2.4 m under a 5.5 m ceiling.

The right side of the split view opens into a continuous 1080p take rendered in a local Studio build with custom camera timing. The camera descends into FPV and pulls back at the first gate to follow the four racers. Keep the shot, edit and both web encodes at 60 fps. Check frame differences in the encoded flight sections as well as playback at normal speed on the homepage.

- `friday-practice.webp` is the 1280 × 704 poster and playback fallback.
- `friday-practice.webm` is the 1280 × 704 desktop recording. The 800 × 440 H.264 version, `friday-practice.mp4`, serves phones and browsers without WebM support.
- `friday-field.jpg` is the 1200 × 630 social preview of the outdoor layout.

Keep the poster and native controls. Start muted playback when the demo first enters the viewport. Leave playback to the user when reduced motion is enabled or the browser blocks autoplay. Once started, it loops from the Race Pack map back to the plan until paused. Verify the poster, playback, keyboard controls and failed-source message on narrow and wide screens. Provide captions for any future narration. Use fresh filenames for changed assets under the immutable cache policy and update [metadata](../../src/lib/seo.ts) with the new paths.
