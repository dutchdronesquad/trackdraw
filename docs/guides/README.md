# User guide sources

[English articles](../../lang/en-US/guides/) are the single source for the public guide site. The [manifest](manifest.json) lists the allowed slugs in reading order. Each slug maps to one JSON file and each section ID is a stable fragment. Use `/docs` for the index and `/docs/<slug>#<section>` for deep links.

For design review, start with [Build your first track](../../lang/en-US/guides/first-track.json), [Edit turns and heights](../../lang/en-US/guides/edit-race-line.json) and [Share a track](../../lang/en-US/guides/share.json). Use the headings for article navigation, render steps as an ordered list and keep warnings beside the affected action. Search uses the article text and comma-separated aliases. Group labels live in [groups.json](../../lang/en-US/guides/groups.json).

Resolve section actions separately from translated prose.

| Action         | Destination                                                                                                          |
| -------------- | -------------------------------------------------------------------------------------------------------------------- |
| studio         | [Open Studio](https://trackdraw.app/studio)                                                                          |
| developers     | [Developers](https://viewer.trackdraw.app/develop) until the move to `https://developers.trackdraw.app/` is verified |
| assistantSetup | [Assistant setup](../mcp.md#quick-start)                                                                             |
| connections    | [Connected apps](https://trackdraw.app/mcp/connections)                                                              |

Keep reference material, implementation notes and developer examples outside the guide index. Crowdin owns translated guide files. The asset sync includes only manifest entries in the guides catalog. Each incomplete article falls back to English as a whole. Use double newlines for paragraphs and **bold** markers for Studio labels. Figure positions count preceding paragraphs after any numbered steps. Keep illustrations in `public/assets/guides/`, dimensions in `src/app/docs/figures.json` and descriptions in the English landing catalog. Run `npm run test -- tests/i18n/user-guides.test.ts` when editing the manifest or articles.

See the [media inventory](media.md) for shared captures, sample data and playback checks.
