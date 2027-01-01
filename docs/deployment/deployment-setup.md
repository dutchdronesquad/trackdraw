# Deployment Setup

TrackDraw uses a split runtime setup:

- `local` for fast development and local Cloudflare preview
- `development` on `preview.trackdraw.app`
- `production` on `trackdraw.app`

## Runtime split

- `npm run dev` runs TanStack Start/Vite inside the local Cloudflare runtime.
- `npm run preview` builds TanStack Start and starts a local Cloudflare Worker.
- `cloudflare.config.ts` defines both Workers. `--mode dev` selects the development Worker; every other mode is production.
- GitHub Actions deploys development from `main` using `cf-dev`. Production releases use `cf-prod`.

### Private preview

The `dev` build and GitHub environment `cf-dev` target the `trackdraw-preview` Worker. Set its GitHub environment variable `APP_URL` to `https://preview.trackdraw.app`. Keep the existing `trackdraw-dev` D1 database. The private R2 bucket `trackdraw-preview-media` isolates account deletion cleanup from production. Public landing assets still load from the public media host.

Store a randomly generated password of at least 32 characters as the `PREVIEW_PASSWORD` Worker secret on the preview Worker only. Rotate it to revoke all preview sessions. The preview build sends every request through the Worker, including static files. Missing secrets or a missing rate limiter return 503. The login form posts to `/api/preview/login` because the zone blocks page writes. Only the static disallow policy at `/robots.txt` is public. The login accepts five attempts per minute per connecting IP at each Cloudflare location. A successful login sets a secure, host-only, HTTP-only cookie for 30 days. TrackDraw account login remains independent. Share links, embedded content and API clients also require a preview cookie. Use local fixtures for anonymous external integrations.

For the initial rollout, set the secret and rename the existing test Worker in place before merging. Validate the protected deployment on the old hostname before attaching the new hostname. Confirm that anonymous requests to Studio, static assets and API endpoints return 401 and the owner can sign in. Check DNS, TLS, bindings, scheduled triggers and a saved project before retiring the old hostname. Export local-only projects first because browser storage and passkeys may be origin-specific.

Roll back only to a version with the preview gate and isolated media bucket. If none is available, detach preview hostnames before restoring an earlier build. Keep production independent.

### Build and deploy

Run `npm run build:worker -- dev` or `npm run build:worker -- production` to generate the corresponding Worker in `.cloudflare/output`. Both workflows run `npm run deploy:worker -- <dev|production>` to upload that build to the existing Worker and send all traffic to it. The command validates the generated Worker name, canonical origin, D1/R2 bindings, cron expressions, observability and public-variable separation, checks the compressed package budget, and keeps existing secrets. It applies the cron schedules from `cloudflare.config.ts`; custom domains and routes are not in that file and stay as set in the dashboard. Plain-text variables that exist only in the dashboard are removed by every deployment, so add them to `cloudflare.config.ts` or store them as secrets. In CI the deployment stops if a configured variable has the same name as an existing secret, or if dashboard edits conflict with the configuration. Add `--dry-run` to inspect the Worker package without uploading it. Use a Cloudflare version override to smoke-test a staged version with the environment's actual bindings.

Public pages render on request in TanStack Start. The browser loads versioned JavaScript and CSS from Workers Static Assets. Share, embed, dashboard and auth routes continue to resolve data at request time. Compare Worker CPU and errors against the previous production version when releasing the migration.

### Rendering and runtime boundaries

Public pages deliberately use request-time SSR. Studio renders a light document and loads Konva, Three.js and exports through client-only lazy boundaries. This choice does not claim static hosting or lower CPU costs. HTML and Start RPC remain `no-store` with locale/session variation. Public catalogs load selected namespaces from Static Assets and are cached only inside each Router; private loaders always recheck sessions, permissions and live ownership. The public environment names retain their existing `NEXT_PUBLIC_` spelling for deployment compatibility, but Vite substitutes only an explicit allowlist. Secrets remain Worker bindings; no blanket `process.env` replacement is allowed. `npm run dev` uses local bindings and real auth at port 8787; no Next development server is needed.

### Rollback

Before a release, record the currently deployed Worker version ID for the selected environment. To roll back application code, run `npx cf workers deployments create --worker <existing-worker> --strategy percentage --versions '[{"version_id":"<previous-version-id>","percentage":100}]'` using the intended environment and its recorded version. This migration adds no schema migration, resource, secret, domain or billing change. Worker rollback does not roll back D1/R2 data; do not run remote migrations as part of this framework cutover. Recheck session, share and OAuth contracts on the rolled-back version. Local dry runs do not establish hosted acceptance.

### Auth schema checks

Better Auth's [runtime schema validation](https://better-auth.com/docs/concepts/database#schema-validation) introspects D1 when each auth adapter is initialized. TrackDraw creates request-scoped auth instances; schema checks therefore run separately from ordinary authentication. CI validates the complete auth/plugin configuration against all repository migrations. After applying migrations, both deployment workflows run `node scripts/check_auth_schema.mjs dev` or `node scripts/check_auth_schema.mjs production` before the deploy job can start.

The script reads only table/index definitions from the selected target's `sqlite_master`, validates a disposable in-memory SQLite copy using the actual auth factory with schema validation enabled, and removes the temporary definitions afterward. It never exports account rows or writes to the target database. Missing schema fails deployment. Normal auth instances skip metadata introspection; session/token checks, scopes, live consent, ownership, revocation and durable rate limits still run normally. Manual schema changes after deployment require rerunning this check; they are no longer diagnosed by per-request schema introspection. See [the resource-efficiency investigation](../research/in-progress/cloudflare-free-efficiency.md) for the measured baseline and remaining work.

## Database split

TrackDraw uses Cloudflare D1 for persisted share storage.

- production should use its own D1 database binding
- development should use a separate D1 database
- local preview uses the local D1 state in `.cloudflare/state` for the development environment
- a scheduled Worker cleanup removes expired or revoked shares after a retention window
- the same scheduled cleanup removes raw, privacy-safe product events after 180 days

### Conditional personal project reads

`GET /api/projects/{projectId}?knownRevision=…` supports a positive safe-integer revision for signed-in owners of active personal projects. A matching revision returns `{ ok: true, revision, project: null }`. A different revision returns the current project from the same authorized read. Without the parameter the response stays `{ ok: true, project }`. Responses are private and uncached. For integration clients, the REST track route offers the equivalent `known_revision` parameter with existing API-key project scopes. This requires no changes to database migrations, Worker bindings or WAF rules.

### Team ownership foundation

Apply `0030_team_project_ownership.sql` before deploying the team ownership services. It rebuilds `projects` inside the normal D1 migration transaction, preserves existing project/share IDs and pending/applied MCP history, and adds team/member/invitation tables plus exclusive personal-or-team ownership. Deferred foreign keys do not suppress cascades; the migration explicitly preserves the edit history before replacing its parent. Do not split the migration into autocommit statements. No new binding, secret, auth endpoint or user-facing team feature is enabled. See [the ownership and permission contract](../pva/team-project-authorization.md) and its lifecycle activation requirements.

### Team membership management

Apply `0031_team_membership_management.sql` before deploying team management. It adds invitation delivery state, bounded per-account action counters and database guards protecting team owners from removal/demotion/account deletion. Apply migration 0036 and its recovery workflow before enabling normal inactivity notice/removal for team owners. Team management is directly available through `/api/teams` and account navigation for signed-in users, without a feature flag. Existing API/MCP credentials gain no team project access. Invitation pages at `/teams/invitation/[invitationId]` are non-indexable and require explicit authenticated acceptance. Keep private API responses uncached, retain cookie/CSRF checks and the streamed 4 KiB body limit, and avoid broadening public auth/WAF exemptions for this route. Production uses existing Plunk configuration; local non-production fallback prints disposable invitation links. See [the management contract](../pva/team-membership-management.md).

### Team projects

Apply `0037_team_project_move_publications.sql` before deploying editor access to personal-to-team moves. Its trigger transfers associated share records to the team owner atomically with the project move, preserving existing URLs and snapshots if the former personal owner leaves or deletes their account. Viewers and teams in recovery cannot receive a project through this operation.

`GET /api/team-projects?teamId=…&projectId=…&knownRevision=…` supports conditional browser reads. The revision must be a positive safe integer. Matching revisions omit geometry while still checking live membership and returning current team/editor metadata; changed revisions include the design from the same SQL snapshot. The existing full-read response remains available without `knownRevision`. Preserve cookie/session validation and `no-store`/`Vary: Cookie`; this adds no migration, binding, secret, or WAF exception.

Apply `0032_project_edit_leases.sql` before this application version. It adds the shared `project_edit_leases` boundary used to reject ownership moves during active sessions; the authenticated `/api/team-projects/editing` endpoint now uses that same table for atomic acquisition, renewal, release and revision-checked design writes. Leases expire after 90 seconds; no force-unlock is offered. Apply `0033_project_edit_lease_guards.sql` to permanently invalidate sessions on membership/role changes and guard archive/ownership changes while a lease is active. Cookie-authenticated `/api/team-projects` provides bounded team metadata pages, authorized design reads, blank project creation and explicit personal-to-team moves. Keep no-store/Vary: Cookie, same-origin mutations, the streamed 4 KiB input limit for project management and 2 MiB limit for editing commands, and existing Worker/API/WAF protections. No new secrets, bindings or deployment exemptions are needed. `/studio?teamId=…&teamProject=…` loads private content only after browser-session authorization; never cache those API responses or treat the URL as access. Existing REST/MCP grants remain personal-only; new explicit team grants are described below. Private viewing does not persist team designs in browser drafts. The browser-only `/api/team-projects/publication` route uses live team owner/editor membership and an expected project revision to publish saved snapshots, with a 4 KiB command limit and no-store/Vary: Cookie. Owners and editors can publish and revoke snapshots; viewers and teams in recovery cannot. Public payloads exclude map references, stock, arbitrary internal metadata and private artwork identifiers. Published links remain independent of later private edits or membership removal; owners and editors manage them explicitly. No new migration is required for publication. See [the team project contract](../pva/personal-and-team-projects.md).

## Local development requirements

Local Cloudflare preview does not need a database connection string anymore.

Use these local files as needed:

- no env file is required for anonymous `npm run dev`
- `.dev.vars` is used for local secrets and overrides
- `.dev.vars.example` shows the minimum preview-auth setup

Minimum local setup depends on what you are validating:

- for ordinary UI work in `npm run dev`: no Cloudflare or Plunk setup is required
- for local Cloudflare preview with D1-backed routes: run `npm run migrate:local`
- for local auth validation in preview: set `BETTER_AUTH_SECRET` in `.dev.vars`

Generate `BETTER_AUTH_SECRET` as a long random string, for example:

```bash
openssl rand -base64 32
```

Use a different secret for each environment (`local`, `development`, and `production`). Store it in `.dev.vars` for local preview and in Cloudflare Worker secrets for deployed environments. Do not commit it to the repository.

Local development and preview do not require Plunk. Magic-link URLs are written to the local preview server log.

`npm run preview` uses local D1 state, backed by a SQLite database under `.cloudflare/state`. That gives you a deploy-like database path for share and account-backed API testing without touching Cloudflare development or production data.

## Worker configuration

[`cloudflare.config.ts`](../../cloudflare.config.ts) configures the bindings, variables, cron schedules and static assets for both Workers:

- `--mode dev`: development
- any other mode: production

`cf` addresses a D1 database by ID. [`scripts/d1_databases.mjs`](../../scripts/d1_databases.mjs) holds the name and ID for each environment; the Worker configuration, `npm run migrate:*` and the auth schema check all read them from there.

## Cloudflare deployment requirements

For real Cloudflare development or production deployment, you need:

- a Cloudflare account with Workers and D1 enabled
- separate D1 databases for `development` and `production`
- real database IDs in [`scripts/d1_databases.mjs`](../../scripts/d1_databases.mjs)
- GitHub Environment secrets configured for the deploy workflows

For account auth and real account email delivery on deployed environments, `preview.trackdraw.app` and `trackdraw.app` should also provide:

Worker secrets:

- `BETTER_AUTH_SECRET`
- `BETTER_AUTH_TRUSTED_ORIGINS` only if you need additional allowed origins beyond `NEXT_PUBLIC_SITE_URL`
- `PLUNK_API_KEY` (required for magic links, email verification, change-email confirmation mails, and account retention notices; must be a secret/server key, not a public/browser key)

Worker vars:

- `PLUNK_FROM_EMAIL` (required for TrackDraw's current transactional mail flow; use a verified sender on the transactional subdomain, e.g. `noreply@emails.trackdraw.app`)
- `PLUNK_FROM_NAME` (optional, defaults to `TrackDraw`)
- `PLUNK_REPLY_TO_EMAIL` (optional; set to a real mailbox such as `info@trackdraw.app` so replies reach a human)

Generate a separate `BETTER_AUTH_SECRET` for each deployed environment. Example:

```bash
openssl rand -base64 32
```

Add deployed auth and mail secrets to Cloudflare Worker secrets for the matching environment, not to the repository.
Keep non-secret mail configuration in [`cloudflare.config.ts`](../../cloudflare.config.ts) so GitHub-driven deploys do not drift from dashboard-only vars.

## Production protection

TrackDraw should protect the Worker both in code and at Cloudflare's edge.

The repository-level guard in [`worker.ts`](../../src/lib/server/worker.ts) rejects unsafe non-API page methods before requests reach TanStack Start. This specifically protects against invalid Server Action probes such as `POST /studio` with a bogus `next-action` header. TrackDraw uses Start server functions only under `/api/_server/`, and page routes are expected to be `GET`, `HEAD`, or `OPTIONS` only. Legitimate writes should go through `/api/*`.

Recommended Cloudflare dashboard setup:

### Block invalid page writes

Create this as a WAF custom rule.

Where to create it:

- New Cloudflare dashboard: select the `trackdraw.app` zone, open `Security` → `Security rules`, then choose `Create rule` → `Custom rule`.

Rule settings:

- Rule name: `Block unsafe methods on page routes`
- Field/expression mode: use `Edit expression`
- Expression:
  ```text
  not (
    http.request.uri.path eq "/api"
    or starts_with(http.request.uri.path, "/api/")
  )
  and http.request.method in {"POST" "PUT" "PATCH" "DELETE"}
  ```
- Action: `Block`
- Deploy after saving.

Create a second WAF custom rule for obvious POST Server Action probes:

- Rule name: `Block invalid Server Action probes`
- Field/expression mode: use `Edit expression`
- Expression:
  ```text
  http.request.method eq "POST"
  and http.request.headers["next-action"][0] ne ""
  and not (
    http.request.uri.path eq "/api"
    or starts_with(http.request.uri.path, "/api/")
  )
  ```
- Action: `Block`
- Deploy after saving.
- Keep this rule `POST`-only. Do not block `GET` or `HEAD` requests just because a crawler or proxy sends an unexpected `next-action` header; discovery paths such as `/robots.txt`, `/robot.txt`, and `/sitemap.xml` should remain crawlable.

### Rate-limit CPU-sensitive pages

Create this as a WAF rate limiting rule for public routes that can create meaningful Worker rendering load.

Where to create it:

- New Cloudflare dashboard: select the `trackdraw.app` zone, open `Security` → `Security rules`, then choose `Create rule` → `Rate limiting rules`.

Use route families instead of a hand-maintained list of individual pages. Keep API writes and account/dashboard pages out of this rule; they need endpoint-specific protection.

Rule settings:

- Rule name: `Limit CPU-sensitive public routes`
- Field/expression mode: use `Edit expression`
- Expression:
  ```text
  not cf.client.bot
  and (
    starts_with(http.request.uri.path, "/share/")
    or starts_with(http.request.uri.path, "/embed/")
  )
  ```
- Scope: covers shared tracks and embeds. Studio has a request-rendered shell; its heavy editor remains browser-only. Assess actual Worker CPU before changing the existing rate-limit scope. Add new route families here only when they render user/content-heavy pages.
- Characteristics: use `IP`.
- Threshold: `120 requests` per `10 seconds`.
- Action: `Block`.
- Duration: `10 seconds`.

Additional guidance:

- Do not add every new public route to Cloudflare manually. Add only route families that are proven to create meaningful Worker rendering load.
- Keep API rate limits separate and endpoint-specific. `/api/*` has different write semantics, authentication behavior, and user-impact risks than public page rendering.
- Keep verified bots allowed for public share requests. The rate limiting expression excludes them through `not cf.client.bot`.
- Keep `/robots.txt`, common typo probes such as `/robot.txt`, and `/sitemap.xml` out of this rate limit. These requests are crawler-driven by design, and not every useful crawler is guaranteed to match Cloudflare's verified bot field.
- When investigating `Worker exceeded CPU time limit`, group events by `http.request.uri.path`, method, user agent, and timestamp. If the spike aligns with the daily cron in [`cloudflare.config.ts`](../../cloudflare.config.ts), inspect retention cleanup. Otherwise prioritize public SSR/API traffic.

Cloudflare references:

- Workers CPU limits: <https://developers.cloudflare.com/workers/platform/limits/>
- Workers error observability: <https://developers.cloudflare.com/workers/observability/errors/>
- WAF custom rules in the dashboard: <https://developers.cloudflare.com/waf/custom-rules/create-dashboard/>
- WAF rate limiting rules: <https://developers.cloudflare.com/waf/rate-limiting-rules/>
- Create rate limiting rules in the dashboard: <https://developers.cloudflare.com/waf/rate-limiting-rules/create-zone-dashboard/>
- Rate limiting best practices: <https://developers.cloudflare.com/waf/rate-limiting-rules/best-practices/>

### R2-backed public site media

Upload both [homepage demo](../guides/media.md#homepage-demo) videos to the public R2 bucket behind `https://media.trackdraw.app` before deploying the homepage. The site build only includes the poster, social preview and guide images.

| R2 object key                  | Content-Type |
| ------------------------------ | ------------ |
| `landing/friday-practice.webm` | `video/webm` |
| `landing/friday-practice.mp4`  | `video/mp4`  |

Confirm both public URLs serve the expected media type and return `206 Partial Content` for a valid byte range. Keep `landing/video-demo.webm` available for older deployments. Use new filenames for replacements and update the URLs in [seo.ts](../../src/lib/seo.ts).

The retired gallery used `MEDIA_BUCKET` for preview images. Keep that R2 binding until `account_deletion_media` is empty; the scheduled owner still retries deletion of its queued preview objects. The application no longer uploads or serves gallery media.

### Locale catalog assets

Translation catalogs are generated into `public/locales/` by `npm run i18n:sync-assets`. The directory is ignored by git and is refreshed before local development and inside the production build script. Preview and deployment builds generate the same assets.

During the Crowdin pilot, target catalogs may temporarily omit new English keys. Asset generation recursively merges each target over English, including nested objects and arrays, so missing or empty translations use English until Crowdin returns an approved value. Local server-side catalog reads apply the same fallback before rendering.

The Worker serves these generated locale JSON files through the existing `ASSETS` binding. Dynamic routes keep only the namespace list and loading logic in Worker code; `en`, `nl`, `de`, `zh-CN`, `es`, and future contributor languages are loaded per namespace from static assets. Source catalogs and generated assets use the same regional directory names (`en-US`, `nl-NL`, `de-DE`, `zh-CN`, and `es-ES`), while frontend product locale identifiers remain stable. The shared i18n policy maps Spanish product locale `es` to `es-ES`, so its generated assets are served under `public/locales/es-ES/`. `StaticLanguageProvider` reads English namespaces from disk during prerender instead of importing catalogs into the shared dynamic root or Worker bundle. If a static shell is rendered inside a Worker after a cache miss, it falls back to the shared catalog loader and the `ASSETS` binding, where the generated English catalogs remain available.

`dashboard` and `legal` remain English-only and are intentionally generated only under `public/locales/en-US/`.

## Mail deliverability

If magic-link emails arrive in spam, treat that as a deliverability problem rather than a template problem.

Transactional email uses a dedicated sending subdomain separate from the root domain to avoid SPF/DKIM/DMARC conflicts. DNS and sender configuration are managed outside this repository.

## Migrations

Local D1 migrations:

```bash
npm run migrate:local
```

Development migrations:

```bash
npm run migrate:up:dev
```

The development deploy workflow applies D1 migrations before deploying the Worker.

Production migrations are intentionally explicit:

```bash
npm run migrate:up:production
```

Migration `0012_product_events.sql` adds the product analytics event store used by the admin metrics dashboard. Apply it before deploying code that records product events or queries activation, usage, and retention metrics.

Migration `0013_cleanup_unlisted_gallery_entries.sql` removes legacy gallery rows that were created automatically for ordinary account shares. It leaves the underlying shares and any gallery rows with preview media untouched.

Migration `0014_embed_referrer_daily.sql` adds privacy-minimized daily embed-source aggregates. Apply it before deploying embed referrer collection or returning embed-source summaries from the account shares API. The scheduled cleanup removes these aggregates after 90 days.

Migration `0015_product_metrics_contract.sql` upgrades product events to contract version `1.0.0`, adds per-row expiry, database deduplication for session-scoped events, and the signed-in product-analytics objection preference. Apply it before deploying the versioned `/api/product-events` endpoint or its preference route.

Migration `0038_year_in_numbers.sql` adds anonymous additive daily totals and an atomic account-registration counter for the admin-only `/dashboard/metrics/year-in-numbers` report. Apply it before deploying this code. The existing nightly and manual metric-maintenance paths backfill supported, wholly retained event days before raw expiry; migration `0039_year_number_account_history.sql` separately snapshots surviving non-admin accounts by creation date as an explicitly partial historical lower bound. Historical days are strictly before the registration collection-start day and atomic trigger days strictly after it, so the two never overlap. Apply 0039 before deploying its report reader; it preserves existing totals and the atomic trigger. The registration deployment day is excluded. No new binding or cron is required. See [Year in numbers](../year-in-numbers.md) for definitions, privacy thresholds, retention and recovery limits. Do not publish partial intervals as full-year totals.

Migration `0016_product_metric_daily_aggregates.sql` adds identifier-free UTC daily snapshots of each metric's contract-defined 7- or 28-day window, stored measurement coverage, and the minimal signed-in creator activation timestamp required by the finalized 30-day `MTR-005` cohort. Apply it before deploying scheduled metric aggregation. The migration starts measurement conservatively on the next complete UTC day; it never converts older projects, shares, users, or legacy event rows into invented product events.

Migration `0017_localization_demand_daily.sql` adds identifier-free UTC daily localization-demand counters and registers the independent `L10N-001` measurement start. Apply it before deploying `/api/localization-demand` or the dashboard localization view. Country is derived from Cloudflare request context and is never stored with an IP address, session, account, project, or event.

Migration `0019_product_metrics_export_failure_details.sql` advances the product metrics measurement state to contract version `1.1.0` and extends the existing deduplication indexes to accept both compatible v1 contract versions. Apply it before deploying structured `export.failed` events or the exact-attempt dashboard drilldown.

Migration `0021_account_activity.sql` adds `users.last_active_at`. Apply it before deploying account activity tracking. Existing accounts start with the latest valid account creation, session creation, session update, or migration timestamp. The migration timestamp is a conservative adoption floor, so old or missing history cannot make an existing account immediately eligible for inactivity deletion. Administrative profile edits are not evidence of authenticated use.

Migration `0022_account_retention_notices.sql` adds durable first/final account notice records and an activity-update trigger that resets them atomically. Apply it before deploying the warning task. It does not delete accounts or cloud data.

Migration `0023_account_deletion.sql` installs the shared account-deletion lifecycle and durable media cleanup work list. Apply it before deploying automatic deletion. The same database trigger handles admin deletion, Better Auth self-deletion, and cron deletion atomically.

Mail rendering and the Plunk client are shared runtime-independent modules. The custom Worker supplies mail configuration through its bindings; the Start adapter retains `@tanstack/react-start/server-only` and reads server environment variables. Worker bundling needs no alias for the old framework marker.

Migration `0024_account_lifecycle_audit.sql` adds durable account lifecycle events to the dashboard audit log. Apply it before deploying the audited warning/deletion owners. Existing attempts and provider acknowledgments are backfilled only when their notice rows still exist, using their original timestamps; previously removed history cannot be reconstructed.

Migration `0025_localization_demand_locale_constraint.sql` rebuilds `localization_demand_daily` without the fixed supported-locale `CHECK`. It preserves existing daily cells, timestamps, indexes, and the `L10N-001` measurement state; `served_locale` remains `TEXT NOT NULL`. The API validates against the shared supported-locale configuration and persistence accepts `SupportedLocale`. Apply this migration before adding a supported language that was absent from migration `0017`; future language additions then need no localization-metrics schema migration.

### Account retention warnings

The dashboard Email Preview page includes both retention templates, their subjects, and HTML/plain-text previews with fixed sample dates. It uses the same builders as real notices and sends no mail.

Admin accounts are excluded from automatic inactivity warnings and deletion. Selection, notice claims, the final pre-send lookup and the destructive statement recheck the current role; promotion to admin during processing prevents the next destructive or delivery step. Explicit admin/self-deletion remains a separate flow.

The hourly warning cron sends transactional Plunk notices after eleven calendar months of authenticated inactivity and seven days before the scheduled twelve-month removal date. UTC calendar months clamp to the last day of the target month. The first email shows the approximate inactivity duration in months; the final email emphasizes that it is the last warning. Both show only the removal date (no time) and link to the normal sign-in flow; sign-in or authenticated use starts a new period without a separate keep-account flag. The guard always protects a valid, non-expired session and conservatively protects unknown session expiry. Marketing opt-in and product analytics preferences do not gate these service notices. The sender omits Plunk's `subscribed` property to preserve existing contact preferences.

The dedicated warning run processes at most five candidates each hour (up to 120 per day), keeping its SQL and outbound mail within its own Workers Free invocation budget. A unique notice per account, activity timestamp, and stage plus a five-minute database claim prevents duplicate cron delivery. Claims are rechecked against current activity and sessions immediately before sending. Reactivation removes all old notice state; a mail already in flight cannot be recalled, but cannot recreate the canceled timeline. A delayed first warning grants at least one calendar month to respond; a delayed final reminder grants at least seven days. New deadlines are rounded up to UTC midnight after calculating the full retention and response periods; rounding never shortens either period. The final notice's stored `removal_at` takes precedence if a delay extends the earlier date. Already attempted notices keep their stored deadline so retries do not change an announced promise.

Provider acceptance is recorded in `sent_at`; it is not a promise of inbox delivery. Plunk receives a stable `Idempotency-Key` per notice. Retries within 23 hours reuse it, including recovery when Plunk accepted a mail but its response or the database acknowledgment was lost. [Plunk's documented key retention](https://docs.useplunk.com/api-reference/public-api/sendEmail) is 24 hours, so an unacknowledged older attempt is held for reconciliation instead of risking a duplicate. `notice_health` reports sent, failed, and uncertain counts without account details; uncertain attempts make the task fail while other cron owners continue. Investigate provider delivery evidence before changing an uncertain row: record confirmed acceptance, or clear the pending attempt and replace its ID only if non-acceptance is confirmed. Never mark uncertain delivery as sent without evidence.

Warning attempts and first/final provider acceptance appear under the Account audit category with their stage, timestamp, activity period and announced deadline. Attempts are not evidence of provider acceptance or inbox delivery. There is one attempt event per notice, and retries reuse its notice ID without duplicating acknowledgment events. Direct operator reconciliation of `sent_at` also records acknowledgment. Mail acceptance and its audit event commit together. If reactivation or deletion removes notice state while a mail is in flight, confirmed acceptance is still recorded against the captured account reference without restarting its canceled timeline.

The audit trail remains after reactivation and deletion. While the account exists, warning events can be found by the user and its random lifecycle reference. Deletion removes the identity mapping and detaches user links; the retained events contain no deleted account ID, name or email. The dashboard's account history action and search by reference group warnings and deletion across all activity periods. Existing identity-linked audit records still follow the deletion cleanup policy.

### Permanent account deletion

The account owner runs hourly at minute 15 UTC and deletes eligible accounts after the announced removal deadline, after at least twelve calendar months of inactivity, without an extra month or a recovery window. Both first and final notices must have acknowledged provider acceptance for the current activity timestamp. Both announced deadlines and at least seven days after final acknowledgment must have elapsed. Existing deadlines with a time of day remain protected until a run after that timestamp. Late warnings or delayed acknowledgment can extend removal to honor the promised response period; missing, invalid, or uncertain notice evidence prevents deletion. Admin accounts are exempt from automatic inactivity cleanup. For other accounts, stored content, marketing preferences and analytics preferences do not extend the inactivity period. Valid or unknown session expiry always protects the account.

Selection is bounded to ten candidates per hourly invocation (up to 240 per day); larger queues drain over subsequent runs. Each destructive `DELETE` rechecks the exact activity timestamp, twelve-month boundary, sessions and notices in the same atomic statement as the account lifecycle trigger. New activity before deletion preserves the account and all its content. A database error rolls back all related deletion. Admin and self-deletion use the same lifecycle without the inactivity guard.

The lifecycle removes archived and active projects, layout presets, owned or project-linked shares, embed referrer counters, linked raw product events, creator activation facts, retention notices, API keys, sessions, accounts, passkeys and account-linked verification/audit records. Better Auth magic-link email payloads, user-ID tokens and passkey challenges are removed as well. All successful deletions create one `account.deleted` lifecycle audit event in the same transaction as account and content deletion. Its `initiatedBy` distinguishes `inactivity`, `admin`, and direct Better Auth `self` deletion. Admin events retain the acting admin and pre-deletion counts; deletion of that actor later detaches its identity without removing other accounts' lifecycle evidence. Warning acknowledgments for the current activity period are included when available. Audit failure rolls back database deletion; R2 retries do not create duplicate deletion events. Identifier-free metric aggregates remain service statistics.

Migration `0040_remove_gallery.sql` removes gallery listings and their table while preserving every share row, token, serialized snapshot, expiry and revocation state. It queues canonical and stored preview keys through the existing deletion trigger before dropping it, then replaces the account/team lifecycle triggers with their share-preserving equivalents. Apply this migration with the application rollout; the previous application depends on the gallery table, so rollback requires restoring its schema before running the old version. No remote migration runs as part of PR preparation.

Gallery, dashboard moderation, gallery PATCH commands and `/api/media/*` are removed. `/share/[token]` and `/embed/[token]` stay available, including former gallery publications. Shares are omitted from the sitemap and use `noindex`; search engines may take time to remove previously indexed pages. The existing hourly media cleanup drains `account_deletion_media` in retryable batches; keep `MEDIA_BUCKET` until that backlog is empty. Downloaded images cannot be recalled. Historical audit and aggregate metric records remain readable under their existing retention policies.

Before production activation, apply all migrations and verify the DB and MEDIA_BUCKET bindings. Run the local full-data and reactivation tests and inspect account-owner logs. Deploying the code enables permanent removal for accounts that satisfy every guard; rolling back code cannot restore deleted accounts.

## Validation flow

Typical local workflow:

```bash
npm install
npm run migrate:local
npm run preview
```

When validating Cloudflare-specific behavior:

```bash
npm run preview
```

Use preview for:

- Better Auth sign-in and magic-link verification
- cloud-project APIs
- stored-share publishing and readback
- D1-backed reads and writes
- other Worker-specific flows

Recommended local auth test flow:

1. set `BETTER_AUTH_SECRET` in `.dev.vars` or equivalent local env
2. run `npm run migrate:local`
3. run `npm run preview`
4. open `/login`
5. request a magic link
6. copy the link from the local server log
7. confirm Studio shows the signed-in state and authenticated APIs stop returning `401`

## MCP OAuth endpoint

`/api/mcp` runs inside the existing Cloudflare Worker. Apply migration `0026_mcp_oauth.sql` before deploying its Better Auth MCP/OAuth provider configuration. The migration adds provider clients/resources, hashed access/refresh tokens, grants, assertion records, durable auth rate limiting and MCP request budgets. Foreign keys reference the existing user/session models; deleting an account removes its grants, tokens, budgets and pending authorization codes. No extra binding or secret is needed beyond the existing Better Auth secret and D1.

Migration `0027_mcp_project_read_scope.sql` adds `projects:read` to existing MCP resource allowlists: the provider otherwise seeds resource policy insert-only. It changes neither client registrations nor existing grants/tokens. Tool discovery and calls use both token scope and live consent. Project reads share the REST ownership services and serializers, with bounded metadata SQL, paged shapes/points and a 32 KiB structured-result limit. Oversized complete overlays/snapshots are refused, never truncated. Track analysis and selected-track comparison reuse `projects:read`, shared item/geometry/setup helpers and the same complete-result limits (512 KiB design / 2,000 shapes before derivation; 32 KiB structured output). No new scope, migration, binding or external artwork fetch is introduced.

Migration `0028_mcp_track_drafts.sql` adds the `projects:create` resource scope and account-scoped idempotency receipts. Apply it before enabling project creation. The default challenge and new registrations request account access, project reads and project creation together in one OAuth consent. Clients can explicitly request read-only access. Existing grants and tokens retain their approved scopes. Project creation uses an atomic D1 batch for the receipt and a new project insert, never an upsert/update of existing projects. Receipts survive project archive/deletion to prevent retry resurrection and are removed with the account. No new binding or secret is required. `/studio/open/[projectId]` is an authenticated, ownership-checked opening flow into the existing Studio cloud-project loader. Validate the write path with `TRACKDRAW_MCP_CREATE_TRACK=1` and disposable local data; default SDK smoke runs remain read-only.

Migration `0029_mcp_project_edits.sql` adds a monotonic project revision and server-stored edit proposals/recovery versions, plus the `projects:update` resource scope. Apply it before this application version. The standard initial connection requests reads, creation and edits in one consent. Existing grants are never silently expanded. All project updates increment the revision: shared saves increment it explicitly and a database trigger covers other updates, including metadata and archive writes. Studio save requests can send `baseRevision`; the server checks it and guards writes atomically, including intentional overwrites. If the requested personal project payload already matches the current one, a save retry with an older revision returns the current revision without writing again. Share auto-promotion creates only missing projects instead of overwriting an existing one.

`preview_track_edit` stores an immutable before/after proposal without saving the project. `apply_track_edit` uses a [D1 batch transaction](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) to compare the base revision and save both the change and applied receipt; failures roll back both. Repeated apply requests return the existing receipt. Applied proposals retain their pre-change snapshot for recovery through `list_project_versions` and another preview/apply operation. Pending proposals expire after 30 minutes (maximum 20 per account) and are removed by the existing daily MCP cleanup owner. Applied versions remain until project/account deletion. No new route, binding or secret is required. Validate default OAuth consent, scope isolation, stale/parallel applies, Studio conflicts and recovery against disposable local preview data. Do not infer production migration/deployment from local checks.

OAuth uses authorization codes with S256 PKCE and explicit consent. Access tokens expire after 15 minutes; refresh tokens expire after 30 days and rotate. REST keys are not accepted by MCP. The resource handler verifies live provider state, canonical issuer/audience, scope, consent and account on every request. Disconnecting an owned app removes its consent and tokens atomically. See the [MCP technical reference](../mcp-validation.md#technical-reference) for authorization and client behavior, and the [connection guide](../mcp.md) for user setup.

Keep `NEXT_PUBLIC_SITE_URL` consistent between build and runtime. It determines the canonical resource/issuer, allowed browser origin and cookie security. Hosted environments require HTTPS; local preview may explicitly use a loopback HTTP origin. The custom Worker serves `/.well-known/oauth-protected-resource` (including `/api/mcp`) and `/.well-known/oauth-authorization-server/api/auth` directly from shared public configuration; the route handler uses the same helper. These GET/HEAD documents contain no credentials and remain `no-store`. Exact provider-parity tests guard the metadata contract on development and production origins; unknown well-known routes retain the auth-handler fallback. Auth engines are reused per database binding and configuration, while session/token/consent/ownership checks remain live on every request. Schema-validation gates always use a fresh engine. Keep OAuth POST routes under `/api/*` so the Worker page-method guard does not reject them; preserve the early `next-action` rejection.

MCP and OAuth POSTs have a 16 KiB streamed body limit. OAuth provider endpoints have durable per-IP limits, and MCP allows 600 HTTP requests/hour per account/client with an atomic D1 claim. Token rotation does not reset that budget. These are separate from public-page WAF limits and REST API-key budgets. All MCP responses and connection-management responses are `no-store`; never edge-cache authorization decisions or consent pages.

The custom Worker also rejects invalid MCP origins/query strings and returns missing-credential 401 challenges through a shared lightweight guard before Start. Supplied credentials always continue to live OAuth verification and request budgeting. Paged track reads serialize only the selected shapes/points, while design loading/normalization and authorization remain per request.

MCP requests reaching the Start handler log only `event: "mcp_request"`, method, status and duration. Keep tokens, codes, verifiers, consent queries, private identity output and raw exceptions out of logs. Protect the existing Better Auth secret: it secures signed consent queries and encrypted confidential-client secrets. Public native clients use PKCE without a client secret.

Run local migrations and the official SDK smoke client against Cloudflare preview, then validate browser consent, refresh, expiry, request budgets and owned disconnect. No remote binding is needed. The verified client uses the MCP 2025-11-25 OAuth profile with DCR; CIMD is not advertised. Local validation is not evidence of production availability or compatibility with untested clients. Record per-client, per-milestone results using the [MCP validation and release checklist](../mcp-validation.md), including failed checks and the exact deployed commit. The MCP issue and epic can close after their merged code passes the intended development-runtime acceptance; track production availability separately through the normal release process.

## Retention Cleanup

### Account activity

Authenticated browser use, successful sign-in, Better Auth session checks, and valid API-key use refresh `users.last_active_at` at most once every 24 hours. The existing session/user lookup avoids a write for recent activity; the update also checks persisted activity to prevent duplicate writes from concurrent requests. New accounts receive an initial timestamp through Better Auth. Activity tracking is operational account data and remains active when product analytics is disabled.

`isAccountInactive()` requires activity older than the caller's cutoff and no valid, non-expired session for the account. Unknown activity or session expiry prevents an inactivity classification. This guard protects long-lived sessions even if activity recording fails or the timestamp is stale. Admin `lastLoginAt` continues to mean the latest session creation time. This foundation does not schedule warnings or delete inactive accounts; those lifecycle steps remain separate work.

### Scheduled cleanup

Shares become invalid when `expires_at` is reached, but they are not deleted immediately.
API keys are managed by Better Auth. Revoked keys are deleted through the API Key plugin, and expired key records are removed by scheduled cleanup after the retention window.

The Worker runs scheduled cleanup and removes:

- inactive accounts after twelve calendar months, acknowledged warnings and the promised grace period
- gallery preview objects recorded by the shared deletion lifecycle
- shares revoked more than 7 days ago, based on `revoked_at`
- temporary shares expired for more than 7 days, based on `expires_at`
- API keys that have been expired for more than 90 days
- OAuth access/refresh tokens expired for more than 30 days, expired OAuth codes/assertions older than one day, stale auth/MCP counters and unowned OAuth clients older than 30 days without grants or tokens
- raw product events whose per-row 180-day expiry has passed (with a legacy created-at fallback)
- privacy-minimized daily product metric aggregates older than 24 months
- privacy-minimized daily localization-demand aggregates older than 24 months

Active published shares are never selected by share cleanup.

The six general retention owners run concurrently at 00:00 UTC and settle independently. Account/media cleanup runs separately at minute 15 of every hour, and account warnings at minute 30, and team ownership succession at minute 45. Each schedule has its own invocation budget; the scheduled handler selects tasks using the controller cron expression and scheduled UTC minute, and rejects unknown schedules. It uses scheduled time rather than actual invocation time so delayed delivery still selects the intended owner. Within the product-event task, daily aggregation completes before expired raw events are deleted. If aggregation fails or still has recoverable backfill work, raw-event deletion is skipped for that run so a retry cannot lose an unaggregated period. Each task emits one privacy-safe JSON log with `event: "scheduled_cleanup_task"`, its `task`, `status`, `deleted_rows`, `duration_ms`, `cron`, and `scheduled_at`. Account-notice logs additionally report `notice_health`; sends are never counted as deleted rows. Product-event success logs also report the bounded aggregation health: aggregated days and rows, last complete day, remaining or unrecoverable backfill days, and aggregate rows deleted. A gap older than raw retention marks metric coverage invalid instead of silently inventing or comparing missing history. Failures additionally include the error name and a single-line, length-limited message, but never a share token, API key, session identifier, email address, or event payload. A final `scheduled_cleanup_summary` log reports the task counts and total deleted rows.

If one task fails, the remaining tasks still finish and report their results. The scheduled handler rejects only after all tasks have settled so Cloudflare records the cron invocation as failed. Retrying is safe: metric rows use deterministic keys with upserts, and data cleanup queries are threshold-based `DELETE` operations. Account-notice retry behavior follows the bounded provider window described above. Aggregation catches up at no more than seven complete UTC days per invocation and the query helper combines stored daily snapshots with only today's small live raw-event window.

The per-schedule resource-budget regression (`tests/lib/server/scheduled-cleanup-budget.test.ts`) exercises all eight real cleanup owners against migrated SQLite, including full notice/removal/media queues and seven days of metric backfill. For each schedule it counts individual SQL statements, even within D1 batches, plus outbound mail and R2 operations against a conservative combined ceiling of 50, and checks that subsequent runs drain the durable account/media/notice backlog. This protects request/query counts; it does not prove the hosted 10 ms CPU allowance. Inspect deployed invocation logs and queue progress after deployment, especially when increasing any batch size or adding an owner.

Two cron expressions are configured in `cloudflare.config.ts`: `0 0 * * *` for general retention and `15,30,45 * * * *` for the three hourly executions. The scheduled minute selects accounts/media at 15 warnings at 30, or team succession at 45. This uses two triggers per environment (four for development and production combined); Workers Free currently permits five triggers per account, so check total account usage before deployment. Metric aggregation remains at UTC midnight, when the previous UTC day is complete. To test the scheduled cleanup locally, start the local Worker and call the scheduled route from a second terminal.

```bash
npm run dev
curl "http://localhost:8787/cdn-cgi/local/scheduled?cron=0+0+*+*+*&format=json"
# Fixed UTC scheduled times select each hourly owner regardless of the current clock.
curl "http://localhost:8787/cdn-cgi/local/scheduled?cron=15,30+*+*+*+*&time=1792498500000&format=json"
curl "http://localhost:8787/cdn-cgi/local/scheduled?cron=15,30+*+*+*+*&time=1792499400000&format=json"
```

Cloudflare documents scheduled handler testing and cron triggers here:

- https://developers.cloudflare.com/workers/runtime-apis/handlers/scheduled/
- https://developers.cloudflare.com/workers/configuration/cron-triggers/

## Resource efficiency

Keep reads, writes, Worker CPU, requests and storage separate when investigating a Cloudflare warning. D1 counts rows scanned, including indexed reads, rather than just the rows returned. Use `npx cf d1 insights queries --database-id 875a18b9-ce1a-4e29-ac76-d0dc950dc574 --order-by rows_read` (and the development database separately) to identify expensive query families before changing indexes or caching. Also sort by `executions` to distinguish repeated work from an expensive individual query. Local D1 does not expose production-equivalent row-read accounting; query counts and local timings are regression signals, not a measured production saving.

| Surface                      | Resource controls                                                                                                                                                                                                                                     |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public site and Studio shell | Versioned assets bypass the Worker; document shells render per request and remain no-store. Hashed `/assets/` files use immutable browser caching. Local editing, autosave and restore points stay in the browser.                                    |
| Dashboard                    | Product metric series read completed days from stored aggregates. The explorer does not calculate unused live values. The cockpit computes its three visible live metrics together once per request.                                                  |
| Share pages                  | Metadata and content share request-scoped resolution and design serialization. Every new request rechecks the current share state; revocation and expiry must not depend on a persistent page-data cache.                                             |
| Authenticated APIs           | Authorization and API-key rate limits remain authoritative on every request. Do not cache account responses or share access decisions publicly to reduce reads.                                                                                       |
| Telemetry and retention      | Browser-session deduplication limits repeat analytics events; account activity writes are throttled to once per 24 hours. Daily cleanup retains bounded event history and metric aggregates. The newly matured retention cohort updates only MTR-005. |
| Viewer and artwork designer  | Separate static-asset sites require no database or application Worker for ordinary page/asset delivery. Fingerprinted bundles can be immutable; HTML and unversioned entry points must revalidate.                                                    |
| Obstacle assets              | R2 serves stable texture and manifest URLs through its custom domain with the collection's existing five-minute cache contract. Preserve that update contract rather than marking replaceable URLs immutable.                                         |

Run `npx vitest run tests/lib/server/metrics-read-budget.test.ts` when changing metric consumers. It exercises the actual cockpit/explorer queries against migrated SQLite, enforces one/zero live calculations, and checks historical ranges, dimensions, fresh request data, UTC-day changes and retention-only cohort updates. After deploying, compare D1 Insights over a similar traffic period; a successful build does not establish a production usage reduction.

## Team integration authorization

Apply `0034_team_integration_context.sql` before deploying team REST/MCP access. It binds pending and applied MCP proposals to their original context; existing records remain personal. Existing credentials, OAuth defaults and share/package schemas keep their behavior. New team API keys require an exact `team_id` query parameter; MCP clients must explicitly request and receive `teams:access` consent and select `team_id` per tool call. Membership, role, key selection and revision checks remain live and use the shared Studio lease table. Individual credentials only; no new secrets or bindings. The session-only `PATCH /api/account/api-keys/[keyId]` endpoint edits project scope on an existing key through Better Auth, rechecking current project ownership/team membership and recording `api_key.access_updated`; it preserves the key hash, expiry and permissions.

Keep `/api/v1/projects` and project subroutes under existing bearer authentication, API request budgets and WAF protections. New POST/PUT/DELETE and `/editing` operations are private/no-store. Do not add them to public or cookie-auth exemptions. Streamed body limits are 2 MiB for drafts/designs and 4 KiB for editing/archive commands. Apply migrations locally and run the real SQLite/SDK authorization tests plus Cloudflare preview before activation. Remote deployment and real assistant client acceptance remain separate from local validation.

## Team ownership lifecycle

Apply `0035_team_ownership_lifecycle.sql` before deploying ownership transfer/deletion. It reassigns existing team publication attribution to the current owner, permits only the atomic accepted-member transfer command, and purges the reviewed team’s public/private records through a guarded deletion trigger. The existing media deletion queue retries R2 cleanup in the hourly account/media job; D1 deletion and public revocation are immediate, with no recovery period. Voluntary/direct account deletion retains its last-owner guard; automatic inactivity deletion uses the recovery workflow introduced by migration 0036. No new bindings, secrets, scheduled jobs, feature flags or API exemptions are needed.

`POST /api/teams` retains same-origin browser-session authorization, no-store responses and the streamed 4 KiB command cap. Transfer requires the current owner and a verified, accepted member below the five-owned-team limit. Deletion rechecks the owner, exact team name and reviewed counts in the destructive SQL statement. Lifecycle audit records contain actor/member IDs and counts, never invitation tokens or project contents. Local team selections are cleared on logout; confirmed access loss clears the private canvas, undo history, recovery data and queued saves. Offline failures still allow recovery until live access is known to be lost. Previously exported files are outside that cleanup boundary.

### Team ownership recovery rollout

Apply migration `0036_team_inactivity_succession.sql` before deploying inactive-owner succession, and announce the policy first. Existing owner notice records are reset for a full new warning cycle; migration itself does not delete content. The existing hourly cron expression includes minute 45, with no additional trigger or binding. Read [team ownership recovery](../pva/team-ownership-recovery.md) for administrator owner corrections, notice reconciliation, query budgets, reminder holds and irreversible cleanup. The new authenticated routes are `/api/teams/succession` (private member/admin data and trusted-origin commands) and `/api/admin/teams` (administrator directory and trusted-origin owner corrections), plus `/dashboard/teams` (admin only); retain existing auth/API WAF protections. No anonymous or published-share access is granted by a recovery URL.

## Static UI preview target

Vercel is configured through `vercel.json` as a static UI preview using `npm run build:ui-preview` and `dist/client`. It overrides the former Next.js preset for this repository without changing Cloudflare deployment configuration. SPA fallback supports direct public/Studio URLs. The preview has no server functions, D1/R2 access or account sessions; unavailable API routes return 503. See [Static UI previews](../../CONTRIBUTING.md#static-ui-previews) for supported flows and validation boundaries.
