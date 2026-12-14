# TanStack Start migration (#1179)

Base: `33ae3aec` (latest main at migration start). Implementation is on the migration branch and ready for review. The authorized disposable hosted QA environment has been removed. Merge, deployment to production/existing development, mutations to their data and billing changes remain outside the authorization.

## Decisions and ownership

- Stable TanStack Start 1.170.1 and Router 1.171.0 use the official Cloudflare Vite plugin. No experimental RSC or second framework runtime remains.
- `src/routes/` owns file routes, loaders, metadata and standard HTTP adapters. `src/routeTree.gen.ts` is generated and committed so a clean standalone typecheck works. Existing `src/app/` modules are ordinary presentation components and HTTP handlers, not an App Router runtime.
- Request-rendered public HTML deliberately uses SSR, not static prerendering. HTML and Start RPC use `no-store` and vary by locale/session. Fingerprinted assets remain immutable. No lower hosting cost or CPU improvement is assumed.
- `src/page-loaders/` owns request data. Each privileged callable loader independently checks its live session and capability before queries; parent routing is not an authorization boundary. Public REST, Better Auth and MCP remain HTTP contracts, separate from internal `/api/_server/` functions.
- `src/server.ts` wraps Start in the existing Worker: request guards, MCP discovery, trusted country headers and scheduled cleanup retain their implementations. Native `Request`/`Response` replace Next response helpers, including the existing 307 Studio-open redirect.
- `browserLazy` plus Start's `createClientOnlyFn` prevent editor/viewer/Three/Konva/heavy-export imports from initializing or entering the server graph. Router preloading is disabled deliberately. Search parsing retains repeated values, numeric-looking IDs and signed callback strings. Dialog navigation uses Router history for push/replace/back/forward.
- `use-intl` retains the existing ICU catalogs, namespace names, store/cookie keys, English fallback and Crowdin workflow. One root provider receives selected server namespaces; a per-Router public-catalog cache avoids dialog navigation RPC churn and isolates locale changes. Browser-only magic-link markers are read after hydration.
- `npm run dev`, build and preview all use Vite/Cloudflare with local bindings. Development serves Vite's own modules/assets before falling through to the Worker; built packages retain Worker-first document routing. Real local auth is the default; the optional development UI fixture cannot authorize server access.
- All 39 HTTP adapters have the same explicit method sets as their existing source handlers, including re-exported REST mutations. Unsupported methods receive 405 instead of falling through to document rendering; native GET/HEAD and explicit MCP methods remain available.
- Public build variables retain the existing `NEXT_PUBLIC_` names through an explicit allowlist. Secrets remain Worker bindings. Build/deploy scripts validate environment names, origins, bindings, schedules, observability and bundle boundaries. Upload and promotion remain separate operations; rollback is documented in the deployment runbook. No schema or legal/data-flow change is introduced.

## Baseline and checked implementation

- [x] Inventory current pages, layouts, handlers, special routes and framework imports; the original import snapshot remains in commit `a1b96bfb`.
- [x] Baseline lint, typecheck, formatting, Next production build and 280 files / 1906 tests passed. A Happy DOM teardown AbortError appeared in the baseline log; final suites exit successfully; intermittent Happy DOM teardown abort/network warnings remain in the full-suite log.
- [x] Baseline homepage/Studio browser captures compared with migrated desktop/mobile views. Existing editor header crowding at the tested width is present in the baseline too.
- [x] All page/layout, HTTP, auth, locale, lazy loading, navigation, Worker and build boundaries migrated.
- [x] Next/Vinext dependencies, configuration, middleware, generated types, scripts, mocks and unused scaffold assets removed. The old cookie-presence middleware is replaced by live dashboard session checks. The independent `next-themes` library remains; it does not require Next.js.
- [x] Contributor and deployment/rollback instructions updated; both Worker targets were validated locally. Per-PR GitHub CI keeps one production build/package dry run; Vercel independently builds the UI preview.

All inventory entries below are implemented. Layout-only locale providers are consolidated into the root catalog boundary; Studio styling and dashboard composition remain ordinary components. Share/embed errors and metadata live on their Start routes. Source handler filenames remain stable to preserve ownership and tests.

## Route inventory

| Source                                                         | Kind      | Migrated |
| -------------------------------------------------------------- | --------- | -------- |
| `src/app/.well-known/[...discovery]/route.ts`                  | route     | [x]      |
| `src/app/api/account/api-keys/[keyId]/route.ts`                | route     | [x]      |
| `src/app/api/account/api-keys/route.ts`                        | route     | [x]      |
| `src/app/api/account/mcp-connections/[consentId]/route.ts`     | route     | [x]      |
| `src/app/api/account/mcp-connections/route.ts`                 | route     | [x]      |
| `src/app/api/account/session/route.ts`                         | route     | [x]      |
| `src/app/api/admin/teams/route.ts`                             | route     | [x]      |
| `src/app/api/auth/[...all]/route.ts`                           | route     | [x]      |
| `src/app/api/dashboard/api-keys/[keyId]/route.ts`              | route     | [x]      |
| `src/app/api/dashboard/metrics/maintenance/route.ts`           | route     | [x]      |
| `src/app/api/dashboard/shares/[token]/route.ts`                | route     | [x]      |
| `src/app/api/dashboard/users/[userId]/route.ts`                | route     | [x]      |
| `src/app/api/dashboard/users/route.ts`                         | route     | [x]      |
| `src/app/api/docs/route.ts`                                    | route     | [x]      |
| `src/app/api/embed-referrers/route.ts`                         | route     | [x]      |
| `src/app/api/layout-presets/[presetId]/route.ts`               | route     | [x]      |
| `src/app/api/layout-presets/route.ts`                          | route     | [x]      |
| `src/app/api/localization-demand/route.ts`                     | route     | [x]      |
| `src/app/api/mcp/route.ts`                                     | route     | [x]      |
| `src/app/api/product-events/preference/route.ts`               | route     | [x]      |
| `src/app/api/product-events/route.ts`                          | route     | [x]      |
| `src/app/api/projects/[projectId]/route.ts`                    | route     | [x]      |
| `src/app/api/projects/route.ts`                                | route     | [x]      |
| `src/app/api/shares/[token]/route.ts`                          | route     | [x]      |
| `src/app/api/shares/route.ts`                                  | route     | [x]      |
| `src/app/api/team-projects/editing/route.ts`                   | route     | [x]      |
| `src/app/api/team-projects/publication/route.ts`               | route     | [x]      |
| `src/app/api/team-projects/route.ts`                           | route     | [x]      |
| `src/app/api/teams/route.ts`                                   | route     | [x]      |
| `src/app/api/teams/succession/route.ts`                        | route     | [x]      |
| `src/app/api/v1/me/route.ts`                                   | route     | [x]      |
| `src/app/api/v1/openapi.json/route.ts`                         | route     | [x]      |
| `src/app/api/v1/projects/[projectId]/editing/route.ts`         | route     | [x]      |
| `src/app/api/v1/projects/[projectId]/overlay/route.ts`         | route     | [x]      |
| `src/app/api/v1/projects/[projectId]/route.ts`                 | route     | [x]      |
| `src/app/api/v1/projects/[projectId]/track/route.ts`           | route     | [x]      |
| `src/app/api/v1/projects/[projectId]/viewer-snapshot/route.ts` | route     | [x]      |
| `src/app/api/v1/projects/route.ts`                             | route     | [x]      |
| `src/app/bio/page.tsx`                                         | page      | [x]      |
| `src/app/contact/page.tsx`                                     | page      | [x]      |
| `src/app/dashboard/api-keys/page.tsx`                          | page      | [x]      |
| `src/app/dashboard/audit/page.tsx`                             | page      | [x]      |
| `src/app/dashboard/email-preview/page.tsx`                     | page      | [x]      |
| `src/app/dashboard/layout.tsx`                                 | layout    | [x]      |
| `src/app/dashboard/metrics/page.tsx`                           | page      | [x]      |
| `src/app/dashboard/metrics/planning/page.tsx`                  | page      | [x]      |
| `src/app/dashboard/metrics/year-in-numbers/page.tsx`           | page      | [x]      |
| `src/app/dashboard/page.tsx`                                   | page      | [x]      |
| `src/app/dashboard/shares/page.tsx`                            | page      | [x]      |
| `src/app/dashboard/teams/page.tsx`                             | page      | [x]      |
| `src/app/dashboard/users/page.tsx`                             | page      | [x]      |
| `src/app/embed/[token]/page.tsx`                               | page      | [x]      |
| `src/app/embed/layout.tsx`                                     | layout    | [x]      |
| `src/app/error.tsx`                                            | error     | [x]      |
| `src/app/layout.tsx`                                           | layout    | [x]      |
| `src/app/login/layout.tsx`                                     | layout    | [x]      |
| `src/app/login/magic-link/page.tsx`                            | page      | [x]      |
| `src/app/login/page.tsx`                                       | page      | [x]      |
| `src/app/mcp/connections/page.tsx`                             | page      | [x]      |
| `src/app/mcp/consent/page.tsx`                                 | page      | [x]      |
| `src/app/mcp/layout.tsx`                                       | layout    | [x]      |
| `src/app/not-found.tsx`                                        | not-found | [x]      |
| `src/app/page.tsx`                                             | page      | [x]      |
| `src/app/privacy/layout.tsx`                                   | layout    | [x]      |
| `src/app/privacy/page.tsx`                                     | page      | [x]      |
| `src/app/robots.ts`                                            | robots    | [x]      |
| `src/app/share/[token]/layout.tsx`                             | layout    | [x]      |
| `src/app/share/[token]/not-found.tsx`                          | not-found | [x]      |
| `src/app/share/[token]/page.tsx`                               | page      | [x]      |
| `src/app/share/layout.tsx`                                     | layout    | [x]      |
| `src/app/sitemap.ts`                                           | sitemap   | [x]      |
| `src/app/studio/layout.tsx`                                    | layout    | [x]      |
| `src/app/studio/open/[projectId]/route.ts`                     | route     | [x]      |
| `src/app/studio/page.tsx`                                      | page      | [x]      |
| `src/app/teams/invitation/[invitationId]/page.tsx`             | page      | [x]      |
| `src/app/terms/layout.tsx`                                     | layout    | [x]      |
| `src/app/terms/page.tsx`                                       | page      | [x]      |

## Additional boundaries

| Previous boundary                                     | Final owner / status                                                                       |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `middleware.ts`                                       | Removed; `loadDashboard` requires a live session, with independent child capability checks |
| Root favicon                                          | Unchanged bytes in `public/favicon.ico`                                                    |
| Root/shared metadata                                  | `src/routes/__root.tsx` and `src/lib/page-head.ts`                                         |
| Metrics server actions                                | Start RPC wrappers plus server-only authenticated domain calls                             |
| Request locale/config                                 | `src/i18n/server.ts`, `route-catalog.ts`, selective public assets                          |
| Error/not-found document                              | Root shell, translated error view, explicit 404 handling                                   |
| Build/deploy/package validation                       | `build_start.mjs`, `deploy_start.mjs`, `check_worker_package.mjs`                          |
| Existing store/domain/schema/email/retention services | Reused, with framework imports changed only where required                                 |
| Gallery                                               | Already retired on base main; no route reintroduced, published share paths retained        |

## Validation evidence (local, 14 December 2026)

| Gate                              | Result                                                                                                                                                               |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clean `npm ci`                    | Passed; Next is absent from the installed graph; zero audit vulnerabilities reported                                                                                 |
| Lint / strict types / formatting  | Passed                                                                                                                                                               |
| Complete tests                    | 289 files / 1939 tests passed; no tests skipped                                                                                                                      |
| Catalog integrity                 | Zero issues, 180 intentional English fallbacks                                                                                                                       |
| Hardcoded copy scan               | Zero new issues, 32 baseline occurrences                                                                                                                             |
| Production and development builds | Passed                                                                                                                                                               |
| Wrangler package dry runs         | Both targets passed; no upload or promotion                                                                                                                          |
| Development package               | 7434.01 KiB raw / 1648.99 KiB gzip                                                                                                                                   |
| Production package                | 7433.97 KiB raw / 1648.38 KiB gzip                                                                                                                                   |
| Platform/repository budget        | Below 3 MiB compressed; Wrangler's dry run is authoritative                                                                                                          |
| Server/client separation          | Start import protection and client bundle scan passed; explicit public env allowlist, no local/injected secret values or forbidden Worker imports in browser modules |

The five tests specific to the removed filesystem-only static metadata helper were retired with that unused helper; its request-rendered replacement is covered by route/catalog/SSR checks. Existing product/authorization assertions remain. Real write-key acceptance exposed an existing Better Auth 1.7.30 rejection of `permissions` when forwarded headers make its internal call a client request. Opt-in write issuance now uses the documented server-only call path, deriving `userId` from a freshly validated session; fixed permissions and project restrictions are retained. The negative regression prevents issuance without that session. See [Better Auth API-key server calls](https://better-auth.com/docs/plugins/api-key).

Added regression coverage includes real Router dialog history, query-string fidelity, native response headers/status/cookies, per-loader anonymous/nonprivileged denial before database calls, per-Router locale caching, SSR magic-link hydration, request-clock footer rendering, shared-viewer feedback catalogs and mounting 3D after route navigation.

### Built local Worker and browser

Disposable local projects/accounts and local mail capture only; existing browser storage was retained. No remote bindings, real user mail, remote accounts or hosted data were mutated.

- Anonymous Studio: desktop/mobile layouts, 2D and 3D rendering, placement, selection, undo/redo, title/design autosave and reload; existing projects retained. Import/export of the disposable version-2 design passed. JSON, PNG, SVG and Race Pack/PDF downloads passed; a new local race line rendered a cinematic FPV video successfully.
- Navigation/localization: dialog push/replace/back/forward regression, direct reload, real external release links, EN/NL switching and preserved locale after reload. Representative homepage/Studio/mobile screens compared with baseline. Actual development browser hydration and real local D1/session reads checked.
- Auth: real browser magic-link request, captured local URL, confirmation, callback to Studio, session/account menu and logout; session API, origin rejection and passkey challenge/invalid-response handling passed. The user subsequently confirmed successful physical passkey registration in the prepared local browser test on 14 December 2026. Passkey login, cancellation and a second device have not been confirmed.
- Personal projects: create/read/conditional revision, anonymous 401, outsider 404, normal-user dashboard denial.
- Teams: create/invite/explicit acceptance, wrong-account rejection, team project read/write, exclusive leases, stale revision 409, release/handoff, membership removal and immediate access loss.
- Share/embed: published snapshot SSR, title/status/cache headers, invalid share 404, foreign revocation denial, owner revocation and revoked read-only states.
- Dashboard: all ten privileged routes returned 200/no-store for a local admin; real browser overview and metrics navigation rendered. Anonymous and nonprivileged loader authorization tests prevent queries before denial.
- REST: API-key issuance, personal project/track/overlay reads, invalid bearer 401 and immediate revoked-key denial. Opt-in write keys passed real create/update/idempotent repeat/stale-conflict/archive flows; team-scoped editing passed acquire/renew/release, and missing team context was rejected. HEAD/OPTIONS and unsupported-method 405 were checked on the built Worker.
- Official MCP SDK smoke client: discovery and OAuth consent, read operations, preview/apply/idempotent retry/revision conflict/recovery, refresh rotation, refreshed access and revocation passed against the built local Worker.

Final review on 14 December reproduced and fixed three remaining issues: the read-only viewer also needs to mount 3D when route navigation changes its view; embeds need the dialog catalog used by their feedback control; and HTTP 405 responses must advertise the allowed methods. All three regressions failed before the fixes and passed afterward. The built local Worker rendered a fresh 2D share in 3D after clicking its intro link, displayed translated embed feedback fields without console errors, and returned `Allow` on a real unsupported API method. The complete suite and both Worker build/package dry runs passed again. These final fixes were validated locally; the disposable hosted environment remains deleted.

### Disposable hosted Cloudflare acceptance (14 December 2026)

With explicit authorization, a temporary HTTPS Worker used its own new D1 database, R2 bucket, secrets and synthetic version-2 designs/accounts. Production and the existing development environment were excluded from every write. No real mail provider or automatic cron schedule was configured. After testing, all three temporary resources were deleted and their absence verified; production and development deployment histories exactly matched the captured starting state.

- Hosted magic-link verification/session cookies (`Secure`, `HttpOnly`, `SameSite=Lax`), origin rejection, anonymous/outsider denial and normal-user dashboard denial passed. The browser completed the HTTPS confirmation/login flow. Disposable test tokens were retrieved from the isolated database; SMTP delivery was not tested.
- Personal/team project reads and writes, invitations and explicit acceptance, leases, stale revision conflicts, handoff and immediate membership revocation passed. Share/embed publication, foreign revocation denial and owner revocation passed.
- REST read/write keys, team editing, conflict/archive behavior and immediate key revocation passed. The repository's official MCP SDK smoke client passed hosted discovery, OAuth consent, preview/apply, idempotent retry, conflict recovery, refresh rotation and token revocation.
- The isolated R2 binding passed put/read/delete. A gated temporary probe invoked the unchanged daily scheduled handler: all six cleanup tasks succeeded. This establishes handler execution, not automatic schedule delivery or the separate quarter-hour jobs.
- Real browser checks exposed and fixed a module-initialization clock returning 1970, missing feedback dialog messages on shared tracks, and an unmounted 3D renderer after link navigation. Final Chrome checks rendered the synthetic shared track in 2D and 3D, translated feedback fields and the correct footer year with no console errors. During deployment rollover an asset briefly returned 404; the published asset subsequently returned 200 and final Chrome checks passed.
- Wrangler Tail captured 153 events: zero uncaught Worker exceptions and zero HTTP 5xx responses; 152 outcomes were `ok`, one was `canceled`. Observed CPU was p50 12 ms, p95 109 ms, maximum 260 ms, including cold starts and several deployed revisions. This small functional sample is not a load test or evidence of lower runtime cost; CPU remains a release observation item.

Temporary probe endpoints, credentials, fixture data and resource identifiers are excluded from committed source and evidence.

### Remaining release acceptance

The implementation is ready for code review; no known migration regression remains. The following device/environment checks remain explicit release acceptance items, not reasons to keep the PR in draft. The issue stays open for release-owner evaluation; these checks are not claimed as passed:

1. Physical passkey login, cancellation and a second device remain unconfirmed. The user confirmed successful physical passkey registration in the prepared local browser test on 14 December 2026. Local and isolated HTTPS RP challenges and invalid-response handling also passed; registration on the actual release origin still needs release acceptance.
2. Tauri acceptance is not applicable to this migration base. A follow-up inventory on 14 December confirmed that base `33ae3aec` and this branch contain neither `experiments/tauri-desktop`, `/api/desktop/*`, nor the desktop OAuth migrations. The separate desktop integration branch owns those contracts and its future integration must validate native callbacks against the migrated runtime. No native acceptance is claimed here.
3. Release checks on the actual existing HTTPS origins: physical passkey RP/origin, real mail provider, custom-domain WAF/rate limits and browser OAuth callbacks. Disposable hosted acceptance does not establish those environment-specific settings.
4. Observe automatic daily/quarter-hour schedule delivery, CPU/errors and asset/request logs after an authorized release; record the previous Worker version ID before promotion. This task deployed and migrated only the disposable QA environment, then removed it. It did not promote the migration or change production/development deployments or schedules.

## Static Vercel UI preview

The maintainer explicitly requested retaining Vercel for UI previews only. `vercel.json` overrides the old Next.js preset with the dedicated static SPA build. Public pages and local Studio flows reuse the shipped UI; the initial shell includes the public UI catalogs so direct loads need no server RPC. Account sessions remain anonymous, other API requests return 503, and server-backed pages return to Studio. No Cloudflare bindings, secrets, account data or server functions are deployed to Vercel. Telemetry is disabled and preview responses are marked `noindex, nofollow`.

Local static acceptance covered direct Studio entry, 2D/3D, title autosave/reload, EN/NL language switching and the JSON export download event. Final Chrome console errors: zero. The static package boundary checks and targeted catalog tests passed. The Vercel static deployment also completed successfully; hosted browser checks confirmed direct Studio entry, 2D/3D, title persistence after reload and redirecting server-backed pages to Studio, with zero console errors. Vercel UI preview evidence does not replace full Cloudflare acceptance.

## Architecture sources

- https://tanstack.com/start/latest/docs/framework/react/guide/hosting
- https://tanstack.com/start/latest/docs/framework/react/guide/server-entry-point
- https://tanstack.com/start/latest/docs/framework/react/guide/server-routes
- https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/
