# User guide sources

[English articles](../../lang/en-US/guides/) are the single source for the public guide site. The [manifest](manifest.json) lists the allowed slugs in reading order. Each slug maps to one JSON file and each section ID is a stable fragment. The public route is pending #1315. Use repository links until it ships.

For design review, start with [Build your first track](../../lang/en-US/guides/first-track.json), [Edit turns and heights](../../lang/en-US/guides/edit-race-line.json) and [Share a track](../../lang/en-US/guides/share.json). Use the headings for article navigation, render steps as an ordered list and keep warnings beside the affected action. Search uses the article text and comma-separated aliases. Group labels live in [groups.json](../../lang/en-US/guides/groups.json).

Resolve section actions separately from translated prose.

| Action         | Destination                                                                                                          |
| -------------- | -------------------------------------------------------------------------------------------------------------------- |
| studio         | [Open Studio](https://trackdraw.app/studio)                                                                          |
| developers     | [Developers](https://viewer.trackdraw.app/develop) until the move to `https://developers.trackdraw.app/` is verified |
| assistantSetup | [Assistant setup](../mcp.md#quick-start)                                                                             |
| connections    | [Connected apps](https://trackdraw.app/mcp/connections)                                                              |

Keep reference material, implementation notes and developer examples outside the guide index. The current locale loader and Crowdin workflow only cover top-level catalogs. Wire the nested guide sources and English fallback in #1315 before enabling translated guides. Run `npm run test -- tests/i18n/user-guides.test.ts` when editing the manifest or articles.
