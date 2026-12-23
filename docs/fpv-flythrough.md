# FPV flythrough

Studio and TrackDraw's built-in read-only viewer use the same FPV camera and flight-path model as MP4 export. In Studio's 3D view, choose **FPV** or **Cinematic race**. The read-only viewer offers FPV. Both open the same player.

## The player

The timeline shows the Race Line unrolled: its height, its height colors and a tick for every obstacle in flying order. In a cinematic race it also marks where the director cuts. The opening before the start line has its own short stretch, so the lap always starts at 0:00. Hover to see a small picture of that moment, drag to scrub.

**FPV** and **Cinematic race** share one clock and one selected Race Line. Switching keeps your place in the lap and whether it is playing. The camera button always names the current camera and opens the tray: live pictures of the race cameras, or the lens settings of the pilot camera. **Settings** holds the number of drones, flight speed, light trails, the Race Line and the environment. A project with a location shows that venue instead of the environment choices.

The controls rest while the lap plays and return when you move the mouse, tap the scene or press a key. Click the scene to pause. On a touch screen, a tap shows or hides the controls. Drag the scene during a race to take the camera from the director; **Back to director** returns it. **H** hides the controls until you ask for them again.

| Key        | Action                                                      |
| ---------- | ----------------------------------------------------------- |
| Space or K | Play or pause                                               |
| R          | Restart                                                     |
| ← →        | One second back or forward                                  |
| \[ \]      | Previous or next obstacle                                   |
| , .        | One frame back or forward                                   |
| < >        | Slower or faster, from 0.25× to 2×                          |
| 1 2 3 4 5  | FPV, Director, Follow, Free orbit, Top view                 |
| C, S, E    | Camera, settings and export tray                            |
| T, L       | Light trails, Race Line                                     |
| H, F, ?    | Hide controls, fullscreen, keyboard shortcuts               |
| Esc        | One step back: menu, tray, fullscreen, then the fly-through |

## Pilot camera

The Video export panel summarizes these settings and opens them with **Edit**.

| Setting                  | Default | Range     |
| ------------------------ | ------- | --------- |
| Flight speed             | 7 m/s   | 1–40 m/s  |
| Field of view (vertical) | 72°     | 40–120°   |
| Camera uptilt            | 0°      | 0–60°     |
| Banking                  | On      | On or off |

Speed uses whole-metre-per-second steps; existing fractional preferences round to the nearest whole speed, with a minimum of 1 m/s. Speed is stored in metres per second and displayed/edited in feet per second when using Imperial measurements. It is physical speed along the smoothed route, so longer routes take longer to fly. It is separate from a video player's playback-rate control. Preview and export share the same arc-length sampler; the derived 3D curve length can differ from a waypoint-based distance summary.

Uptilt rotates the camera upward around its local right axis after applying the existing route-following look-ahead. It is relative to that view, including its pitch on climbs and descents, rather than a fixed world-horizon angle or a simulated drone body. A transported orientation keeps vertical loops from flipping at the world-up singularity. Optional banking adds the existing smoothed turn effect around the resulting viewing direction. Look-ahead, camera offsets and banking remain visual approximations, not flight physics or clearance validation.

Changing settings also updates a paused preview without restarting it. Open routes stop at the endpoint; Play starts them again. Closed routes wrap. Replacing the route starts at its beginning, unavailable/stationary routes exit FPV, and exiting restores the orbit camera's position, orientation and lens while preserving its controls/target.

These settings are functional preferences saved under `trackdraw.fpvSettings` in the current browser. Reset restores all four defaults. Storage failure leaves the controls usable for the current session. Settings are never written into project JSON, cloud projects or published snapshots. A read-only visitor changes only their own browser preferences. MP4 export captures the settings when rendering starts and produces one traversal at 60 fps, with a shorter final frame if needed to preserve the intended duration.

Cinematic FPV renders locally with anti-aliasing and saves an H.264 MP4 file. Choose Standard (720p, 8 Mbps), High (1080p, 20 Mbps, default) or Ultra (4K UHD, 50 Mbps). If the browser cannot encode the selected quality, try a lower resolution or another browser.

All three video resolutions use full scenery detail and shadows outdoors and in indoor venues, even when the live preview reduces detail on touch devices or large courses. Design mode keeps its plain track surface. Video export respects the selected grid and safety nets.

## Seamless MP4 loops

In **Export → Video**, turn on **Loop → Seamless** to skip the takeoff and repeat one closed lap from the start/finish gate or first waypoint. The video uses evenly spaced frames without repeating the first frame at the end. The duration estimate follows the selected mode. The switch defaults to off and is remembered in this browser. Open lines always use normal playback. The switch only affects video export.

The separately published `@trackdraw/viewer` package, its embeds and portable viewer archives do not receive these preferences or a new FPV API in this change. Their course snapshot contract stays unchanged. Still-image exports retain their existing composition controls.

## Powerloops and dives

On steep climbs and dives the camera follows the local direction of flight. It stays inverted across the top of a powerloop and blends back into the usual look-ahead on exit. Banking still controls the extra lean in ordinary turns. Turning banking off keeps the rotation through a loop. Studio, the read-only viewer and video export use the same automatic transition.

## Race Simulation

Choose **Cinematic race** for an automatically directed race with four drones, or switch to it during an FPV flight. If the track has several Race Lines, choose one next to the project title. The dotted guide follows the selected Race Line. On tracks with start pads, pilots lift off from separate numbered ramps inclined at 18° and fly the linked approach into the first gate. Without a linked approach, Studio checks a nearby grid. A disabled, obstructed or unsuitable approach keeps the staggered start at the first waypoint. Pads narrower than 3 m that stand directly under the start of the line can also fall back to this staggered start at low speeds. Closed lines repeat without another takeoff. Open lines finish when the last drone reaches the end.

One drone follows the authored Race Line at the selected speed. With four drones, each pilot watches the gap to the next drone, relative pace, available acceleration and passing space ahead. Pilots can accelerate, back out or queue behind another drone. They carry momentum and remaining acceleration reserve across laps. The fourth lane runs above the line instead of beside it, so the pack stays as narrow as a gate.

**Director** opens with a 3.5-second move from the full track to the starting grid, then follows the pack at your selected playback speed. The opening appears on start, restart and in the exported video. Continuous laps skip it. It moves in smooth arcs between camera angles while tracking the pilots, keeps nearby ladder passes together in one sweeping shot and follows the climb and descent at dive gates. When a separate section is long enough, a high, angled view shows how the turns connect. The camera eases back before the pilots spread out, allowing extra room on portrait screens. **Follow** stays behind the pack, **Free orbit** is yours to move and **Top view** shows the whole course.

Changing cameras flies the picture over to the next one. Playback speed and light trails ease into their new settings. Enable reduced motion on your device to skip these transitions. They do not appear in exported videos.

**Export video** saves one lap from the beginning with the current camera, drones and trails, from FPV as well as from the race. Choose 16:9, 1:1 or 9:16, and 720p, 1080p or 4K (up to 1080p on touch devices). A frame on the scene shows what ends up in the video. In free orbit, frame the shot before exporting. The browser encodes an H.264 MP4 locally at 60 fps (30 fps on touch devices). **Cancel** or closing the player stops an active export. The video settings in the regular Export dialog remain separate.

The pilots check for drone-to-drone collisions using swept spheres and brake to yield. Their lines narrow near gates, ladders, dive gates and tunnels. At race setup, Studio checks the visible 3D track objects against a 21 cm clearance radius, including the space between samples. It can ease a grazing line away from a frame by up to 32 cm and narrows passing lines before restricted openings. If there is no clear corridor, Studio blocks playback and export until you adjust or switch the line. This check uses a snapshot of the track objects. It excludes scenery and labels and does not verify that you drew a route through every required gate. The original drawing stays unchanged.

The director and drone renderer read positions, timing and passes through `RacePlayback`. A recorded source must supply its own timeline and supported passes. Importing measured heat timing and publishing replays are separate work tracked in [#1066](https://github.com/dutchdronesquad/trackdraw/issues/1066).
