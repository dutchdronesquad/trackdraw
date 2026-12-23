# FPV flythrough

Studio and TrackDraw's built-in read-only viewer use the same FPV camera and flight-path model as MP4 export. Open **Fly-Through**, then the camera settings button (or the speed readout) in the fly-through bar. The Video export panel summarizes the same settings and opens them with **Edit**.

The fly-through bar shows the elapsed and total lap time at the chosen speed. On desktop the lap can be scrubbed, and **Esc** leaves the fly-through; on phones the settings open as a bottom sheet.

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

In Studio’s 3D view, choose **FPV** for the pilot’s view or **Cinematic race** for an automatically directed three-drone simulation. The clapperboard in the FPV toolbar also starts a cinematic race from the beginning. If the track has several Race Lines, choose one in the race controls and press **Play**. Use the timeline to revisit a pass. The preview speed button cycles through 1×, 2× and 0.5× without affecting the export. The dotted guide follows the selected Race Line. On tracks with start pads, pilots lift off from separate numbered ramps inclined at 18° and fly the linked approach into the first gate. Without a linked approach, Studio checks a nearby grid. A disabled, obstructed or unsuitable approach keeps the staggered start at the first waypoint. Closed lines repeat without another takeoff. Open lines finish when the last drone reaches the end.

Solo follows the authored Race Line at the selected speed. With three drones, each pilot watches the gap to the next drone, relative pace, available acceleration and passing space ahead. Pilots can accelerate, back out or queue behind another drone. They carry momentum and remaining acceleration reserve across laps. The camera follows the pack through lead changes. Toggle light trails independently, orbit freely for a trackside shot or choose **Top view**. Pause to inspect a passage, restart to clear the trails or close the controls to restore the previous camera.

The **Cinematic camera** (clapperboard) opens with a 3.5-second move from the full track to the starting grid, then follows the pack at your selected playback speed. The opening appears on start, restart and cinematic MP4 export. Continuous laps skip it. It picks trackside angles along the flight path, keeps nearby ladder passes together in one sweeping shot and follows the climb and descent at dive gates. When a separate section is long enough, a high, angled view shows how the turns connect. Framing adapts to pilot spacing and portrait screens. Switch the clapperboard off to resume the chase camera.

In the live preview, the controls slide into view, camera changes blend together, and playback speed and light trails ease into their new settings. Enable reduced motion on your device to skip these transitions. They do not appear in exported videos.

The video button exports one simulated lap from the beginning with the selected camera, drones and trails. In free orbit, frame the shot before exporting. The browser encodes an H.264 MP4 locally at 60 fps (30 fps in reduced graphics mode) using the preview aspect ratio and up to 1920 pixels on the longest edge. Closing the simulation cancels an active export. The regular FPV video settings remain separate.

The pilots check for drone-to-drone collisions using swept spheres and brake to yield. Their lines narrow near gates, ladders, dive gates and tunnels. At race setup, Studio checks the visible 3D track objects against a 21 cm clearance radius, including the space between samples. It can ease a grazing line away from a frame by up to 32 cm and narrows passing lines before restricted openings. If there is no clear corridor, Studio blocks playback and export until you adjust or switch the line. This check uses a snapshot of the track objects. It excludes scenery and labels and does not verify that you drew a route through every required gate. The original drawing stays unchanged.

The director and drone renderer read positions, timing and passes through `RacePlayback`. A recorded source must supply its own timeline and supported passes. Importing measured heat timing and publishing replays are separate work tracked in [#1066](https://github.com/dutchdronesquad/trackdraw/issues/1066).
