# Documentation at trackdraw.app/docs

Approved design for #1313, to be built in #1315. The maintainer approved it on 23 December 2026. Nothing here is imported by the app.

- `prototype/`: interactive HTML and CSS. Open `prototype/index.html` in a browser, no build or server needed.
- `screens/`: exports of the main screens for phone, tablet and desktop.

The article text comes word for word from the guide sources in #1320 (`prototype/guides.js` is a copy). `prototype/content.js` only adds presentation: figures, paragraph breaks, bold Studio labels and search hints.

The bar at the bottom of the prototype switches between desktop, tablet (820 px) and phone (390 px) and jumps to the two empty states. It is a review aid, not part of the design.

## Build order

1. Merge the guide texts (#1320) and extend the sources with what the design needs, see [What the guide sources still need](#what-the-guide-sources-still-need).
2. Build the pages, navigation and search (#1315). The prototype is a reference for look and behaviour. Rebuild it with the components below instead of copying its code.
3. Replace the images marked below and add the missing ones (#1318). The current images are usable until then, except `share-embed`.
4. Add Docs to the header and footer of the other public pages when `/docs` is live (#1317).

## Pages and templates

| Template  | Route                    | Used for                                                                                       |
| --------- | ------------------------ | ---------------------------------------------------------------------------------------------- |
| Home      | `/docs`                  | Search, first track, three popular guides, all fifteen guides in five groups                   |
| Guide     | `/docs/<slug>#<section>` | All fifteen guides, in the order of the manifest. `edit-race-line` is the longest case         |
| Not found | `/docs/<anything else>`  | Status 404, shows the requested path, search, link to all guides, three popular guides, Studio |

Search and the guide menu are layers over these pages and have no route of their own.

| Screen                                         | Files in `screens/`                                                                         |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Home                                           | `desktop-home`, `tablet-home`, `phone-home`                                                 |
| Getting started guide                          | `desktop-first-track`                                                                       |
| Long guide with annotations, steps and warning | `desktop-edit-race-line`, `tablet-edit-race-line`, `phone-edit-race-line`, `phone-contents` |
| Sharing guide with embed steps and Developers  | `desktop-share`, `phone-share`                                                              |
| Search and no results                          | `desktop-search`, `desktop-search-empty`, `phone-search`, `phone-search-empty`              |
| Navigation                                     | `phone-menu`, `tablet-menu`                                                                 |
| Not found                                      | `desktop-not-found`, `phone-not-found`                                                      |

## Layout

Breakpoints match Tailwind `md` 768, `lg` 1024 and `xl` 1280. The prototype uses container queries so the widths can be previewed on one screen. Use the normal breakpoints in the app.

| Width        | Guide page                                                            | Navigation                                           |
| ------------ | --------------------------------------------------------------------- | ---------------------------------------------------- |
| 1280 and up  | Guide list 216, article 640, contents 168, gaps of 40. Container 1152 | Guide list and contents both stay in view            |
| 1024 to 1279 | Guide list 216, article up to 704, gap 40                             | Contents become an "On this page" bar above the text |
| 768 to 1023  | One column, padding 24                                                | Menu button opens a 400 px drawer on the right       |
| Below 768    | One column, padding 20                                                | Menu and search fill the screen                      |

The container is the `max-w-6xl px-6` of the public site, so logo, content and footer stay in place when a visitor moves between the site and the guides.

- The sticky public navbar and mobile menu header share a 64 px row, a bottom border and the same logo scale. Docs uses the TrackDraw mark as a home link. Desktop shows the public navigation alongside search and Studio. On smaller screens the menu separates site links from guide groups.
- Article: 640 px beside both side columns, 704 px when the contents move into the bar. Images use the full article width, tall dialogs 400 px, code dialogs 576 px.
- Home: the hero uses the column ratio of the homepage (1 to 1.45) with text and search left and a framed Studio image right. Below 768 the image follows the text. Each group is a 288 px label column with three guides beside it. Below 1024 the label sits above its guides, below 768 the guides stack.
- Sticky guide list and contents scroll on their own when they are taller than the window.
- "On this page" bar: 48 px, sticky under the header, shows the current section.

## Type, colour and spacing

Follows the public site: system font stack, weights 400, 500 and 600, tight headings.

| Style              | Desktop    | Phone      |
| ------------------ | ---------- | ---------- |
| Home title         | 58 / 1.08  | 40 / 1.04  |
| Guide title        | 36 / 1.14  | 29 / 1.18  |
| Lead               | 19 / 1.55  | 18         |
| Section heading    | 24 / 1.25  | 22         |
| Body               | 16 / 1.65  | 16 / 1.65  |
| Navigation         | 14 / 20 px | 16 / 22 px |
| Caption and legend | 14 / 20 px | 14 / 20 px |

- Colours are the existing tokens in `src/app/globals.css`: `background`, `foreground`, `muted`, `muted-foreground`, `border`, `popover`, `primary`. Copies are at the top of `prototype/docs.css`.
- Taken over from the public site: the blue pill with its soft shadow, the outline pill, the blue gradient word in the home title, the faint blue glow behind the hero, the image frame with 13 px radius from `Screenshot.module.css`, and the tinted icon tiles of the feature cards.
- Blue text, step numbers and the focus ring use `brand-primary-text`: `#156698` in light, `#63b8ea` in dark. The pill uses `brand-primary-solid`, `#1878b3`, with white text at 4.8:1. Both tokens are in `src/app/globals.css` since #1321. The `#1e93db` brand colour is for tints, glows and markers.
- New values: warning background, text and line (`--warn-*`).
- Group icons use the accents of the homepage: blue, violet, orange, green and rose.
- Space between sections 48 (40 on phones), between blocks 16, between steps 16. Radius 12 for images, warnings and previous/next, 8 for list items.
- Cards are limited to the warning and previous/next. Groups and lists are separated by space and one line.

Measured contrast, light and dark: body 19.9 and 17.4, secondary text 7.1 and 7.9, links 6.0 and 10.2, buttons 4.8, warning text 18.5 and 13.0, search field border 3.5 and 4.0.

## Components

| Part               | Reuse                                                                                 | States                                         |
| ------------------ | ------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Header             | `landing/PublicSiteHeader`, with a docs variant that has search instead of site links | Default, menu open, language menu open         |
| Theme and language | `ThemeToggle`, `LanguagePicker`                                                       | Existing                                       |
| Footer             | `landing/Footer` as it is, with Docs and Developers in Product                        | Existing                                       |
| Search             | `ui/dialog`, `ui/input`, `ui/kbd`. New result list                                    | Suggestions, results, selected, no results     |
| Guide menu         | `ui/drawer` with `MobileDrawerHeader`, `ui/collapsible` per group                     | Current group open, current guide marked       |
| Guide list         | New                                                                                   | Default, hover, current, focus                 |
| Contents           | New. Bar version uses `ui/collapsible`                                                | Current section, open, closed                  |
| Breadcrumb         | `ui/breadcrumb`. Group name is plain text, because a group has no page                | Default                                        |
| Steps              | New. Ordered list with numbers that restart per section                               | Default                                        |
| Figure             | New. `figure` with caption or legend, letter marks positioned in percentages          | Default, focus, enlarged                       |
| Enlarged image     | `ui/dialog`, full screen, dark in both themes                                         | Fits the window on desktop, scrolls on a phone |
| Warning            | New. Icon and text on a warm background, directly after the action it belongs to      | Default                                        |
| Tip and phone note | New. Icon and text without a box                                                      | Default                                        |
| Section action     | `ui/button`, outline. Studio is filled                                                | Hover, focus. External links show an arrow     |
| Icons              | `lucide-react`                                                                        |                                                |

Each image has a light and a dark capture and follows the theme. Use `loading="lazy"` with a fixed width and height so the page does not jump.

## Navigation

- Header: the logo goes to trackdraw.app, Docs goes to `/docs`, Open Studio goes to `/studio`. Developers opens in a new tab from the mobile menu, footer and relevant guides.
- Open Studio always targets the same named tab, so a reader who came from Studio returns there instead of collecting tabs. Confirm that this does not reload an open project. If it does, use a new tab.
- Section headings are links. Selecting one updates the address, so a section can be sent to someone. Opening such a link places the heading below the sticky header and marks it for two seconds.
- Back returns to the earlier scroll position. After opening a search result, Back reopens search with the same words, selection and position.
- Previous and next follow the manifest and cross group borders. Related pages come from the manifest.
- The menu opens with the group of the current guide expanded.

## Search

- Opens with `/`, `⌘K` or `Ctrl K`, or the search button. Shows five popular guides before typing.
- Results start at two characters, at most seven, at most two per guide. They link to a section and show "Guide › Section" with one matching sentence.
- Every word must match the start of a word. Order: section heading, then guide name, then aliases, then body text.
- Five hints in `content.js` cover words that people type but the text does not contain, such as "copy iframe" and "lost project". "Ceiling" puts Check clearance first, because that is the question at an event.
- Up and Down move, Enter opens, Escape closes. Selection and count are announced to screen readers.
- No results offers Clear search and Browse docs. Developer documentation is never in the index.

## Accessibility

- Focus order: skip link, header, guide list, article, contents. The "On this page" bar comes before the article on narrow screens.
- Opening a page moves focus to its title, opening a section link to that heading. Closing search, menu or image returns focus to the button that opened it. Focus stays inside an open layer.
- Focus ring: 2 px in the link blue with 2 px offset.
- Touch targets on phones and tablets are at least 44 px. The Studio button is 36 px high with an invisible 44 px target.
- Reduced motion turns off the menu slide, the fade and the heading mark. Nothing depends on motion.
- Marks A, B and C repeat in the legend as text. Every image has alt text. The clearance drawing has a full text description.

## Translations

- Labels wrap in the guide list and never truncate. The search placeholder may truncate.
- The German option in the language menu tests long labels. Tested from 320 to 1920 px without horizontal scrolling.
- A guide without a translation shows the English text with one line above it in the chosen language. Mark the article `lang="en"`.

## Images

All captures show the sample project Friday practice and are real Studio screens in light and dark.

| Image                                     | Guide                         | Status                                                                 |
| ----------------------------------------- | ----------------------------- | ---------------------------------------------------------------------- |
| `new-project`, `first-lap-2d`, `-3d`      | first-track                   | Usable                                                                 |
| `height-3d`, `height-panel`, `-scene`     | edit-race-line                | Usable. The panel and scene are the phone version                      |
| `share-embed`                             | share                         | Capture again with a real published link. The address here is a sample |
| `split-view`, `projects`, `catalog`       | studio, save, obstacles       | Usable. Catalog without MultiGP artwork                                |
| `review-route`, `phone-check`, `-finding` | race-line, track-check        | Usable                                                                 |
| `fpv`, `race-pack`, `hall`                | video, race-pack, venue, home | Usable                                                                 |

Still needed in #1318: the blue plus on a phone (edit-race-line), Track info on a shared page (share), the version choice (cloud-projects), the editing session (teams), the consent screen (connected-apps).

## What the guide sources still need

The design uses these and the sources in #1320 do not hold them yet:

1. A short outcome per guide for the home page and search suggestions. The prototype uses the outcomes from #1312.
2. A place for figures with alt text, caption, legend and marks.
3. Paragraph breaks and bold Studio labels inside `body`. Long sections read as one block without them.
4. `steps` in `first-track`. Its sentences are already instructions, so the prototype numbers them without changing a word.
5. A one-line intro per group.

## Decided and open

- Name: "Docs" in the header, footer and buttons, "TrackDraw documentation" as page title. This replaces "TrackDraw guides" and "Search guides" from #1312. A single page is called a guide in this file, not in the interface.
- Open: point Developers to `https://developers.trackdraw.app/` once that site is live. Until then it opens `https://viewer.trackdraw.app/develop`.
