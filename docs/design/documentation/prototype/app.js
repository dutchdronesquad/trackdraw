/* Prototype behavior: routes, search, menu, contents, image zoom, theme and language. No dependencies. */
(() => {
  const { GROUPS, GUIDES, FIGURES, ICONS, GERMAN } = window;
  const DEVELOPERS = "https://viewer.trackdraw.app/develop"; // becomes https://developers.trackdraw.app/ once live
  const app = document.getElementById("app");
  const bySlug = Object.fromEntries(GUIDES.map((g) => [g.slug, g]));
  const store = {
    get: (k) => {
      try {
        return localStorage.getItem(k);
      } catch {
        return null;
      }
    },
    set: (k, v) => {
      try {
        localStorage.setItem(k, v);
      } catch {}
    },
  };
  const state = {
    theme:
      store.get("docs-theme") ||
      (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"),
    lang: "en",
    overlay: null,
    q: "",
    sel: 0,
    langOpen: false,
  };
  const esc = (s) =>
    String(s).replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]
    );
  const icon = (n) =>
    `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
  const t = (key, fallback = key) =>
    (state.lang === "de" && GERMAN[key]) || fallback;
  const nav = (g) => t(g.slug, g.nav);
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const href = (slug, id) =>
    `#/docs${slug ? "/" + slug : ""}${id ? "#" + id : ""}`;
  const studio = (cls, short) =>
    `<a class="${cls}" href="https://trackdraw.app/studio" target="trackdraw-studio">${short ? `<span class="only-phone">Studio</span><span class="not-phone">${t("Open Studio")}</span>` : t("Open Studio")}${icon("arrow-right")}</a>`;
  const dev = (cls) =>
    `<a class="${cls}" href="${DEVELOPERS}" target="_blank" rel="noreferrer">${t("Developers")}${icon("arrow-up-right")}<span class="sr"> (opens in a new tab)</span></a>`;
  const themeBtn = () =>
    `<button class="icon-btn theme-btn" data-act="theme" aria-label="${state.theme === "dark" ? "Use light theme" : "Use dark theme"}">${icon(state.theme === "dark" ? "sun" : "moon")}</button>`;

  function route() {
    const m = (state.path || location.hash).match(
      /^#\/docs(?:\/([^#]*))?(?:#(.+))?$/
    );
    if (!m || !m[1]) return { page: "home" };
    const slug = decodeURIComponent(m[1]).replace(/\/$/, "");
    return bySlug[slug]
      ? { page: "guide", slug, id: m[2] }
      : { page: "missing", slug };
  }

  const header = () => `<header class="top"><div class="top-in">
    <div class="brand"><a href="https://trackdraw.app/" aria-label="TrackDraw home"><img class="only-light" src="img/trackdraw-logo-color-lightbg.svg" alt="" width="144" height="34"><img class="only-dark" src="img/trackdraw-logo-color-darkbg.svg" alt="" width="144" height="34"></a><a class="brand-guides" href="${href()}">${t("Guides")}</a></div>
    <button class="search-btn" data-act="search" aria-label="${t("Search guides")}">${icon("search")}<span>${t("Search guides")}</span><kbd>${mac ? "⌘ K" : "Ctrl K"}</kbd></button>
    ${dev("top-link")}
    <div class="lang-wrap" style="position:relative"><button class="lang" data-act="lang" aria-haspopup="menu" aria-expanded="${state.langOpen}" aria-label="Language: ${state.lang === "de" ? "Deutsch" : "English"}">${icon("languages")}${state.lang.toUpperCase()}</button>${state.langOpen ? langMenu() : ""}</div>
    ${themeBtn()}
    ${studio("pill", true)}
    <button class="icon-btn menu-btn" data-act="menu" aria-label="Open menu">${icon("menu")}</button>
  </div></header>`;
  const langMenu = () =>
    `<div class="pop" role="menu">${[
      ["en", "English"],
      ["de", "Deutsch"],
    ]
      .map(
        ([k, l]) =>
          `<button role="menuitemradio" aria-checked="${state.lang === k}" data-lang="${k}">${l}</button>`
      )
      .join("")}</div>`;
  // The footer of the public site, with Guides and Developers added to Product.
  const REPO = "https://github.com/dutchdronesquad/trackdraw";
  const FOOTER = [
    [
      "Product",
      [
        ["pencil", "Open Studio", "https://trackdraw.app/studio"],
        ["book-open", "Guides", "#/docs"],
        ["palette", "Artwork designer", "https://designer.trackdraw.app"],
        ["code-xml", "Developers", DEVELOPERS],
        ["scroll-text", "Release notes", REPO + "/releases"],
        ["bug", "Report an issue", REPO + "/issues"],
      ],
    ],
    [
      "Legal",
      [
        ["shield-check", "Privacy Policy", "https://trackdraw.app/privacy"],
        ["file-text", "Terms of Service", "https://trackdraw.app/terms"],
      ],
    ],
    [
      "Community",
      [
        ["mail", "Contact", "https://trackdraw.app/contact"],
        ["github", "GitHub", REPO],
        [
          "languages",
          "Help translate",
          "https://crowdin.com/project/trackdraw",
        ],
        ["facebook", "Facebook", "https://www.facebook.com/trackdraw"],
        ["instagram", "Instagram", "https://www.instagram.com/trackdraw.app/"],
      ],
    ],
    [
      "Support",
      [
        [
          "heart",
          "GitHub Sponsors",
          "https://github.com/sponsors/klaasnicolaas",
        ],
        ["coffee", "Ko-fi", "https://ko-fi.com/klaasnicolaas"],
      ],
    ],
  ];
  const logo = (kind) =>
    `<img class="only-light" src="img/trackdraw-logo-${kind}-lightbg.svg" alt="TrackDraw" width="144" height="34"><img class="only-dark" src="img/trackdraw-logo-${kind}-darkbg.svg" alt="TrackDraw" width="144" height="34">`;
  const footer =
    () => `<footer class="foot"><div class="foot-in"><div class="foot-top"><div class="foot-brand">${logo("mono")}<p>Browser-based track designer for FPV race directors. Draw to scale, preview in 3D, share a read-only link, and keep quick edits moving on mobile.</p></div>
    <div class="foot-cols">${FOOTER.map(([title, links]) => `<div><h3>${title}</h3><ul>${links.map(([i, label, url]) => `<li><a href="${url}"${url.startsWith("#") || url.startsWith("https://trackdraw.app") ? "" : ' target="_blank" rel="noreferrer"'}>${icon(i)}${label}</a></li>`).join("")}</ul></div>`).join("")}</div></div>
    <div class="foot-end"><p>© 2026 Dutch Drone Squad. Open source project.</p><p>Made with ${icon("heart")} for the FPV community</p></div></div></footer>`;

  const home = () => `<main id="content">
    <div class="hero"><div class="hero-in"><div class="hero-copy"><h1>TrackDraw <span>guides</span></h1><p class="lead">Design your first track, check a Race Line or get a plan ready for your crew.</p>
        <button class="hero-search" data-act="search">${icon("search")}<span>${t("Search guides")}</span><kbd>/</kbd></button>
        <div class="hero-actions"><a class="pill" href="${href("first-track")}">${nav(bySlug["first-track"])}</a>${studio("pill quiet")}</div></div>
      <div class="hero-shot"><img src="img/hall.webp" alt="Friday practice in a sports hall, with the Race Line below the 5.5 m ceiling." width="2000" height="1250"></div></div></div>
    <nav class="quick" aria-label="Popular guides"><div class="quick-in">${["track-check", "video", "share"].map((s) => `<a href="${href(s)}">${nav(bySlug[s])}${icon("arrow-right")}</a>`).join("")}</div></nav>
    <div class="groups">${GROUPS.map(
      (g) =>
        `<section class="group" aria-labelledby="g-${g.id}"><div class="group-head"><span class="tile ${g.tone}">${icon(g.icon)}</span><h2 id="g-${g.id}">${t("g-" + g.id, g.title)}</h2><p>${g.intro}</p></div><div class="cards">${GUIDES.filter(
          (x) => x.group === g.id
        )
          .map(
            (x) =>
              `<a href="${href(x.slug)}"><b>${nav(x)}</b><span>${x.outcome}</span></a>`
          )
          .join("")}</div></section>`
    ).join("")}</div>
  </main>`;

  const src = (f, base) =>
    f.themed
      ? ["light", "dark"]
          .map(
            (m) =>
              `<img class="only-${m}" src="img/${base}-${m}.webp" alt="ALT" width="W" height="H" loading="lazy">`
          )
          .join("")
      : `<img src="img/${base}.webp" alt="ALT" width="W" height="H" loading="lazy">`;
  const img = (f, base, w = f.w, h = f.h, alt = f.alt) =>
    src(f, base)
      .replaceAll("ALT", esc(alt))
      .replaceAll('"W"', `"${w}"`)
      .replaceAll('"H"', `"${h}"`);
  const marks = (list) =>
    (list || [])
      .map(
        ([m, x, y]) =>
          `<span class="mark" style="left:${x}%;top:${y}%">${m}</span>`
      )
      .join("");
  function figure(id) {
    const f = FIGURES[id],
      base = f.base || id;
    const button = (alt, inner, key) =>
      `<button class="fig-img" data-zoom="${id}" data-key="${key}" aria-label="Enlarge image: ${esc(alt)}">${inner}<span class="zoom-hint${f.hint ? " " + f.hint : ""}">${icon("maximize-2")}</span></button>`;
    const frame = (cls, alt, inner, key, m, width) =>
      `<div class="fig-frame ${cls}"${width ? ` style="max-width:${width}px"` : ""}>${button(alt, inner, key)}${marks(m)}</div>`;
    let body;
    if (f.pair)
      body = `<div class="pair">${button(f.alt, img(f, base), base)}${button(f.pairAlt, img(f, f.pair, f.w, f.h, f.pairAlt), f.pair)}</div>`;
    else
      body =
        frame(
          f.phone ? "wide-src" : "",
          f.alt,
          img(f, base),
          base,
          f.marks,
          f.width
        ) +
        (f.phone || [])
          .map((x) =>
            frame("phone-src", f.alt, img(f, x.base, x.w, x.h), x.base, x.marks)
          )
          .join("");
    const legend = f.legend
      ? `<ul class="legend">${f.legend.map(([m, l]) => `<li><span class="mark">${m}</span><span>${l}</span></li>`).join("")}</ul>`
      : "";
    return `<figure class="fig">${body}${legend}${f.caption ? `<figcaption>${f.caption}</figcaption>` : ""}</figure>`;
  }
  // Section drawing: heights are to scale, 34 px per metre.
  const drawing = (cls, W, k) => {
    const x = (v) => +(44 + (v - 64) * k).toFixed(1),
      at = (v) => (cls === "wide-src" ? v : x(v)),
      L = cls === "wide-src" ? 64 : 44,
      id = "rl-" + cls;
    const curve = [
      [150, 192],
      [176, 172],
      [236, 164],
      [300, 155],
      [314, 34.2],
      [372, 34.2],
      [430, 34.2],
      [446, 196],
      [520, 196],
      [590, 196],
      [640, 192],
      [704, 192],
    ].map(([a, b]) => `${at(a)} ${b}`);
    return `<svg class="clear ${cls}" viewBox="0 0 ${W} 222" role="img" aria-label="Side view. The ceiling is at 5.5 m. The warning zone starts at 5 m. The line peaks at 5.2 m, so 0.3 m remains.">
    <defs><linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#3b82f6"></stop><stop offset=".5" stop-color="#8b5cf6"></stop><stop offset="1" stop-color="#f97316"></stop></linearGradient></defs>
    <rect class="zone" x="${L}" y="24" width="${W - L}" height="17"></rect><path d="M${L} 24H${W}" stroke="currentColor" stroke-width="2"></path><path d="M${L} 211H${W}" stroke="currentColor" stroke-opacity=".35"></path>
    <path d="M${L} 192C${curve.slice(0, 3).join(" ")}C${curve.slice(3, 6).join(" ")}C${curve.slice(6, 9).join(" ")}C${curve.slice(9).join(" ")}" fill="none" stroke="url(#${id})" stroke-width="4" stroke-linecap="round"></path>
    <rect x="${at(236) - 10}" y="150" width="20" height="24" fill="none" stroke="#3b82f6" stroke-width="4"></rect><path d="M${at(236)} 176V211" stroke="#3b82f6" stroke-width="2"></path>
    <circle cx="${at(372)}" cy="34.2" r="5.5" fill="#fff" stroke="#c2410c" stroke-width="3"></circle>
    <text x="${L - 8}" y="28" text-anchor="end">5.5 m</text><text x="${L - 8}" y="47" text-anchor="end" class="dim">5 m</text><text x="${L - 8}" y="215" text-anchor="end" class="dim">0 m</text>
    <text x="${L + 10}" y="16">Ceiling</text><text x="${L + 10}" y="58" class="zt">Warning zone${cls === "wide-src" ? ", 0.5 m" : ""}</text><text x="${at(372) + (cls === "wide-src" ? 78 : 44)}" y="58" class="gap">0.3 m free</text><text x="${at(372) + (cls === "wide-src" ? 78 : 44)}" y="76" class="dim">${cls === "wide-src" ? "Highest point 5.2 m" : "Peak 5.2 m"}</text><text x="${at(236) + 18}" y="204" class="dim">Gate</text></svg>`;
  };
  const clearance = () =>
    drawing("wide-src", 704, 1) + drawing("phone-src", 350, 0.478);
  const outside = (label, url) =>
    `<a class="pill quiet" href="${url}" target="_blank" rel="noreferrer">${label}${icon("arrow-up-right")}<span class="sr"> (opens in a new tab)</span></a>`;
  const ACTIONS = {
    studio: () => studio("pill"),
    developers: () => dev("pill quiet"),
    assistantSetup: () =>
      outside(
        "Assistant setup",
        "https://github.com/dutchdronesquad/trackdraw/blob/main/docs/mcp.md#quick-start"
      ),
    connections: () =>
      outside("Connected apps", "https://trackdraw.app/mcp/connections"),
  };
  const block = ([type, a]) =>
    ({
      p: () => `<p>${a}</p>`,
      steps: () =>
        `<ol class="steps">${a.map((s, i) => `<li><span class="n" aria-hidden="true">${i + 1}</span><div>${s}</div></li>`).join("")}</ol>`,
      figure: () => figure(a),
      warning: () =>
        `<div class="warning" role="note"><span class="sr">Warning</span>${icon("triangle-alert")}<p>${a}</p></div>`,
      note: () =>
        `<div class="note" role="note">${icon("info")}<p>${a}</p></div>`,
      phone: () =>
        `<div class="note phone">${icon("smartphone")}<p>${a}</p></div>`,
      action: () => `<p class="action">${ACTIONS[a]()}</p>`,
      clearance,
    })[type]();

  const navGroups = (cur) =>
    GROUPS.map(
      (g) =>
        `<h2>${t("g-" + g.id, g.title)}</h2><ul>${GUIDES.filter(
          (x) => x.group === g.id
        )
          .map((x) => link(x, cur))
          .join("")}</ul>`
    ).join("");
  const link = (x, cur) =>
    `<li><a class="nav-link" lang="${state.lang}" href="${href(x.slug)}"${x.slug === cur ? ' aria-current="page"' : ""}>${nav(x)}</a></li>`;
  const tocItems = (g, cur) =>
    g.sections
      .map(
        (s) =>
          `<li><a href="${href(g.slug, s.id)}" data-toc="${s.id}"${s.id === cur ? ' aria-current="true"' : ""}>${s.title}</a></li>`
      )
      .join("");

  function guide(slug, active) {
    const g = bySlug[slug],
      i = GUIDES.indexOf(g),
      prev = GUIDES[i - 1],
      next = GUIDES[i + 1],
      group = GROUPS.find((x) => x.id === g.group);
    const cur = active || g.sections[0].id,
      curTitle = g.sections.find((s) => s.id === cur)?.title;
    return `<div class="shell"><nav class="side" aria-label="${t("All guides")}">${navGroups(slug)}</nav>
      <main class="main" id="content"><details class="toc-bar"><summary>${icon("list")}<span>${t("On this page")}</span><b data-toc-now>${curTitle}</b>${icon("chevron-down")}</summary><ul>${tocItems(g, cur)}</ul></details>
      <article class="prose" lang="en">${state.lang !== "en" ? `<p class="fallback" lang="de">${icon("languages")}Diese Anleitung ist noch nicht auf Deutsch verfügbar. Du liest die englische Version.</p>` : ""}
        <div class="crumb"><a href="${href()}">${t("Guides")}</a><span aria-hidden="true">/</span><span>${t("g-" + group.id, group.title)}</span></div>
        <h1 tabindex="-1">${g.title}</h1><p class="lead">${g.lead}</p>
        ${g.sections.map((s) => `<section id="${s.id}"><h2 tabindex="-1"><a href="${href(slug, s.id)}">${s.title}</a></h2>${s.blocks.map(block).join("")}</section>`).join("")}
        <div class="after"><div class="related"><h2>${t("Related guides")}</h2><ul>${g.related.map((r) => `<li><a href="${href(r)}">${nav(bySlug[r])}</a></li>`).join("")}</ul></div>
        <nav class="pn" aria-label="${t("Previous")} / ${t("Next")}">${prev ? `<a href="${href(prev.slug)}"><span>${icon("arrow-left")}${t("Previous")}</span>${nav(prev)}</a>` : ""}${next ? `<a class="next" href="${href(next.slug)}"><span>${t("Next")}${icon("arrow-right")}</span>${nav(next)}</a>` : ""}</nav></div>
      </article></main>
      <nav class="toc" aria-label="${t("On this page")}"><h2>${t("On this page")}</h2><ul>${tocItems(g, cur)}</ul></nav></div>`;
  }
  const missing = (
    slug
  ) => `<main class="missing" id="content"><h1 tabindex="-1">Guide not found</h1><p>There is no guide at <span class="path">/docs/${esc(slug)}</span>. It may have a new name.</p>
    <button class="big-search" data-act="search">${icon("search")}${t("Search guides")}</button><div class="row"><a class="pill" href="${href()}">${t("All guides")}</a>${studio("pill quiet")}</div>
    <h2>Often opened</h2><ul>${["first-track", "track-check", "share"].map((s) => `<li><a href="${href(s)}">${nav(bySlug[s])}${icon("arrow-right")}</a></li>`).join("")}</ul></main>`;

  // Search: title and section matches rank above body text.
  const plain = (h) => h.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");
  const INDEX = GUIDES.flatMap((g) =>
    g.sections.map((s) => ({
      g,
      s,
      head: s.title.toLowerCase(),
      alias: (s.alias || "").toLowerCase(),
      galias: (g.aliases + " " + g.outcome).toLowerCase(),
      text: plain(
        s.blocks
          .map(([k, a]) =>
            ["figure", "clearance", "action"].includes(k)
              ? ""
              : Array.isArray(a)
                ? a.join(" ")
                : a
          )
          .join(" ")
      ),
    }))
  );
  function find(q) {
    const words = q
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 1);
    if (!words.length) return [];
    const starts = (text, w) =>
      (" " + text.toLowerCase())
        .split(/[^\p{L}\p{N}]+/u)
        .some((x) => x.startsWith(w));
    const hits = [];
    for (const g of GUIDES) {
      const rows = INDEX.filter((r) => r.g === g)
        .map((r) => {
          let score = 0;
          let inSection = false;
          for (const w of words) {
            const section =
              (r.s.top === w ? 40 : 0) +
              (starts(r.alias, w) ? 14 : 0) +
              (starts(r.head, w) ? 12 : 0) +
              (starts(r.text, w) ? 2 : 0);
            const guide =
              (starts(r.g.nav, w) ? 8 : 0) + (starts(r.galias, w) ? 4 : 0);
            if (!section && !guide) return null;
            if (section) inSection = true;
            score += section + guide;
          }
          return { ...r, score, inSection };
        })
        .filter(Boolean)
        .sort((a, b) => b.score - a.score);
      // A guide that only matches by name or alias gets one row, its first section.
      const sections = rows.filter((r) => r.inSection);
      hits.push(...(sections.length ? sections.slice(0, 2) : rows.slice(0, 1)));
    }
    return hits.sort((a, b) => b.score - a.score).slice(0, 7);
  }
  const highlight = (s, q) => {
    const words = q
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 1)
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    return words.length
      ? esc(s).replace(
          new RegExp(`(${words.join("|")})`, "gi"),
          "<mark>$1</mark>"
        )
      : esc(s);
  };
  function snippet(r, q) {
    const w = q
      .toLowerCase()
      .split(/\s+/)
      .find((x) => x.length > 1 && r.text.toLowerCase().includes(x));
    const parts = r.text.split(/(?<=[.?!”]) (?=[A-Z“])/);
    const long = parts.reduce(
      (out, p) =>
        out.length && out.at(-1).length < 40
          ? [...out.slice(0, -1), out.at(-1) + " " + p]
          : [...out, p],
      []
    );
    return (
      long.find((p) => w && p.toLowerCase().includes(w)) || long[0]
    ).trim();
  }
  function results() {
    const q = state.q;
    const row = (h, i, main, sub) =>
      `<a class="hit" role="option" id="hit-${i}" tabindex="-1" aria-selected="${i === state.sel}" href="${h}" data-hit="${i}"><b>${main}</b>${icon("corner-down-left")}${sub ? `<span>${sub}</span>` : ""}</a>`;
    if (q.trim().length < 2)
      return `<h2>Often opened</h2>${["first-track", "track-check", "video", "share", "save-and-restore"].map((s, i) => row(href(s), i, nav(bySlug[s]), bySlug[s].outcome)).join("")}`;
    const r = find(q);
    if (!r.length)
      return `<div class="none"><h2>No guides found</h2><p>Try a shorter phrase or browse all guides.</p><div><button class="pill quiet" data-act="clear">Clear search</button><a class="pill" href="${href()}" data-browse>Browse guides</a></div></div>`;
    return r
      .map((x, i) =>
        row(
          href(x.g.slug, x.s.id),
          i,
          `${highlight(nav(x.g), q)} <i>›</i> ${highlight(x.s.title, q)}`,
          highlight(snippet(x, q), q)
        )
      )
      .join("");
  }
  const status = () =>
    state.q.trim().length < 2
      ? ""
      : ((n) => (n ? `${n} result${n === 1 ? "" : "s"}` : "No guides found"))(
          find(state.q).length
        );
  const search =
    () => `<div class="veil" data-act="close"></div><div class="search" role="dialog" aria-modal="true" aria-label="${t("Search guides")}">
    <div class="search-head">${icon("search")}<input type="search" role="combobox" aria-expanded="true" aria-controls="hits" aria-activedescendant="hit-${state.sel}" aria-label="${t("Search guides")}" placeholder="${t("Search guides")}" autocomplete="off" spellcheck="false" enterkeyhint="go" value="${esc(state.q)}"><button class="icon-btn" style="width:44px;height:44px" data-act="close" aria-label="Close search">${icon("x")}</button></div>
    <div class="results" id="hits" role="listbox" aria-label="Results">${results()}</div><p class="sr" role="status">${status()}</p>
    <div class="search-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> to move</span><span><kbd>Enter</kbd> to open</span><span><kbd>Esc</kbd> to close</span></div></div>`;
  function menu() {
    const r = route(),
      cur = r.slug,
      open = bySlug[cur]?.group || "get-started";
    return `<div class="veil" data-act="close"></div><div class="drawer" role="dialog" aria-modal="true" aria-label="${t("All guides")}"><div class="drawer-head">${t("Guides")}<button class="icon-btn" data-act="close" aria-label="Close menu">${icon("x")}</button></div>
      <nav class="drawer-body"><a class="all" href="${href()}">${t("All guides")}</a>${GROUPS.map(
        (g) =>
          `<details${g.id === open ? " open" : ""}><summary>${t("g-" + g.id, g.title)}${icon("chevron-down")}</summary><ul>${GUIDES.filter(
            (x) => x.group === g.id
          )
            .map((x) => link(x, cur))
            .join("")}</ul></details>`
      ).join("")}</nav>
      <div class="drawer-foot"><div class="row">${dev("")}</div><div class="row"><button class="lang" style="padding:0" data-act="lang-next">${icon("languages")}${state.lang === "de" ? "Deutsch" : "English"}</button>${themeBtn()}</div>${studio("pill")}</div></div>`;
  }
  function zoom() {
    const f = FIGURES[state.zoom.id],
      docs = app.firstElementChild,
      W = docs.clientWidth,
      part = (f.phone || []).find((x) => x.base === state.zoom.key);
    const shot = part || {
      base: state.zoom.key,
      w: f.w,
      h: f.h,
      marks: f.marks,
    };
    const fit = Math.min(
      (W - 48) / shot.w,
      (docs.clientHeight - 84) / shot.h,
      1.6
    );
    const width = Math.round(
      W < 768 && shot.w > shot.h
        ? Math.max(W * 1.7, 640)
        : W < 768
          ? W
          : shot.w * fit
    );
    return `<div class="zoom" role="dialog" aria-modal="true" aria-label="Enlarged image"><div class="zoom-head"><span>${
      f.legend
        ? f.legend
            .filter(([m]) => shot.marks.some((x) => x[0] === m))
            .map(([m, l]) => `${m}: ${plain(l)}`)
            .join(" · ")
        : plain(f.caption || f.alt)
    }</span><button class="icon-btn" data-act="close" aria-label="Close image">${icon("x")}</button></div>
      <div class="zoom-body" data-act="close" tabindex="0"><div style="width:${width}px">${img(f, shot.base, shot.w, shot.h).replaceAll("<img ", '<img style="width:100%" ')}${marks(shot.marks)}</div></div></div>`;
  }

  const overlay = () => ({ search, menu, zoom })[state.overlay]?.() || "";
  let scroller, returnTo;
  function render({ keep } = {}) {
    const r = route(),
      top = keep ? scroller?.scrollTop : 0;
    const page =
      r.page === "home"
        ? home()
        : r.page === "guide"
          ? guide(r.slug, r.id)
          : missing(r.slug);
    app.innerHTML = `<div class="docs${state.theme === "dark" ? " dark" : ""}"><a class="skip" href="#content" data-act="skip">Skip to content</a><div class="scroll">${header()}${page}${footer()}</div><div class="overlay">${overlay()}</div></div>`;
    document.documentElement.lang = state.lang;
    document.title =
      (r.page === "guide"
        ? bySlug[r.slug].nav + " · "
        : r.page === "missing"
          ? "Guide not found · "
          : "") + "TrackDraw guides";
    scroller = app.querySelector(".scroll");
    scroller.addEventListener("scroll", spy, { passive: true });
    app
      .querySelector(".docs")
      .style.setProperty("--vh", app.clientHeight + "px");
    if (keep) scroller.scrollTop = top;
  }
  function paintOverlay() {
    app.querySelector(".overlay").innerHTML = overlay();
    scroller.inert = !!state.overlay;
    const first = app.querySelector(
      ".overlay input, .overlay .drawer-head button, .overlay .zoom-head button"
    );
    if (first) {
      first.focus();
      if (first.value)
        first.setSelectionRange(first.value.length, first.value.length);
    }
  }
  function jump(id) {
    const el = id && app.querySelector("#" + CSS.escape(id));
    if (!el) return;
    scroller.scrollTop +=
      el.querySelector("h2").getBoundingClientRect().top -
      scroller.getBoundingClientRect().top -
      (app.firstElementChild.clientWidth < 1280 ? 136 : 96);
    el.classList.remove("target");
    void el.offsetWidth;
    el.classList.add("target");
    el.querySelector("h2")?.focus({ preventScroll: true });
    mark(id);
  }
  function mark(id) {
    app
      .querySelectorAll("[data-toc]")
      .forEach((a) =>
        a.dataset.toc === id
          ? a.setAttribute("aria-current", "true")
          : a.removeAttribute("aria-current")
      );
    const now = app.querySelector("[data-toc-now]"),
      hit = app.querySelector(`[data-toc="${CSS.escape(id)}"]`);
    if (now && hit) now.textContent = hit.textContent;
  }
  function spy() {
    const secs = [...app.querySelectorAll("article section")];
    if (!secs.length) return;
    const line = scroller.getBoundingClientRect().top + 160;
    let cur =
      secs.filter((s) => s.getBoundingClientRect().top <= line).pop() ||
      secs[0];
    if (
      scroller.scrollTop + scroller.clientHeight >=
      scroller.scrollHeight - 40
    ) {
      const vis = secs.filter(
        (s) =>
          s.getBoundingClientRect().top <
          scroller.getBoundingClientRect().bottom
      );
      cur = vis.find((s) => s.id === route().id) || cur;
    }
    mark(cur.id);
  }

  // History keeps the scroll position and an open search, so Back returns to the same result.
  const snap = () => ({
    top: scroller?.scrollTop || 0,
    search:
      state.overlay === "search"
        ? {
            q: state.q,
            sel: state.sel,
            top: app.querySelector(".results")?.scrollTop || 0,
          }
        : null,
  });
  function go(h) {
    const from = state.path || location.hash;
    history.replaceState({ ...snap(), path: from }, "");
    state.path = h;
    if (h !== from) history.pushState({ path: h }, "", h);
    state.overlay = null;
    state.langOpen = false;
    state.q = "";
    state.sel = 0;
    render();
    const r = route();
    if (r.id) jump(r.id);
    else app.querySelector("h1")?.focus({ preventScroll: true });
  }
  window.addEventListener("popstate", (e) => {
    const s = e.state || {};
    state.path = s.path || location.hash;
    state.overlay = s.search ? "search" : null;
    if (s.search) {
      state.q = s.search.q;
      state.sel = s.search.sel;
    }
    render();
    scroller.scrollTop = s.top || 0;
    if (s.search) {
      paintOverlay();
      app.querySelector(".results").scrollTop = s.search.top;
    } else if (s.top == null && route().id) jump(route().id);
  });
  function open(name, from) {
    returnTo = from && {
      act: from.dataset.act,
      zoom: from.dataset.zoom,
      key: from.dataset.key,
    };
    if (name === "search") {
      state.q = "";
      state.sel = 0;
    }
    state.overlay = name;
    paintOverlay();
  }
  function close() {
    state.overlay = null;
    paintOverlay();
    if (returnTo)
      app
        .querySelector(
          returnTo.zoom
            ? `[data-zoom="${returnTo.zoom}"][data-key="${returnTo.key}"]`
            : `[data-act="${returnTo.act}"]`
        )
        ?.focus({ preventScroll: true });
  }
  function setTheme() {
    state.theme = state.theme === "dark" ? "light" : "dark";
    store.set("docs-theme", state.theme);
    render({ keep: true });
    if (state.overlay) paintOverlay();
    app
      .querySelector((state.overlay ? ".overlay " : "") + ".theme-btn")
      ?.focus({ preventScroll: true });
  }

  app.addEventListener("click", (e) => {
    const a = e.target.closest("a, button, [data-act]");
    if (state.langOpen && !e.target.closest(".lang-wrap")) {
      state.langOpen = false;
      render({ keep: true });
    }
    if (!a) return;
    if (a.dataset.lang) {
      state.lang = a.dataset.lang;
      state.langOpen = false;
      return render({ keep: true });
    }
    if (a.dataset.zoom) {
      state.zoom = { id: a.dataset.zoom, key: a.dataset.key };
      return open("zoom", a);
    }
    const act = a.dataset.act;
    if (act === "skip") {
      e.preventDefault();
      const c = app.querySelector("#content");
      c.tabIndex = -1;
      return c.focus();
    }
    if (act === "search" || act === "menu") return open(act, a);
    if (act === "close") {
      if (a.classList.contains("zoom-body") && e.target.closest("img")) return;
      return close();
    }
    if (act === "theme") return setTheme();
    if (act === "lang") {
      state.langOpen = !state.langOpen;
      render({ keep: true });
      return app
        .querySelector(state.langOpen ? ".pop button" : ".lang")
        ?.focus();
    }
    if (act === "lang-next") {
      state.lang = state.lang === "en" ? "de" : "en";
      render({ keep: true });
      return paintOverlay();
    }
    if (act === "clear") {
      state.q = "";
      state.sel = 0;
      return paintOverlay();
    }
    const h = a.getAttribute("href");
    if (h?.startsWith("#/docs") && !e.metaKey && !e.ctrlKey && e.button === 0) {
      e.preventDefault();
      go(h);
    }
  });
  app.addEventListener("input", (e) => {
    if (!e.target.closest(".search")) return;
    state.q = e.target.value;
    state.sel = 0;
    app.querySelector(".results").innerHTML = results();
    app.querySelector(".search [role=status]").textContent = status();
    e.target.setAttribute("aria-activedescendant", "hit-0");
  });
  app.addEventListener("mousemove", (e) => {
    const h = e.target.closest(".hit");
    if (h && +h.dataset.hit !== state.sel) select(+h.dataset.hit, false);
  });
  function select(i, scroll = true) {
    const hits = [...app.querySelectorAll(".hit")];
    if (!hits.length) return;
    state.sel = (i + hits.length) % hits.length;
    hits.forEach((h, n) => h.setAttribute("aria-selected", n === state.sel));
    app
      .querySelector(".search input")
      .setAttribute("aria-activedescendant", "hit-" + state.sel);
    if (scroll) hits[state.sel].scrollIntoView({ block: "nearest" });
  }
  document.addEventListener("keydown", (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    if (
      (e.key === "k" && (e.metaKey || e.ctrlKey)) ||
      (e.key === "/" && !typing && !state.overlay)
    ) {
      e.preventDefault();
      return state.overlay === "search"
        ? close()
        : open("search", app.querySelector(".search-btn"));
    }
    if (e.key === "Escape") {
      if (state.overlay) return close();
      if (state.langOpen) {
        state.langOpen = false;
        render({ keep: true });
        return app.querySelector(".lang").focus();
      }
      const d = app.querySelector(".toc-bar[open]");
      if (d) {
        d.open = false;
        d.querySelector("summary").focus();
      }
      return;
    }
    if (state.overlay === "search" && typing) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        select(state.sel + 1);
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        select(state.sel - 1);
      }
      if (e.key === "Enter") {
        e.preventDefault();
        app.querySelector('.hit[aria-selected="true"]')?.click();
      }
    }
    if (e.key === "Tab" && state.overlay) {
      const f = [
        ...app.querySelectorAll(".overlay :is(a,button,input,summary)"),
      ].filter((x) => x.tabIndex >= 0 && x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) {
        e.preventDefault();
        f.at(-1).focus();
      } else if (!e.shiftKey && document.activeElement === f.at(-1)) {
        e.preventDefault();
        f[0].focus();
      }
    }
  });
  window.addEventListener("resize", () =>
    app
      .querySelector(".docs")
      ?.style.setProperty("--vh", app.clientHeight + "px")
  );
  window.PROTOTYPE = { go, setTheme, state, render, open, paintOverlay, close };
  render();
  if (route().id) requestAnimationFrame(() => jump(route().id));
})();
