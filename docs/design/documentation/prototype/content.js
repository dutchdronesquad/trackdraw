// Presentation of the guides. All article text comes from guides.js and is shown word for word.
// This file adds what the source does not hold: icons, home summaries, figures, paragraph breaks,
// bold Studio labels and search hints.
window.GROUPS = [
  {
    id: "get-started",
    intro: "Your first lap, and a project you can find again.",
    icon: "rocket",
    tone: "blue",
  },
  {
    id: "design-the-course",
    intro: "Match the venue and place obstacles to scale.",
    icon: "ruler",
    tone: "violet",
  },
  {
    id: "plan-and-check",
    intro: "Connect the course and fix what a pilot would run into.",
    icon: "list-checks",
    tone: "orange",
  },
  {
    id: "preview-and-share",
    intro: "Fly it, print it or send it to your crew.",
    icon: "share-2",
    tone: "teal",
  },
  {
    id: "work-together",
    intro: "Projects across devices, teams and assistants.",
    icon: "users",
    tone: "slate",
  },
].map((group) => ({ ...group, title: window.SOURCE.groups[group.id] }));

window.FIGURES = {
  "new-project": {
    themed: true,
    w: 603,
    h: 852,
    width: 400,
    hint: "tl",
    alt: "New project dialog with the name Friday practice and Indoor hall selected.",
    caption: "Name the project and choose <b>Indoor hall</b>, 40 × 20 m.",
  },
  "lap-2d": {
    themed: true,
    base: "first-lap-2d",
    w: 780,
    h: 430,
    alt: "Three gates on the 2D plan with a closed Race Line through all three openings.",
    caption:
      "A closed lap through three gates. The arrows show the flying direction.",
  },
  "first-lap": {
    themed: true,
    base: "first-lap-3d",
    w: 874,
    h: 800,
    alt: "Three blue gates in 3D, joined by a closed Race Line.",
    caption: "The same lap in 3D. <b>FPV</b> is below the course.",
  },
  height: {
    themed: true,
    base: "height-3d",
    w: 754,
    h: 596,
    phone: [
      {
        base: "height-panel",
        w: 318,
        h: 274,
        marks: [
          ["A", 47, 45],
          ["C", 60, 12],
        ],
      },
      { base: "height-scene", w: 372, h: 310, marks: [["B", 70, 61]] },
    ],
    alt: "The line rises after the gate and reaches 5.2 m beneath a 5.5 m ceiling.",
    marks: [
      ["A", 77, 50],
      ["B", 50, 70],
      ["C", 81.5, 38.4],
    ],
    legend: [
      ["A", "Selected pass in the profile"],
      ["B", "Matching opening in 3D"],
      ["C", "Remaining space under <b>Hall</b>"],
    ],
  },
  embed: {
    themed: true,
    base: "share-embed",
    hint: "tr",
    w: 576,
    h: 452,
    width: 576,
    alt: "The Embed tab of the Share dialog, with 2D layout selected and the code below it.",
    caption: "Choose the first view, then <b>Copy code</b>.",
  },
  split: {
    themed: true,
    base: "split-view",
    w: 1192,
    h: 800,
    alt: "Studio in split view: the 2D plan on the left, the course in 3D in the middle and the inspector on the right.",
    caption:
      "Split view on a desktop, with the inspector open on <b>Race Line</b>.",
  },
  projects: {
    themed: true,
    w: 1022,
    h: 571,
    alt: "The Projects dialog listing Friday practice under On this device.",
    caption:
      "Projects on this device. Earlier versions are under <b>Snapshots</b>.",
  },
  hall: {
    base: "hall",
    w: 2000,
    h: 882,
    alt: "Friday practice in the Sports hall scene, with the 5.5 m ceiling marked.",
    caption:
      "Friday practice in the Sports hall scene. The court matches the field size.",
  },
  catalog: {
    themed: true,
    w: 998,
    h: 638,
    alt: "The Catalog with obstacle types on the left and gates with their dimensions on the right.",
    caption: "Every item shows its real dimensions before you place it.",
  },
  "review-route": {
    themed: true,
    w: 1192,
    h: 800,
    alt: "A suggested route through six obstacles. The tunnel has an amber number and asks to be checked.",
    caption: "The amber number marks a passage to check yourself.",
  },
  "phone-check": {
    themed: true,
    w: 390,
    h: 844,
    width: 270,
    alt: "Track Check on a phone with three findings.",
    pair: "phone-finding",
    pairAlt:
      "The ceiling finding opened on the canvas, with All checks below it.",
    caption:
      "The list under <b>Inspect → Check</b>, and a finding opened on the course.",
  },
  fpv: {
    base: "fpv",
    w: 874,
    h: 772,
    alt: "FPV view climbing through a hexagon gate towards the hall roof.",
    caption:
      "The player in <b>FPV</b>. The timeline shows the height of the lap.",
  },
  "race-pack": {
    themed: true,
    w: 896,
    h: 544,
    alt: "The Export dialog on Race Day with the Race Pack PDF selected.",
    caption: "The Race Pack is under <b>Race Day</b> in the Export dialog.",
  },
};

// One line per guide for the home page and the first search screen (reader outcomes from issue #1312).
const OUTCOMES = {
  "first-track": "Finish a first lap without signing in.",
  studio: "Switch views without losing your place.",
  "save-and-restore": "Recover an earlier version or move a design.",
  venue: "Match the real field, indoors or outdoors.",
  obstacles: "Build with gates and gear at their real size.",
  layout: "Reuse a sequence and keep numbers in order.",
  "race-line": "Connect the course in flying order.",
  "edit-race-line": "Correct a pass that is too tight or too high.",
  "track-check": "Find a warning, fix it and check again.",
  video: "Preview a lap and save it as MP4.",
  "race-pack": "Print the plan and pack the right gear.",
  share: "Send a link or place the course on your site.",
  "cloud-projects": "Continue on another device.",
  teams: "Hand over edits without overwriting each other.",
  "connected-apps": "Decide what an assistant can see and change.",
};

// How the sentences of a section are laid out. p2 = paragraph of two sentences, s1 = numbered step of one
// sentence, t2 = phone note of two sentences, fig:name = figure, drawing = the clearance drawing.
// Sections without an entry get paragraphs of two or three sentences.
const LAYOUT = {
  "first-track#start-a-project": "s2 s1 fig:new-project",
  "first-track#place-gates": "s2 s1 s2",
  "first-track#close-a-lap": "s2 s1 s1 s1 fig:lap-2d p2",
  "first-track#preview-and-save": "s2 s1 fig:first-lap p1 p2",
  "studio#split-the-canvas": "p2 p2 fig:split p2",
  "save-and-restore#autosave-on-this-device": "p2 fig:projects p2",
  "save-and-restore#save-a-snapshot": "p2 t1",
  "venue#scenes-and-saved-locations": "p2 fig:hall p2 p2",
  "obstacles#search-the-catalog": "p2 fig:catalog p2",
  "obstacles#place-and-rotate": "p4 t1",
  "race-line#review-passages": "fig:review-route p3 p2 p3",
  "edit-race-line#shape-a-bend": "p1 t2 p2",
  "edit-race-line#change-height": "fig:height",
  "edit-race-line#check-clearance": "p2 drawing p1 t2",
  "track-check#open-track-check": "p2 fig:phone-check p3",
  "video#fly-in-fpv": "p2 fig:fpv p2 p2",
  "race-pack#export-the-pdf": "p1 fig:race-pack p2 p2",
  "share#embed-a-track": "fig:embed",
};

// Studio labels that are set in bold inside each guide.
const LABELS = {
  "first-track": [
    "Start designing",
    "Project File",
    "New project",
    "Indoor hall",
    "Create project",
    "Catalog",
    "Race Line",
    "Snap",
    "Close loop",
    "Race timing",
    "FPV",
    "Track Check",
    "Project → Inventory",
    "Projects",
  ],
  studio: [
    "Inspect",
    "Project holds",
    "Race Line",
    "Pan",
    "Fit course",
    "Focus item",
    "Settings",
    "View for",
  ],
  "save-and-restore": [
    "On this device",
    "Projects → Snapshots",
    "Under Snapshots",
    "Restore",
    "Export → Project File",
    "Import",
    "Back up current project first",
  ],
  venue: [
    "Metric",
    "Imperial",
    "Settings",
    "New project",
    "Indoor hall",
    "Outdoor field",
    "Custom",
    "Tiny Whoop gym",
    "Map reference",
    "Add map",
    "Save map",
    "Project → Field",
    "Hall",
    "Grid",
    "Daylight",
    "Sports hall",
    "Planning grid",
    "Sportpaleis Alkmaar",
  ],
  obstacles: ["Catalog", "Gym equipment", "Appearance → Artwork"],
  layout: [
    "Multi-select",
    "Arrange",
    "Inventory",
    "Layout",
    "Route numbering",
    "Save section",
    "Save preset",
    "Duplicate instead",
  ],
  "race-line": [
    "Race Line",
    "Snap",
    "Suggest a new route",
    "Discard",
    "Use route",
    "Use",
    "Set as start/finish",
    "Restore dotted start line",
    "Finish",
    "Close loop",
  ],
  "edit-race-line": [
    "Race Line → Hall",
    "On this route",
    "Layout → Elevation details",
    "Project → Field",
    "Inspect → Check",
    "All checks",
  ],
  "track-check": [
    "Inspect → Check",
    "Check settings",
    "Give room",
    "Not on route",
    "Restore",
    "Update stock",
    "All checks",
    "FPV",
  ],
  video: [
    "FPV",
    "Cinematic race",
    "Back to director",
    "Settings",
    "Export video",
    "Seamless",
  ],
  "race-pack": [
    "Project → Inventory",
    "Track Check",
    "Setup sequence",
    "Export → Race Pack",
    "Image",
    "Vector",
    "Project File",
    "Viewer Snapshot",
    "Cinematic FPV",
    "3D Render → Transparent background → Entire track",
    "Current 3D view",
    "Entire track",
  ],
  share: [
    "Share → Link",
    "Copy link",
    "Track info",
    "Project File",
    "Embed",
    "Copy code",
    "Projects → Shares",
    "Export → Viewer Snapshot",
  ],
  "cloud-projects": [
    "On this device",
    "Sync to account",
    "Retry sync",
    "This device version",
    "Account version",
    "Use account version",
    "Keep this device version",
    "Cloud projects",
    "Archive project",
  ],
  teams: [
    "Teams",
    "Invite member",
    "Viewer",
    "Editor",
    "Move to team",
    "Edit project",
    "Finish editing",
    "Transfer ownership",
    "Ownership recovery",
  ],
  "connected-apps": ["Cloud projects", "Connected apps", "Disconnect for"],
};
// "Label word" pairs above pin a common word to one spot. Only the first part turns bold.
const PINNED = {
  "Project holds": "Project",
  "View for": "View",
  "Under Snapshots": "Snapshots",
  "Duplicate instead": "Duplicate",
  "Disconnect for": "Disconnect",
};

// Words people type that the text itself does not contain, tied to the section that answers them.
const HINTS = {
  "save-and-restore#restore-a-version": "lost project",
  "venue#ceiling-height": "ceiling",
  "edit-race-line#check-clearance": "ceiling headroom",
  "share#embed-a-track": "copy iframe",
  "track-check#open-track-check": "warning preflight",
};
const FIRST = { ceiling: "edit-race-line#check-clearance" };

const escapeHtml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
function bold(slug, text) {
  const labels = [...LABELS[slug]]
    .sort((a, b) => b.length - a.length)
    .map((label) => label.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&"));
  return escapeHtml(text).replace(
    new RegExp(`(?<!\\w)(?<!→ )(${labels.join("|")})(?!\\w)`, "g"),
    (match) => {
      const label = PINNED[match];
      return label
        ? match.replace(label, `<b>${label}</b>`)
        : `<b>${match}</b>`;
    }
  );
}
const sentences = (text) => text.split(/(?<=[.?!”]) (?=[A-Z“])/);

function blocksFor(slug, id, section) {
  const blocks = [];
  const parts = section.body ? sentences(section.body) : [];
  if (section.steps)
    blocks.push(["steps", section.steps.map((step) => bold(slug, step))]);
  let layout = LAYOUT[`${slug}#${id}`];
  if (!layout) {
    const rows = Math.ceil(parts.length / 3);
    layout = Array.from(
      { length: rows },
      (_, i) => `p${Math.ceil((parts.length - i) / rows)}`
    ).join(" ");
  }
  for (const token of layout.split(" ").filter(Boolean)) {
    if (token.startsWith("fig:")) blocks.push(["figure", token.slice(4)]);
    else if (token === "drawing") blocks.push(["clearance"]);
    else {
      const html = bold(
        slug,
        parts.splice(0, Number(token.slice(1))).join(" ")
      );
      const last = blocks.at(-1);
      if (token[0] === "s" && last?.[0] === "steps") last[1].push(html);
      else
        blocks.push(
          token[0] === "s"
            ? ["steps", [html]]
            : [token[0] === "t" ? "phone" : "p", html]
        );
    }
  }
  if (parts.length) blocks.push(["p", bold(slug, parts.join(" "))]);
  if (section.warning) blocks.push(["warning", bold(slug, section.warning)]);
  if (section.tip) blocks.push(["note", bold(slug, section.tip)]);
  const action = window.SOURCE.manifest[slug].links?.[id];
  if (action) blocks.push(["action", action]);
  return blocks;
}

window.GUIDES = Object.entries(window.SOURCE.manifest).map(([slug, meta]) => {
  const article = window.SOURCE.articles[slug];
  return {
    slug,
    group: meta.group,
    related: meta.related,
    nav: article.nav,
    title: article.title,
    lead: article.intro,
    aliases: article.aliases.replaceAll(",", ""),
    outcome: OUTCOMES[slug],
    sections: meta.sections.map((id) => ({
      id,
      title: article.sections[id].heading,
      alias: HINTS[`${slug}#${id}`],
      top: Object.keys(FIRST).find((word) => FIRST[word] === `${slug}#${id}`),
      blocks: blocksFor(slug, id, article.sections[id]),
    })),
  };
});

// German is only here to test long labels and the English fallback notice.
window.GERMAN = {
  "Search guides": "Anleitungen durchsuchen",
  "Open Studio": "Studio öffnen",
  "On this page": "Auf dieser Seite",
  "All guides": "Alle Anleitungen",
  Guides: "Anleitungen",
  Developers: "Entwickler",
  Previous: "Zurück",
  Next: "Weiter",
  "Related guides": "Verwandte Anleitungen",
  "g-get-started": "Erste Schritte",
  "g-design-the-course": "Strecke entwerfen",
  "g-plan-and-check": "Planen und prüfen",
  "g-preview-and-share": "Vorschau und Freigabe",
  "g-work-together": "Zusammenarbeiten",
  "first-track": "Deine erste Strecke bauen",
  studio: "In Studio zurechtfinden",
  "save-and-restore": "Projekte speichern und wiederherstellen",
  venue: "Veranstaltungsort einrichten",
  obstacles: "Hindernisse platzieren und anpassen",
  layout: "Layout übersichtlich halten",
  "race-line": "Eine Race Line zeichnen",
  "edit-race-line": "Kurven und Flughöhen bearbeiten",
  "track-check": "Strecke vor dem Rennen überprüfen",
  video: "Rennvideo exportieren",
  "race-pack": "Race Pack für die Crew vorbereiten",
  share: "Strecke für Piloten freigeben",
  "cloud-projects": "Cloud-Projekte verwalten",
  teams: "Im Team arbeiten",
  "connected-apps": "KI-Assistenten verbinden",
};
