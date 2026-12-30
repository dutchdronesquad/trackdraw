# Should new mobile Race Line points inherit height?

[Research #1372](https://github.com/dutchdronesquad/trackdraw/issues/1372) · December 30, 2026

**Keep the 0 m default.** The current mobile drawing bar has no height input. When drawing a new line in one pass, the first point is zero and every later point copies zero. All three policies produced 35 zeroes. A different default alone saves no edits. When resuming a line, it can silently extend a high passage into a descent.

For an elevated run, test an explicit **Keep height** control alongside a way to set the draft height, or a range action in the existing height editor. Show the height and units, start off on every drawing session and reset on Done, cancel or project change. Require a deliberate choice on resume. This is a recommendation for future work. The research prototype is isolated from Studio.

## Method

The mobile working tree through #1371 ran in local Chromium with Playwright touch emulation at 390 × 844 CSS pixels, 3.90 px/m, metric units and a 1 m grid. No physical device or designer was involved. Use the ordered XY list and obstacle layout in [#1361](https://github.com/dutchdronesquad/trackdraw/issues/1361), including the repeated ladder at points 9 and 22 and dive gate at 30. Tap all 35 positions on the 80 × 65 m field and tap the start to close. The harness compared every snapped XY pair, all 19 obstacle records and the saved heights. The current main branch also defaults a missing drawing height to zero.

A temporary append rule compared zero, always inheriting the last draft height, and inheriting only while a test toggle was on. Explicit heights take priority. For a fresh line with no corrections during drawing, all three returned the same zero profile. For the experiment below, the harness set each incorrect draft height to its target immediately after placement, so the next point had a meaningful previous height. These are counts of required height corrections under that assumption. They do not measure screen taps, task time or user error rates.

## Results

| Target profile | Zero | Always inherit | Opt in | Toggle taps | New errors with always inherit |
| --- | ---: | ---: | ---: | ---: | --- |
| #1361 selection check, only point 9 at 3.8 m | 1 | 2 | 1 | 0 | 10 |
| Two elevated runs, 9–13 at 3.8 m and 29–30 at 4 m, otherwise zero | 7 | 4 | 2 | 4 | 14 and 31 |
| Mixed heights from the audit fixture | 35 | 13 | 13 | 11 | None on previously correct points |

For each row, compare the proposed height with the intended height before correction. A new error is a mismatch where zero would have been right. For opt-in, switch on just before a repeated positive height and off before the next change, with no final tap to turn it off at Done. This assumes perfect knowledge of the route. Forgetting to switch off causes the same overshoot as automatic carry. The two-run opt-in case saves five height edits but requires four toggle taps. The short two-point run alone saves only one edit for two taps.

The mixed profile in metres, in point order, is:

```text
1 1 1 1 1.3 2 2 3 3.8 3.8
2 1 1 1 1 1 1 1 1 1
1 1 1 1 1 1.3 2 3 4 4
2 1 1 1 1
```

All mixed targets are positive. Automatic inheritance saves 22 of 35 corrections (62.9%) but suggests heights above target at points 11, 12, 31 and 32. The zero policy undershoots at these same points. A count of new errors alone obscures that difference. Opt-in avoids those overshoots in the scripted run by reverting to zero at changes, still requiring manual correction.

## Acceptance examples for a future implementation

- Start a new line with no predecessor at 0 m. Never inherit from a prior line or the closing point. An explicit value, including 0 m, wins.
- Resume the mixed line after point 9 using Edit path. The current default proposes 0 m for point 10. Enabling inheritance proposes the intended 3.8 m. Both passes keep the original nine heights.
- Resume after point 30 at 4 m. Point 31 needs 2 m. The default and opt-in left off propose 0 m, while automatic carry proposes 4 m. All three need one correction. An explicit 2 m must survive Done. The prototype preserved the original prefix in all six resume checks. During testing, the compact Edit path button was fixed to call the selected-line action without passing a click event as a shape ID.
- Undo a draft append and use the new last point as the source. Never propagate an edit to existing points. Keep waypoint 22 at its own height even though it shares XY with 9.
- Insertion uses the projected height on the existing segment, independently of append settings. The projection and insertion helpers returned 3 m at the midpoint of a straight 4 → 2 m descent from (49, 50) to (54, 53), leaving both endpoints intact. Use the sampled curve for bends and the closing segment.
- Keep existing designs, imported geometry, explicit heights and stored units unchanged. No migration, backfill, persistent preference or change to desktop drawing is needed.
