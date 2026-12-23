# AGENTS.md

## Purpose

TrackDraw is a browser-based FPV race track designer built with TanStack Start, React, Zustand, Konva, and Three.js.

Agents should optimize for product safety and clear ownership. The editor is already feature-rich, and small regressions in selection, transforms, autosave, sharing, export, mobile flows, or read-only viewing are expensive.

Use `README.md` for the product overview and `CONTRIBUTING.md` for setup, commands, runtime modes, and validation expectations. Keep this file focused on durable repo conventions for future agents.

## Product Boundaries

- Main surfaces: `/`, `/studio`, `/share/[token]`, and embed/read-only viewers.
- Core editing, autosave, import/export, and published sharing must remain usable without an account.
- Mobile is a supported product surface, not a desktop fallback.
- Shared links must stay compatible with the canonical `/share/[token]` route.
- Do not break import/export, autosave, share publish/read flows, or read-only viewing while changing editor features.

## Stack

- TanStack Start and TanStack Router, with Vite and the official Cloudflare plugin
- React 19
- TypeScript
- Tailwind CSS 4
- Zustand with zundo and Immer
- Better Auth for account, passkey, magic-link, role, and API-key flows
- Konva for the 2D editor
- Three.js with react-three-fiber for 3D preview
- Cloudflare Workers with D1 and R2

## Working Agreement

- Prefer targeted changes over architectural churn, but keep naming and file placement deliberate.
- Preserve existing visual language and interaction patterns unless the task explicitly asks for redesign.
- Do not introduce `card in card` UI patterns.
- Keep text at WCAG AA contrast: 4.5:1, or 3:1 for text from 24 px. Use `text-brand-primary-text`, `text-brand-secondary-text` and `bg-brand-primary-solid` for text and for fills behind white text; `brand-primary` and `brand-secondary` are for decoration. Do not lower `text-muted-foreground` with an opacity.
- Keep TypeScript strictness intact. Avoid `any` unless there is a clear boundary reason.
- Reuse existing helpers and types before adding parallel abstractions.
- Prefer the project's shadcn components in `src/components/ui/` for standard controls such as selects, buttons, inputs, and dialogs. Reuse the existing component before introducing a native control or custom equivalent.
- Treat `src/components/ui/*` as a design-system boundary. Do not modify shared UI primitives unless the task explicitly asks for a design-system change or there is no safer alternative.
- Be precise with filenames, imports, and symbols. Do not rename identifiers unless the change is intentional and usage has been checked.
- When fixing lint or type errors, match the exact reported file and symbol before editing.
- Do not revert unrelated dirty work. Work with existing changes unless the user explicitly asks for a revert.

## Localization And Crowdin

- English product copy in `lang/en-US/**` is the source of truth and belongs in normal feature pull requests.
- Do not edit `lang/nl-NL/**`, `lang/de-DE/**`, `lang/zh-CN/**`, or `lang/es-ES/**` in a feature pull request, even when you can generate plausible translations. Crowdin owns those target catalogs.
- Do not copy new English keys into target catalogs as placeholders. Missing target keys intentionally use the tested English runtime fallback.
- After English reaches `main`, the Crowdin workflow uploads it automatically. Crowdin may reuse previously approved perfect Translation Memory matches, while contributors create or improve the remaining translations in Crowdin; accepted target updates return through the `l10n_crowdin` localization pull request.
- Paid Crowdin AI and machine translation are disabled. Missing translations intentionally use the tested English fallback until Crowdin receives reviewed target copy.
- Normal feature work stays English-only. After its English source has reached Crowdin, a maintainer may explicitly request a separate no-cost assisted seeding round. Generate only the missing target keys in temporary files, import them into Crowdin as unapproved translations, and let Crowdin remain the only route back into Git. Never commit the temporary target files or overwrite an existing Crowdin translation.
- Human translations and corrections in Crowdin take precedence over Translation Memory suggestions. Do not overwrite them from the repository.
- Direct target-catalog edits are allowed only in a production emergency or an explicitly requested one-time reconciliation. Reconcile such changes back into Crowdin immediately instead of creating a second source of truth.
- If a working tree already contains agent-generated target translations, do not silently keep, discard, or regenerate them. Flag them for reconciliation through the same Crowdin import-and-review flow and keep subsequent feature work English-only.
- A new English key does not require target-key parity. Missing target catalog directories, namespace files, and keys use the tested English fallback; exported target catalogs must pass the normal integrity checks.
- Run `npm run i18n:check` and `npm run i18n:scan-hardcoded` when changing product copy. See `CONTRIBUTING.md` and `docs/research/in-progress/crowdin-pilot.md` for the synchronization and review workflow.

## Ownership Map

- `src/routes`: TanStack route entry points, loaders and page metadata
- `src/app`: page presentation and reusable HTTP handlers
- `src/page-loaders`: typed Start server functions; every privileged function retains its own live authorization
- `src/components/editor`: authenticated/anonymous editor shell, toolbar, dialogs, mobile panels
- `src/components/canvas/editor`: interactive 2D/3D editor canvas behavior
- `src/components/canvas/viewer`: read-only/share/embed canvas behavior
- `src/components/canvas/renderers/shape2d`: 2D Konva renderers per item family
- `src/components/canvas/preview3d`: 3D preview scene, theme, overlays, flythrough, and item renderers
- `src/components/inspector`: inspector composition, views, catalog controls, and item-specific sections
- `src/store`: editor state, undo/redo, persistence-oriented logic
- `src/lib/editor`: editor tool registry, placement catalog, store types, and editor view models
- `src/lib/track`: track schema, geometry, orientation, timing, item registry, and catalog metadata
- `src/lib/export`: SVG, Velocidrone, and flythrough export implementations
- `src/lib/server`: server-side auth/session/project helpers
- `tests`: unit, regression, and component coverage grouped by product area
- `tests/helpers`: shared test fixtures and mocks
- `docs`: roadmap, deployment, planning, and research material

## Naming Conventions

- Prefer filenames that describe responsibility over viewpoint-only names.
- Inspector views use explicit names such as `single-shape.tsx`, `multi-selection.tsx`, `project-layout.tsx`, and `list-panel.tsx`.
- 2D renderers live under `src/components/canvas/renderers/shape2d/` and should be split by item or tight item family.
- 3D item renderers live under `src/components/canvas/preview3d/items/`.
- Export implementations should be split by format and item, e.g. `src/lib/export/svg/gate.ts` and `src/lib/export/flythrough/gate.ts`.
- Avoid compatibility barrel files after a migration. Temporary barrels are acceptable only during a narrow rename, and should be removed before finishing the task.

## Track Item Architecture

Shared item behavior belongs in `src/lib/track/items/registry.ts`. When adding or changing item kinds, extend the registry before adding parallel switch logic elsewhere. The registry owns labels, tools, shortcuts, default catalog placement, orientation offsets, numbering, setup estimates, touch targets, route tolerance, and 3D handles.

Domain-specific behavior should stay near its owner:

- Editor tool creation: `src/lib/editor/tool-registry.ts`
- Catalog type switching: `src/lib/editor/catalog-type-patch.ts`
- Placement catalog view models: `src/lib/editor/placement-catalog.ts`
- 2D metrics: `src/lib/track/shape2d.ts`
- 2D rendering: `src/components/canvas/renderers/shape2d/`
- 3D item rendering: `src/components/canvas/preview3d/items/`
- SVG export: `src/lib/export/svg/`
- Flythrough export: `src/lib/export/flythrough/`
- Inspector item fields: `src/components/inspector/sections/`

## Adding A Track Item

When adding a new track item, touch these areas in order and let TypeScript expose missing dispatch entries.

1. `src/lib/types.ts`: add the `ShapeKind`, shape interface, `Shape` union member, and inventory membership if needed.
2. `src/lib/track/items/registry.ts`: add the item adapter.
3. `src/lib/track/elements/catalog.ts`: add catalog entries if the item is catalog-backed.
4. `src/lib/track/shape2d.ts`: add the 2D metric helper.
5. `src/components/canvas/renderers/shape2d/`: add the renderer and register it in `index.tsx`.
6. `src/components/canvas/renderers/shape-bounds.ts`: add bounds support.
7. `src/components/canvas/preview3d/items/`: add the 3D component and register it in `TrackItem3D.tsx`.
8. `src/lib/export/svg/`: add SVG serialization and register it in `exportSvg.ts`.
9. `src/lib/export/flythrough/`: add flythrough scene support and register it in `flythroughSceneShapes.ts`.
10. `src/components/inspector/sections/`: add item-specific fields and render them from `single-shape.tsx` when needed.
11. Export-specific formats such as Velocidrone should be updated only when the item is supported by that format.

Add focused tests next to the changed ownership area. At minimum, cover registry completeness and one geometry/render/export behavior when the item has custom behavior.

## Client-Side Persistence

Use the right pattern for the complexity of the state being persisted:

- **Zustand `persist` middleware** — for structured state that is shared across multiple components or consumed via a Zustand store. Wrap the store creator with `persist` and give it a stable `name` key under the `trackdraw.*` namespace.
- **`usePersistentBoolean`** — for single boolean UI preferences that are local to one component or hook. Example: sidebar collapsed, inspector collapsed.
- **Direct `localStorage` calls** — acceptable for simple scalar values that are read once on mount and written on change within a single hook. Example: theme, measurement units. Candidates for future migration to Zustand `persist` are tracked in the roadmap.
- **`src/lib/projects.ts`** — the project and restore-point persistence layer. Do not bypass it for project data.

When adding new persistent client state, default to Zustand `persist` if any of the following apply: the state is an object or array, more than one component subscribes to it, or it needs to be reactive across the app.

## Link Prefetching

- Use explicit TanStack `preload="intent"` for stable, low-cardinality primary navigation where warming the destination materially improves the next interaction.
- Set `preload={false}` for links in frequently updating editor/viewer shells, repeated or data-driven lists, dialogs, and links that open another tab. These surfaces can otherwise create unnecessary or repeated production-preview requests.
- Use native anchors for same-page hash navigation instead of Router links.
- Recheck production-preview request logs when adding a persistent app-shell link or a large collection of links.

Router preloading is disabled by default. Use native anchors for external URLs. Fully built internal URLs use Router `href` with explicit dynamic target typing; structured route links use `to`/`params`/`search`. Preserve repeated query strings and numeric-looking IDs through the shared URL parser.

Use `createClientOnlyFn` around lazy browser imports and the Start server-only marker for data services. Request-rendered HTML and Start RPC responses must stay `no-store`; never move live authorization into a browser guard.

## Design Schema

`TrackDesign.version` is currently `2`. `normalizeDesign` auto-migrates version 1 designs by shifting gate and ladder rotations by `-180°` so the visual result is unchanged. Always create new designs with `version: 2`.

Gate, ladder, and tower-style shapes use `rotation: 0` as the stored forward-facing direction. 2D and 3D renderers apply their internal visual offsets through the established renderer/registry conventions. Do not add ad hoc rotation offsets in unrelated code.

## Validation

Use these commands after non-trivial code changes when the environment allows it:

- `npm run lint`
- `npm run test`
- `npm run type`
- `npm run build`

Use `npm run preview` when validating D1-backed, auth-backed, share ownership, REST API, Cloudflare runtime behavior, or deployed-runtime assumptions.

If Node/npm are unavailable in the execution environment, state that clearly in the final response and still run lightweight checks such as `rg` and `git diff --check`.

## Documentation And Legal

Update `README.md`, `CONTRIBUTING.md`, or files in `docs/` when behavior, routes, scripts, or roadmap status materially changes.

- Keep `README.md` product-facing and lightweight.
- Keep contributor setup, commands, runtime notes, and validation guidance in `CONTRIBUTING.md`.
- Keep longer planning, deployment, and research material in `docs/`.
- Check `docs/deployment/deployment-setup.md` when adding or changing routes, deployed runtime behavior, Cloudflare bindings, Worker guards, scheduled jobs, public media handling, or WAF/rate-limit assumptions.
- Do not include machine-specific absolute paths in committed docs.
- Do not update completed roadmap archive sections unless making a factual correction.
- Keep `AGENTS.md` focused on durable conventions, not one-off task notes.

When product surfaces, account features, sharing mechanisms, or data flows materially change, check `src/app/privacy/page.tsx` and `src/app/terms/page.tsx`. Update their `effectiveDate` when material legal text changes.

## Pull Requests

- Use Conventional Commit-style PR titles, such as `feat: Improve map reference controls`.
- Keep PR bodies compact and product-facing.
- Use `SSIA` only for very small PRs where the title fully explains the change.
- Apply `enhancement` for product/code improvements and `dependencies` for dependency-only PRs.

## Changelog

When updating `CHANGELOG.md`, write for users first:

- Document shipped or release-bound user-facing changes.
- Do not add internal dashboard, admin, analytics, operational tooling, or other staff-only changes unless they materially change the experience of TrackDraw users outside those internal surfaces.
- Keep entries compact and product-facing.
- Group small related changes into one stronger theme.
- Avoid dependency bumps, refactors, or internal cleanup unless they have a clear user-visible effect.
