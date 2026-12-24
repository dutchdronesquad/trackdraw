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

The [landing files](../../public/assets/landing/) ship with the application. The silent 30-second Cinetic demo combines Studio screenshots with recorded FPV and race footage. Camera moves follow the controls, with short English captions below the action. It starts on the plan, checks the Race Line in split view, switches to FPV and Cinematic race, then opens Race Pack export.

- `friday-practice.webp` is the 1280 × 704 poster and playback fallback.
- `friday-practice.webm` is the 1280 × 704 desktop recording. The 800 × 440 H.264 version, `friday-practice.mp4`, serves phones and browsers without WebM support.
- `friday-field.jpg` is the 1200 × 630 social preview of the outdoor layout.

Keep the demo opt-in with native controls, no autoplay and no initial video preload. Verify the poster, playback, keyboard controls and failed-source message on narrow and wide screens. Provide captions for any future narration. Use fresh filenames for changed assets under the immutable cache policy and update [metadata](../../src/lib/seo.ts) with the new paths.
