// Copied without changes from lang/en-US/guides and docs/guides/manifest.json in PR #1320 (commit 90f99e85).
// That folder stays the source. Do not edit the text here.
window.SOURCE = {
  groups: {
    "get-started": "Get started",
    "design-the-course": "Design the course",
    "plan-and-check": "Plan and check",
    "preview-and-share": "Preview and share",
    "work-together": "Work together",
  },
  manifest: {
    "first-track": {
      group: "get-started",
      sections: [
        "start-a-project",
        "place-gates",
        "close-a-lap",
        "preview-and-save",
      ],
      related: ["studio", "race-line", "video"],
      links: {
        "start-a-project": "studio",
      },
    },
    studio: {
      group: "get-started",
      sections: [
        "find-the-inspector",
        "split-the-canvas",
        "pan-and-zoom",
        "shortcuts-and-touch-controls",
      ],
      related: ["venue", "obstacles"],
    },
    "save-and-restore": {
      group: "get-started",
      sections: [
        "autosave-on-this-device",
        "save-a-snapshot",
        "restore-a-version",
        "import-a-json-backup",
      ],
      related: ["race-pack", "cloud-projects"],
    },
    venue: {
      group: "design-the-course",
      sections: [
        "dimensions-and-units",
        "map-reference",
        "ceiling-height",
        "scenes-and-saved-locations",
      ],
      related: ["first-track", "track-check"],
    },
    obstacles: {
      group: "design-the-course",
      sections: [
        "search-the-catalog",
        "place-and-rotate",
        "adjust-height-and-tilt",
        "change-artwork",
      ],
      related: ["studio", "layout"],
    },
    layout: {
      group: "design-the-course",
      sections: [
        "select-and-lock",
        "align-and-duplicate",
        "number-obstacles",
        "save-a-section",
      ],
      related: ["obstacles", "race-line", "teams"],
    },
    "race-line": {
      group: "plan-and-check",
      sections: [
        "draw-or-suggest",
        "review-passages",
        "start-from-pads",
        "finish-or-close-the-loop",
      ],
      related: ["layout", "edit-race-line", "track-check"],
    },
    "edit-race-line": {
      group: "plan-and-check",
      sections: [
        "select-a-passage",
        "shape-a-bend",
        "change-height",
        "check-clearance",
      ],
      related: ["venue", "race-line", "track-check"],
    },
    "track-check": {
      group: "plan-and-check",
      sections: [
        "open-track-check",
        "review-a-finding",
        "check-timing-and-inventory",
        "recheck-the-course",
      ],
      related: ["edit-race-line", "race-pack"],
    },
    video: {
      group: "preview-and-share",
      sections: [
        "fly-in-fpv",
        "watch-a-cinematic-race",
        "frame-and-export",
        "fix-encoding-problems",
      ],
      related: ["race-line", "race-pack"],
    },
    "race-pack": {
      group: "preview-and-share",
      sections: [
        "compare-stock",
        "read-setup-estimates",
        "export-the-pdf",
        "choose-another-format",
      ],
      related: ["save-and-restore", "track-check", "share"],
    },
    share: {
      group: "preview-and-share",
      sections: [
        "create-a-link",
        "review-track-info",
        "embed-a-track",
        "update-or-revoke",
        "take-a-copy-offline",
      ],
      related: ["race-pack", "cloud-projects", "teams"],
      links: {
        "embed-a-track": "developers",
      },
    },
    "cloud-projects": {
      group: "work-together",
      sections: [
        "save-to-your-account",
        "resolve-competing-versions",
        "archive-a-project",
      ],
      related: ["save-and-restore", "share"],
    },
    teams: {
      group: "work-together",
      sections: [
        "invite-a-member",
        "move-a-project",
        "take-turns-editing",
        "publish-a-team-snapshot",
        "transfer-ownership",
      ],
      related: ["share", "cloud-projects"],
    },
    "connected-apps": {
      group: "work-together",
      sections: [
        "prepare-a-cloud-project",
        "review-permissions",
        "try-a-material-list",
        "disconnect",
      ],
      related: ["cloud-projects", "teams"],
      links: {
        "prepare-a-cloud-project": "assistantSetup",
        disconnect: "connections",
      },
    },
  },
  articles: {
    "first-track": {
      nav: "Build your first track",
      title: "Build your first track",
      intro:
        "Start with three gates. By the end of this guide you’ll have a lap you can fly in 3D and a project you can reopen in this browser. You can do this without an account.",
      aliases: "beginner, new project, first lap",
      sections: {
        "start-a-project": {
          heading: "Start a project",
          body: "Open Studio and choose Start designing if the introduction appears. If you already have a track open, export a Project File before replacing it. Open New project, choose Indoor hall, name the project Friday practice and select Create project.",
        },
        "place-gates": {
          heading: "Place gates",
          body: "Search the Catalog for a gate. Select it, then click or tap the field to place it. Add two more from your recent choices in a wide triangle. Turn each opening towards the approaching pilot. Leave room both before and after each gate.",
        },
        "close-a-lap": {
          heading: "Close a lap",
          body: "Open Race Line. With Snap on, place a point before the first gate and another beyond it. Continue through the other two gates. Select the first point or choose Close loop to join the last leg. Check that the line passes through all three openings. For timing, select the first gate and set its Race timing role to start/finish. If you miss a gate, move the approach point and check the crossing again.",
        },
        "preview-and-save": {
          heading: "Preview and save",
          body: "Switch to 3D and choose FPV. Follow the lap back to the first gate. If a turn feels abrupt, return to the canvas and move the bend farther from the gate. Open Track Check to review the passages and compare the three gates with your stock in Project → Inventory. Check the save status beside Friday practice before leaving. To reopen the track here, look in Projects on this device.",
        },
      },
    },
    studio: {
      nav: "Navigate Studio",
      title: "Find your way around Studio on desktop and mobile",
      intro:
        "Keep the plan and the pilot’s view together while you adjust a gate. Changing the view leaves the design in place.",
      aliases: "split view, tablet, shortcuts, zoom",
      sections: {
        "find-the-inspector": {
          heading: "Find the inspector",
          body: "Use the right rail on desktop or Inspect on a phone. Project holds field settings and inventory. Layout lists the items on the field. Race Line controls the flight path. Select a gate to see its dimensions, then use Back to return to the previous panel.",
        },
        "split-the-canvas": {
          heading: "Split the canvas",
          body: "Use the view controls at the top left of the canvas. Choose the split view to see a change in both panes. Drag the divider to give one view more room. On desktop, double-click the divider to centre it. A narrow phone stacks 2D above 3D. Expand either pane and tap the same control again to return.",
        },
        "pan-and-zoom": {
          heading: "Pan and zoom",
          body: "On desktop, use Pan to move across the plan and the wheel to zoom. In 3D, drag to orbit and middle-drag to pan. On touch screens, use two fingers to move and zoom the plan while drawing. If you lose the course in 3D, choose Fit course. Choose Focus item for a closer look at a selection.",
        },
        "shortcuts-and-touch-controls": {
          heading: "Shortcuts and touch controls",
          body: "On desktop use 1, 2 and 3 to switch canvas views. Open Settings to review shortcuts. On a phone, use View for overlays and the bottom bar for exact values. If an item moves when you meant to pan, undo the move and start the gesture away from its handles.",
        },
      },
    },
    "save-and-restore": {
      nav: "Save and restore projects",
      title: "Save a project and recover an earlier version",
      intro:
        "A snapshot helps you undo a change later. A downloaded Project File gives you a copy you can take to another browser.",
      aliases: "lost project, restore point, import JSON, backup",
      sections: {
        "autosave-on-this-device": {
          heading: "Autosave on this device",
          body: "Check the save status beside the project name. Open Projects and look under On this device. A guest project belongs to this browser profile. If the list looks empty, check the device, browser and profile you used to build the track before starting over.",
        },
        "save-a-snapshot": {
          heading: "Save a snapshot",
          body: "Before changing a section, click the desktop save status beside the project name to save a snapshot. Open Projects → Snapshots and check for the new entry. On a phone, open Projects from the project menu.",
        },
        "restore-a-version": {
          heading: "Restore a version",
          body: "Open the project you want to recover. Export the current version first if you may need it again. Under Snapshots, choose the earlier saved state, select Restore and confirm. Check the layout before continuing. If there are no snapshots for this project, look for a downloaded backup.",
        },
        "import-a-json-backup": {
          heading: "Import a JSON backup",
          body: "Choose Export → Project File to download editable JSON. In the destination browser choose Import, select that JSON and review the replacement warning. Use Back up current project first if needed. If the file is rejected, check that you selected a TrackDraw project rather than a PDF or Viewer Snapshot ZIP.",
        },
      },
    },
    venue: {
      nav: "Set up a venue",
      title: "Match the field to your venue",
      intro:
        "Set the real dimensions before placing obstacles. A starter layout gives you a course you can edit straight away.",
      aliases: "field size, map, ceiling, Tiny Whoop, Sportpaleis Alkmaar",
      sections: {
        "dimensions-and-units": {
          heading: "Dimensions and units",
          body: "Choose Metric or Imperial in Settings. In New project, choose Indoor hall, Outdoor field or Custom. Enter the width and length of the usable area. For a ready-made indoor lap, choose Tiny Whoop gym. Its floor measures 22.3 × 15.4 m and its ceiling is 5.5 m high.",
        },
        "map-reference": {
          heading: "Map reference",
          body: "In Project, open Map reference and choose Add map. Centre the field over the venue, align its footprint and choose Save map. Check the corners against landmarks. If location access fails, position the field manually. Hide the reference to inspect the plan without the map.",
        },
        "ceiling-height": {
          heading: "Ceiling height",
          body: "Open Project → Field and set the indoor ceiling height above the floor. Select the line and check Hall for its highest point and remaining space. Clearing the height removes this limit. A visible roof in Sports hall alone does not set a ceiling check.",
        },
        "scenes-and-saved-locations": {
          heading: "Scenes and saved locations",
          body: "Use the environment thumbnail to try Grid, Daylight or Sports hall at the same scale. In the hall, turn off Planning grid to see the court markings. Sportpaleis Alkmaar is a saved location with a fixed 46 × 42 m floor. Studio can centre a displaced course without resizing it. If it still exceeds the floor, switch back or adjust the layout. Check pillars and banking yourself in 3D.",
        },
      },
    },
    obstacles: {
      nav: "Place and adjust obstacles",
      title: "Place obstacles and adjust their appearance",
      intro:
        "Start with the opening you need, then match the position and artwork to the equipment your crew will bring.",
      aliases: "gate, ladder, tunnel, gym equipment, rotation, artwork",
      sections: {
        "search-the-catalog": {
          heading: "Search the Catalog",
          body: "Search the Catalog by obstacle or collection. Compare dimensions before placing a frame gate or tunnel. For a gym course, look under Gym equipment for a bench or vaulting box. Both count towards setup, outside gate numbering.",
        },
        "place-and-rotate": {
          heading: "Place and rotate",
          body: "Choose an item and click or tap its position. Select it and drag the blue grip or ring to rotate in 15° steps. Hold Shift on desktop for 1° steps. Press Escape to cancel a rotation. On a phone, watch the value in the bottom bar as you turn the item.",
        },
        "adjust-height-and-tilt": {
          heading: "Adjust height and tilt",
          body: "Switch to 3D and select the item. Where available, use the purple control for height and the orange arc for tilt. Check the opening from the approach side. If the controls are missing, check the selection and lock state, then inspect the dimensions supported by that item.",
        },
        "change-artwork": {
          heading: "Change artwork",
          body: "On a compatible gate, open Appearance → Artwork and choose a set. You can change compatible selections together. Locked items keep their appearance. Switching to an incompatible gate type clears the artwork selection. Choose the artwork again if you switch back. If a texture fails to load, retry from the inspector before exporting an offline copy.",
        },
      },
    },
    layout: {
      nav: "Organise a layout",
      title: "Organise a layout and reuse a sequence of obstacles",
      intro:
        "Line up a row of gates once, then reuse it in another part of the course or save it for your next event.",
      aliases: "multi-select, duplicate, preset, save section, numbering",
      sections: {
        "select-and-lock": {
          heading: "Select and lock",
          body: "Select the items you want to move together. On a phone use Multi-select and tap each item. Check the selection before moving it. Lock finished items to keep them in place. If one item stays behind during an edit, check whether you locked it.",
        },
        "align-and-duplicate": {
          heading: "Align and duplicate",
          body: "Select the gates and use Arrange to align their centres. With three or more, distribute them along the row. Duplicate the selection and move the copy into position. Check Inventory again because the second row needs its own equipment.",
        },
        "number-obstacles": {
          heading: "Number obstacles",
          body: "Open Layout and review Route numbering against the order a pilot flies. Check repeated visits to the same obstacle. If an obstacle is missing from the order, inspect its passage on the Race Line before changing the layout. A bench can be in the setup list without a gate number.",
        },
        "save-a-section": {
          heading: "Save a section",
          body: "Sign in, select several items and choose Save section in the inspector. Give the sequence a recognisable name and choose Save preset. The preset excludes paths. Draw the Race Line separately. Find it in your presets, select it and tap or click the field once. The inserted shapes can be edited individually. For a one-off copy without an account, use Duplicate instead.",
        },
      },
    },
    "race-line": {
      nav: "Draw a Race Line",
      title: "Draw a Race Line or review a suggested route",
      intro:
        "Connect your obstacles in flying order. A suggested route lets you try a different approach before changing the current line.",
      aliases: "generate route, suggest, snap, start pads, close loop",
      sections: {
        "draw-or-suggest": {
          heading: "Draw or suggest",
          body: "Open Race Line. To draw, click or tap successive points with Snap on. Place points before and after an opening so Studio can add the crossing. Hold Alt on desktop for free placement. To start from placed obstacles, choose Suggest a new route. If it is unavailable, check for a numbered obstacle and unlock the line you intend to replace.",
        },
        "review-passages": {
          heading: "Review passages",
          body: "Check the amber passage numbers in the preview. On a phone, tap the preview title to open the order. Drag a handle or use its arrow keys to reorder visits. Flip the approach where needed. Check ladder levels and whether you dive or climb on each visit. Choose Discard to leave the design alone or Use route to accept it. Narrow screens show Use. Undo reverses the replacement in one step.",
        },
        "start-from-pads": {
          heading: "Start from pads",
          body: "For a standing start, place starting pads and mark the timing gate with Set as start/finish. On a closed lap the dotted approach leads from the pads to the gate. Drag its handles to shape the takeoff. Only the lap counts towards lap distance. If you removed the approach, choose Restore dotted start line.",
        },
        "finish-or-close-the-loop": {
          heading: "Finish or close the loop",
          body: "When drawing, choose Finish for an open line or press Enter or Escape. For a repeating lap choose Close loop or select the first point. Follow the join in 3D. If the line cuts a corner, add a point on the approach and check the passage again.",
        },
      },
    },
    "edit-race-line": {
      nav: "Edit turns and heights",
      title:
        "Adjust a Race Line through a gate without clipping the ceiling in a sports hall",
      intro:
        "Your line clears the gate, but the climb into the next turn brings it too close to the roof. Check the height of that pass, then look at the whole bend.",
      aliases: "waypoint, elevation, radius, ceiling, headroom",
      sections: {
        "select-a-passage": {
          heading: "Select a passage",
          body: "Select the Race Line and find the gate under On this route. If you fly through it twice, look at the height of each pass. Select the waypoint for the approach you want to change. Open Layout → Elevation details to see the full profile.",
        },
        "shape-a-bend": {
          heading: "Shape a bend",
          body: "Drag a segment to reshape the turn while keeping the waypoints in place. On a phone, tap the line first and drag the blue plus to bend it. Tapping the plus inserts a point instead. Drag the purple grip at a bend to adjust both sides. If the requested radius does not fit, move the adjacent points farther apart or reduce the radius.",
        },
        "change-height": {
          heading: "Change height",
          steps: [
            "Drag the point in the elevation profile. In 3D, use the vertical grip to aim for the opening.",
            "Enter a precise height in the bottom bar. Changing a linked point’s height makes that point independent. Check it again if you move the gate.",
            "Compare the approach and exit in split view. Follow the line from blue at its lowest point to orange at its highest. A flat line stays blue.",
          ],
        },
        "check-clearance": {
          heading: "Check clearance",
          body: "A 5.2 m high point under a 5.5 m ceiling leaves 0.3 m. TrackDraw flags a gap of 0.5 m or less. Check the ceiling in Project → Field, lower the high point and review Race Line → Hall again. On a phone, open Inspect → Check and select the finding. Return with All checks.",
          warning:
            "The check measures the sampled line against a flat ceiling. It cannot account for drone size, beams, lights or the geometry of a venue. Check the actual space before flying.",
        },
      },
    },
    "track-check": {
      nav: "Check a track",
      title: "Find and fix a warning in Track Check",
      intro:
        "Review the line, layout, timing and inventory before giving the plan to your crew. Each finding takes you to the part that needs attention.",
      aliases: "preflight, warning, flag clearance, timing, missing stock",
      sections: {
        "open-track-check": {
          heading: "Open Track Check",
          body: "Open the checklist in the right rail or choose Inspect → Check on a phone. Finish drawing first if you cannot locate a finding. The badge counts issues. Look at inactive categories too. No stock set means Studio has no quantities to compare.",
        },
        "review-a-finding": {
          heading: "Review a finding",
          body: "Select a finding to locate it. For a flag, compare the distance to the clearance target in Check settings. Use Give room where available or adjust the bend yourself. Use Not on route only for a flag outside the numbered course. It still counts for clearance. Choose Restore to include it again.",
        },
        "check-timing-and-inventory": {
          heading: "Check timing and inventory",
          body: "For a timed lap, check that there is one usable Race Line and one start/finish marker. Give each split a unique ID and check its position against the line. In Inventory compare required quantities with stock. Only choose Update stock when the available quantity actually changed.",
        },
        "recheck-the-course": {
          heading: "Recheck the course",
          body: "After the edit, wait for the checks to refresh. Choose All checks to return to the list. Review any remaining passages in 2D and fly the lap in FPV. Gate and ladder crossing changes are compared with the first checked line in the open project.",
          warning:
            "All clear covers active checks only. The top view cannot confirm that a drone fits through an opening. Check height, physical obstacles and clearance at the venue.",
        },
      },
    },
    video: {
      nav: "Export a race video",
      title: "Preview a lap and export a race video",
      intro:
        "Watch the course from the pilot’s seat or follow several drones. Export a single lap for a briefing or a vertical clip for your club.",
      aliases: "FPV, flythrough, Cinematic race, 4K, H.264, MP4",
      sections: {
        "fly-in-fpv": {
          heading: "Fly in FPV",
          body: "Open the 3D view in Studio and choose FPV. If playback is unavailable, add a Race Line first. Choose the line you want and drag the timeline to a gate. Adjust speed, field of view, camera uptilt and banking. Tap the scene on touch screens to reveal the controls. Shared read-only tracks offer FPV.",
        },
        "watch-a-cinematic-race": {
          heading: "Watch a Cinematic race",
          body: "In Studio choose Cinematic race to follow four drones with automatic camera cuts. Switching from FPV keeps your place in the lap. Drag the scene to take over and choose Back to director to resume automatic shots. Use Settings to adjust drones and trails.",
          tip: "If a race cannot start, inspect the line near each frame. Move the line through the opening or select a different line and try again. The race checks visible obstacles, so review the scenery separately.",
        },
        "frame-and-export": {
          heading: "Frame and export",
          body: "Choose Export video in the player. Frame the shot in 16:9, 1:1 or 9:16. In free orbit, position the camera before starting. The player renders one lap from the beginning with the selected camera, drones and trails. Expect a local MP4 at 60 fps on desktop or 30 fps on touch devices. The separate Cinematic FPV option in the Export dialog has its own settings. For a closed lap without the takeoff, enable Seamless in the dialog’s loop settings.",
        },
        "fix-encoding-problems": {
          heading: "Fix encoding problems",
          body: "Try 720p if your browser cannot encode H.264 at the chosen resolution. The player offers up to 1080p on touch devices and up to 4K on desktop. If encoding still fails, try another browser. Leave the player open until the file is ready. Closing it cancels the export.",
        },
      },
    },
    "race-pack": {
      nav: "Prepare a Race Pack",
      title: "Prepare a Race Pack and choose the right export",
      intro:
        "Turn the layout into a packing list and a plan that the crew can use at the field.",
      aliases:
        "PDF, inventory, materials, SVG, transparent PNG, Velocidrone, setup",
      sections: {
        "compare-stock": {
          heading: "Compare stock",
          body: "Open Project → Inventory and enter the quantities available for this event. If Friday practice uses three gates and you have two, the crew needs one more. Borrow another gate or change the course, then recheck the shortage in Track Check.",
        },
        "read-setup-estimates": {
          heading: "Read setup estimates",
          body: "Check the Setup sequence in the Race Pack. Its time range assumes a crew of two or three people. If the sequence is missing, add a route and obstacles and enable obstacle numbers in the export. Compare it with the time and people available to build the course. Allow extra time for the venue and equipment checks. A gate flown twice still needs to be built only once.",
        },
        "export-the-pdf": {
          heading: "Export the PDF",
          body: "Choose Export → Race Pack and save the PDF. Open it before sharing. Check the project name, course map, obstacle numbers, route and stock against the current layout. If anything changes, export a fresh PDF. An earlier download stays unchanged.",
        },
        "choose-another-format": {
          heading: "Choose another format",
          body: "Use Image for a PNG, Vector for SVG and Project File for editable JSON. Choose Viewer Snapshot for a ZIP with textures, or Cinematic FPV for a lap video. Velocidrone is experimental. Check the imported layout in the simulator.",
          tip: "For a cutout, choose 3D Render → Transparent background → Entire track. The floor plate stays visible. Current 3D view keeps your framing and can crop obstacles. If the image is clipped, return to Entire track.",
        },
      },
    },
    share: {
      nav: "Share a track",
      title: "Share the course with pilots and put it on your club website",
      intro:
        "Send pilots a read-only link for a quick review. Publish from your account to keep a stable link or embed the course on an event page.",
      aliases: "copy iframe, embed, temporary link, revoke, offline ZIP",
      sections: {
        "create-a-link": {
          heading: "Create a link",
          body: "Open Share → Link. As a guest, choose an expiry and create a temporary link. Signed in, create a published link for the saved project. Choose Copy link and open it in a separate tab to check what recipients will see.",
        },
        "review-track-info": {
          heading: "Review Track info",
          body: "Open Track info on the shared page to review dimensions, lap length and the obstacle list. A recipient can inspect the published version without signing in. Add a Race Line to the source project and update the link if pilots need FPV. For an editable handoff, send a Project File separately.",
        },
        "embed-a-track": {
          heading: "Embed a track",
          steps: [
            "Open the editable project in Studio and choose Share. Create a published link or update the existing one if your changes are still private.",
            "Open Embed. Choose whether visitors see the 2D layout or 3D preview first.",
            "Select Copy code. Paste it into your website’s HTML block. If copying is blocked, select the visible code and copy it manually.",
          ],
          tip: "Temporary links cannot be embedded. If Embed is missing, sign in and open the editable project. For custom viewer controls, visit Developers.",
        },
        "update-or-revoke": {
          heading: "Update or revoke",
          body: "After editing, update the published link to show the new snapshot at the same address. To stop sharing, open Projects → Shares, revoke the link and check the original address. The embed depends on that link. Revocation cannot recall copies recipients have downloaded.",
        },
        "take-a-copy-offline": {
          heading: "Take a copy offline",
          body: "Choose Export → Viewer Snapshot. Open the ZIP in a compatible external viewer before leaving for the venue. If artwork is unavailable or cannot be packaged, retry its download or choose compatible artwork and export again. Keep the Project File too if you need to edit the course later.",
        },
      },
    },
    "cloud-projects": {
      nav: "Manage cloud projects",
      title: "Keep a cloud project in sync across devices",
      intro:
        "Move between a laptop and the phone you take to the venue. Check which copy is current before editing.",
      aliases: "sync, sign in, archive, conflict, account version",
      sections: {
        "save-to-your-account": {
          heading: "Save to your account",
          body: "Sign in and open Projects. For a local project under On this device, choose Sync to account. If it already appears in your account, check the save status. On the second device, sign in with the same account and open the project from the cloud list. If the upload failed, reconnect and choose Retry sync on the original device.",
        },
        "resolve-competing-versions": {
          heading: "Resolve competing versions",
          body: "When Studio reports a change elsewhere, compare the last change times for This device version and Account version. Export a JSON backup if you need both. Choose Use account version to continue with the cloud design. Keep this device version preserves the local work as a separate project. Check the name and contents before editing again.",
        },
        "archive-a-project": {
          heading: "Archive a project",
          body: "Find the personal project in Cloud projects, choose Archive project and read the confirmation. Verify that the entry disappears from the cloud list. A copy already on another device can still appear in its local list.",
          warning:
            "Archiving revokes the project’s share links and cannot be undone in Studio. Save an editable backup first and check which event pages rely on those links.",
        },
      },
    },
    teams: {
      nav: "Work with a team",
      title: "Work on a track with your team",
      intro:
        "Give builders access to the shared plan and let editors take turns without exposing unfinished changes to pilots.",
      aliases:
        "invite member, team viewer, editor, transfer ownership, locked project",
      sections: {
        "invite-a-member": {
          heading: "Invite a member",
          body: "As the owner, open Teams in your account, create or select a team and choose Invite member. Choose Viewer for review and export or Editor for design work. Send the invitation. If joining fails, check that the recipient signed in with the invited address and that the invitation is still valid.",
        },
        "move-a-project": {
          heading: "Move a project",
          body: "As an owner or editor, open the personal cloud project’s actions, choose Move to team and check the destination. Confirm the move, then find the project in the team library. Existing published links remain available.",
          warning:
            "The team takes ownership. Current and future members can view the project. Moving it back is unsupported. Export a backup first because the personal device copy and snapshots are removed.",
        },
        "take-turns-editing": {
          heading: "Take turns editing",
          body: "Open the team project and choose Edit project. Only one person edits at a time. If someone else is editing, review or export the saved version while you wait. When your changes are saved, choose Finish editing so the next editor can start.",
        },
        "publish-a-team-snapshot": {
          heading: "Publish a team snapshot",
          body: "After editing ends, an owner or editor can publish the saved team project or update its existing link. Check the public view before sending it. Map references and private stock details stay out of the team publication. Removing a member does not revoke a public link.",
        },
        "transfer-ownership": {
          heading: "Transfer ownership",
          body: "As owner, select an accepted, verified member and choose Transfer ownership. Check the name before confirming. The new owner controls membership and you become an editor. If a team loses its owner, eligible editors can check Ownership recovery for the request option and deadline.",
        },
      },
    },
    "connected-apps": {
      nav: "Connect an AI assistant",
      title: "Connect an AI assistant and control its access",
      intro:
        "Ask a compatible assistant for a packing list. Start with read access and decide separately whether it may change a design.",
      aliases:
        "connected apps, assistant, permissions, disconnect, material list",
      sections: {
        "prepare-a-cloud-project": {
          heading: "Prepare a cloud project",
          body: "Sign in and save Friday practice to your account. Check that you can open it from Cloud projects. A project saved only in the browser is invisible to an assistant. Follow the connection guide for your assistant and return to TrackDraw when it asks you to sign in.",
        },
        "review-permissions": {
          heading: "Review permissions",
          body: "Check the app name and the permissions requested. For a material list, allow reading only. Decline and review the connection if the requested permissions are broader than you intend. Team access requires separate approval. Choose the intended team before working on its projects.",
        },
        "try-a-material-list": {
          heading: "Try a material list",
          body: "Ask “List the obstacles I need for Friday practice and compare them with my inventory.” Check the quantities against Studio. If the track is missing, verify the account, sync status and team access. For edits, request a preview and review the proposed changes before applying them. An assistant needs permission to write and must respect team editing sessions.",
        },
        disconnect: {
          heading: "Disconnect",
          body: "Open Connected apps in your TrackDraw account and choose Disconnect for the assistant. Check the list again. Removing the assistant on the other side alone can leave its TrackDraw access active. Reconnect and review the permissions again if you want to grant different access.",
        },
      },
    },
  },
};
