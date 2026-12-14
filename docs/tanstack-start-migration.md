# TanStack Start migration (#1179)

Base: `33ae3aec` (latest main at migration start). This branch is not approved for deployment or merge.

## Baseline

- [x] Inventory current routes and framework imports (below).
- [x] Full tests: 280 files / 1906 assertions passed. Happy DOM teardown reported an unhandled AbortError; retain and investigate during acceptance.
- [x] Localization integrity: zero issues, 168 intentional English fallbacks; hardcoded scan: zero new issues.
- [x] Existing formatting passed.
- [ ] Baseline production build and visual captures.

## Implementation gates

- [ ] Runtime, Worker guards/schedules, local bindings and build/deploy configuration.
- [ ] All page/layout loaders, metadata, errors and special routes.
- [ ] HTTP contracts, auth, server functions and request context.
- [ ] Browser navigation, lazy editor/viewer boundaries and localization.
- [ ] Remove Next/Vinext runtime, configuration, scripts and test mocks.
- [ ] Complete checks, Cloudflare packages, bundle separation/size.
- [ ] Local browser acceptance, sessions/team/share/REST/MCP and visual comparison.
- [ ] Contributor/deployment/rollback documentation and draft PR.

## Route inventory

| Source | Kind | Migrated |
| --- | --- | --- |
| `src/app/.well-known/[...discovery]/route.ts` | route | [ ] |
| `src/app/api/account/api-keys/[keyId]/route.ts` | route | [ ] |
| `src/app/api/account/api-keys/route.ts` | route | [ ] |
| `src/app/api/account/mcp-connections/[consentId]/route.ts` | route | [ ] |
| `src/app/api/account/mcp-connections/route.ts` | route | [ ] |
| `src/app/api/account/session/route.ts` | route | [ ] |
| `src/app/api/admin/teams/route.ts` | route | [ ] |
| `src/app/api/auth/[...all]/route.ts` | route | [ ] |
| `src/app/api/dashboard/api-keys/[keyId]/route.ts` | route | [ ] |
| `src/app/api/dashboard/metrics/maintenance/route.ts` | route | [ ] |
| `src/app/api/dashboard/shares/[token]/route.ts` | route | [ ] |
| `src/app/api/dashboard/users/[userId]/route.ts` | route | [ ] |
| `src/app/api/dashboard/users/route.ts` | route | [ ] |
| `src/app/api/docs/route.ts` | route | [ ] |
| `src/app/api/embed-referrers/route.ts` | route | [ ] |
| `src/app/api/layout-presets/[presetId]/route.ts` | route | [ ] |
| `src/app/api/layout-presets/route.ts` | route | [ ] |
| `src/app/api/localization-demand/route.ts` | route | [ ] |
| `src/app/api/mcp/route.ts` | route | [ ] |
| `src/app/api/product-events/preference/route.ts` | route | [ ] |
| `src/app/api/product-events/route.ts` | route | [ ] |
| `src/app/api/projects/[projectId]/route.ts` | route | [ ] |
| `src/app/api/projects/route.ts` | route | [ ] |
| `src/app/api/shares/[token]/route.ts` | route | [ ] |
| `src/app/api/shares/route.ts` | route | [ ] |
| `src/app/api/team-projects/editing/route.ts` | route | [ ] |
| `src/app/api/team-projects/publication/route.ts` | route | [ ] |
| `src/app/api/team-projects/route.ts` | route | [ ] |
| `src/app/api/teams/route.ts` | route | [ ] |
| `src/app/api/teams/succession/route.ts` | route | [ ] |
| `src/app/api/v1/me/route.ts` | route | [ ] |
| `src/app/api/v1/openapi.json/route.ts` | route | [ ] |
| `src/app/api/v1/projects/[projectId]/editing/route.ts` | route | [ ] |
| `src/app/api/v1/projects/[projectId]/overlay/route.ts` | route | [ ] |
| `src/app/api/v1/projects/[projectId]/route.ts` | route | [ ] |
| `src/app/api/v1/projects/[projectId]/track/route.ts` | route | [ ] |
| `src/app/api/v1/projects/[projectId]/viewer-snapshot/route.ts` | route | [ ] |
| `src/app/api/v1/projects/route.ts` | route | [ ] |
| `src/app/bio/page.tsx` | page | [ ] |
| `src/app/contact/page.tsx` | page | [ ] |
| `src/app/dashboard/api-keys/page.tsx` | page | [ ] |
| `src/app/dashboard/audit/page.tsx` | page | [ ] |
| `src/app/dashboard/email-preview/page.tsx` | page | [ ] |
| `src/app/dashboard/layout.tsx` | layout | [ ] |
| `src/app/dashboard/metrics/page.tsx` | page | [ ] |
| `src/app/dashboard/metrics/planning/page.tsx` | page | [ ] |
| `src/app/dashboard/metrics/year-in-numbers/page.tsx` | page | [ ] |
| `src/app/dashboard/page.tsx` | page | [ ] |
| `src/app/dashboard/shares/page.tsx` | page | [ ] |
| `src/app/dashboard/teams/page.tsx` | page | [ ] |
| `src/app/dashboard/users/page.tsx` | page | [ ] |
| `src/app/embed/[token]/page.tsx` | page | [ ] |
| `src/app/embed/layout.tsx` | layout | [ ] |
| `src/app/error.tsx` | error | [ ] |
| `src/app/layout.tsx` | layout | [ ] |
| `src/app/login/layout.tsx` | layout | [ ] |
| `src/app/login/magic-link/page.tsx` | page | [ ] |
| `src/app/login/page.tsx` | page | [ ] |
| `src/app/mcp/connections/page.tsx` | page | [ ] |
| `src/app/mcp/consent/page.tsx` | page | [ ] |
| `src/app/mcp/layout.tsx` | layout | [ ] |
| `src/app/not-found.tsx` | not-found | [ ] |
| `src/app/page.tsx` | page | [ ] |
| `src/app/privacy/layout.tsx` | layout | [ ] |
| `src/app/privacy/page.tsx` | page | [ ] |
| `src/app/robots.ts` | robots | [ ] |
| `src/app/share/[token]/layout.tsx` | layout | [ ] |
| `src/app/share/[token]/not-found.tsx` | not-found | [ ] |
| `src/app/share/[token]/page.tsx` | page | [ ] |
| `src/app/share/layout.tsx` | layout | [ ] |
| `src/app/sitemap.ts` | sitemap | [ ] |
| `src/app/studio/layout.tsx` | layout | [ ] |
| `src/app/studio/open/[projectId]/route.ts` | route | [ ] |
| `src/app/studio/page.tsx` | page | [ ] |
| `src/app/teams/invitation/[invitationId]/page.tsx` | page | [ ] |
| `src/app/terms/layout.tsx` | layout | [ ] |
| `src/app/terms/page.tsx` | page | [ ] |

## Framework dependency inventory

```text
package.json:11:    "preview": "npm run build:vinext && vite preview --port 8787 --strictPort",
package.json:28:    "build:vinext": "node scripts/build_vinext.mjs",
package.json:29:    "deploy:vinext": "node scripts/deploy_vinext.mjs"
package.json:69:    "next-intl": "^4.13.0",
package.json:115:    "vinext": "1.4.8",
src/i18n/request.ts:1:import { getRequestConfig } from "next-intl/server";
src/i18n/request.ts:2:import { cookies, headers } from "next/headers";
wrangler.jsonc:3:  "main": "./vinext-worker.ts",
wrangler.jsonc:25:    "run_worker_first": ["/*", "!/_next/static/*"],
.github/workflows/deploy-prod.yaml:82:        run: npm run build:vinext -- production
.github/workflows/deploy-prod.yaml:89:        run: npm run deploy:vinext -- production
.github/workflows/deploy-dev.yaml:73:        run: npm run build:vinext -- dev
.github/workflows/deploy-dev.yaml:80:        run: npm run deploy:vinext -- dev
src/i18n/ClientLanguageProvider.tsx:4:import { NextIntlClientProvider } from "next-intl";
vite.config.mts:3:import vinext from "vinext";
vite.config.mts:7:    vinext(),
src/i18n/LanguageProvider.tsx:1:import { NextIntlClientProvider } from "next-intl";
src/i18n/LanguageProvider.tsx:2:import { getLocale } from "next-intl/server";
scripts/check_worker_size.mjs:7:  process.argv[2] ?? ".open-next/server-functions/default/handler.mjs";
src/hooks/editor/useEditorProjects.ts:4:import { useTranslations } from "next-intl";
scripts/deploy_vinext.mjs:19:    "Usage: npm run deploy:vinext -- <dev|production> [--dry-run]"
scripts/deploy_vinext.mjs:44:  const directory = mkdtempSync(join(tmpdir(), "trackdraw-vinext-"));
src/lib/server/api-v1.ts:3:import { NextResponse } from "next/server";
.github/workflows/linting.yaml:73:      - name: Build vinext for Cloudflare
.github/workflows/linting.yaml:74:        run: npm run build:vinext -- production
.github/workflows/linting.yaml:78:        run: npm run deploy:vinext -- production --dry-run
src/hooks/useShareUrl.ts:6:import { useParams } from "next/navigation";
src/components/data-table/DataTableFacetFilter.tsx:5:import { useTranslations } from "next-intl";
src/components/data-table/DataTablePagination.tsx:5:import { useTranslations } from "next-intl";
src/components/DesktopModal.tsx:6:import { useTranslations } from "next-intl";
src/components/map-reference/MapReferenceDialog.tsx:14:import { useTranslations } from "next-intl";
src/components/editor/EditorViewDivider.tsx:5:import { useTranslations } from "next-intl";
src/components/editor/MobileAppMenu.tsx:3:import Link from "next/link";
src/components/editor/MobileAppMenu.tsx:17:import { useTranslations } from "next-intl";
src/components/mcp/consent.tsx:4:import Link from "next/link";
src/components/mcp/consent.tsx:5:import Image from "next/image";
src/components/mcp/consent.tsx:6:import { useTranslations } from "next-intl";
src/components/editor/EditorStarterOverlay.tsx:3:import dynamic from "next/dynamic";
src/components/editor/EditorStarterOverlay.tsx:5:import { useTranslations } from "next-intl";
src/components/landing/HomePage.tsx:3:import { useTranslations } from "next-intl";
src/components/landing/HomePage.tsx:13:import Link from "next/link";
src/components/mcp/connections.tsx:4:import Link from "next/link";
src/components/mcp/connections.tsx:6:import { useLocale, useTranslations } from "next-intl";
src/components/mcp/connection-guide-link.tsx:4:import { useTranslations } from "next-intl";
src/components/landing/RelatedToolsSection.tsx:4:import { useTranslations } from "next-intl";
src/components/editor/PerformanceHud.tsx:4:import { useTranslations } from "next-intl";
src/components/landing/PricingSection.tsx:4:import Link from "next/link";
src/components/landing/PricingSection.tsx:6:import { useTranslations } from "next-intl";
src/components/landing/CollaborationSection.tsx:4:import Link from "next/link";
src/components/landing/CollaborationSection.tsx:5:import { useTranslations } from "next-intl";
src/components/LanguagePicker.tsx:12:import { useRouter } from "next/navigation";
src/components/LanguagePicker.tsx:14:import { useTranslations } from "next-intl";
src/components/landing/ContactPage.tsx:3:import Link from "next/link";
src/components/landing/ContactPage.tsx:18:import { useTranslations } from "next-intl";
src/components/landing/Footer.tsx:3:import Link from "next/link";
src/components/landing/Footer.tsx:4:import Image from "next/image";
src/components/landing/Footer.tsx:18:import { useTranslations } from "next-intl";
src/components/landing/Screenshot.tsx:4:import { useTranslations } from "next-intl";
src/components/inspector/views/single-shape.tsx:75:import { useTranslations } from "next-intl";
src/components/landing/PublicSiteHeader.tsx:3:import Image from "next/image";
src/components/landing/PublicSiteHeader.tsx:4:import Link from "next/link";
src/components/landing/PublicSiteHeader.tsx:5:import { useTranslations } from "next-intl";
src/components/inspector/views/project-layout.tsx:53:import { useTranslations } from "next-intl";
src/components/inspector/views/polyline/PolylineWaypointList.tsx:13:import { useTranslations } from "next-intl";
src/components/inspector/views/multi-selection.tsx:60:import { useTranslations } from "next-intl";
src/components/inspector/views/list-panel.tsx:5:import { useTranslations } from "next-intl";
src/components/inspector/ElevationPanel.tsx:11:import { useTranslations } from "next-intl";
src/components/inspector/PreflightSummary.tsx:10:import { useTranslations } from "next-intl";
src/components/inspector/ElevationChart.tsx:12:import { useTranslations } from "next-intl";
src/components/inspector/Inspector.tsx:30:import { useTranslations } from "next-intl";
src/components/inspector/catalog/CatalogTypeSection.tsx:23:import { useTranslations } from "next-intl";
src/components/inspector/sections/GateDimensionFields.tsx:8:import { useTranslations } from "next-intl";
src/components/inspector/sections/BarrierSection.tsx:5:import { useTranslations } from "next-intl";
src/components/inspector/sections/LadderSection.tsx:3:import { useTranslations } from "next-intl";
src/components/inspector/sections/LabelSection.tsx:5:import { useTranslations } from "next-intl";
src/components/inspector/sections/AppearanceSection.tsx:8:import Image from "next/image";
src/components/inspector/sections/AppearanceSection.tsx:10:import { useTranslations } from "next-intl";
src/components/VersionTag.tsx:3:import Link from "next/link";
src/components/VersionTag.tsx:4:import { useTranslations } from "next-intl";
src/components/inspector/sections/ConeDimensionFields.tsx:2:import { useTranslations } from "next-intl";
src/components/inspector/sections/StartFinishDimensionFields.tsx:6:import { useTranslations } from "next-intl";
src/app/share/ShareRevoked.tsx:3:import { getTranslations } from "next-intl/server";
src/components/inspector/sections/DiveGateDimensionFields.tsx:11:import { useTranslations } from "next-intl";
src/app/share/layout.tsx:2:import { getTranslations } from "next-intl/server";
src/components/inspector/sections/PolylineSection.tsx:4:import { useTranslations } from "next-intl";
src/app/share/ShareViewer.tsx:3:import dynamic from "next/dynamic";
src/app/share/ShareViewer.tsx:4:import Link from "next/link";
src/app/share/ShareViewer.tsx:5:import { usePathname, useSearchParams } from "next/navigation";
src/app/share/ShareViewer.tsx:7:import { useTranslations } from "next-intl";
src/components/inspector/sections/FlagDimensionFields.tsx:6:import { useTranslations } from "next-intl";
src/app/share/ShareError.tsx:3:import { getTranslations } from "next-intl/server";
src/components/inspector/sections/TowerSection.tsx:2:import { useTranslations } from "next-intl";
src/components/MeasurementUnitToggle.tsx:4:import { useTranslations } from "next-intl";
src/app/share/[token]/not-found.tsx:2:import { getTranslations } from "next-intl/server";
src/app/share/[token]/page.tsx:1:import { notFound } from "next/navigation";
src/components/bio/BioTrackViewer.tsx:4:import { useTranslations } from "next-intl";
src/app/share/[token]/layout.tsx:2:import { getTranslations } from "next-intl/server";
src/components/bio/BioPage.tsx:3:import Image from "next/image";
src/components/bio/BioPage.tsx:4:import Link from "next/link";
src/components/bio/BioPage.tsx:5:import dynamic from "next/dynamic";
src/components/bio/BioPage.tsx:7:import { useTranslations } from "next-intl";
src/app/share/SharePageStatus.tsx:2:import Image from "next/image";
src/app/share/SharePageStatus.tsx:3:import Link from "next/link";
src/components/editor/DesktopInspectorPanel.tsx:3:import dynamic from "next/dynamic";
src/components/editor/DesktopInspectorPanel.tsx:5:import { useTranslations } from "next-intl";
src/app/share/ShareViewerLoading.tsx:3:import { useTranslations } from "next-intl";
src/components/editor/SaveAsPresetDialog.tsx:6:import { useTranslations } from "next-intl";
src/app/share/ShareExpired.tsx:2:import { getTranslations } from "next-intl/server";
src/components/editor/CommandPalette.tsx:24:import { useTranslations } from "next-intl";
src/app/not-found.tsx:1:import Image from "next/image";
src/app/not-found.tsx:2:import Link from "next/link";
src/app/not-found.tsx:4:import { getTranslations } from "next-intl/server";
src/components/editor/useAccountProjectSync.ts:5:import { useLocale, useTranslations } from "next-intl";
src/app/login/page.tsx:4:import Image from "next/image";
src/app/login/page.tsx:5:import Link from "next/link";
src/app/login/page.tsx:6:import { useTranslations } from "next-intl";
src/components/editor/LayoutPresetPicker.tsx:4:import { useTranslations } from "next-intl";
src/app/login/layout.tsx:2:import { getTranslations } from "next-intl/server";
src/components/SidebarDialog.tsx:10:import { useTranslations } from "next-intl";
src/app/login/magic-link/page.tsx:3:import { getTranslations } from "next-intl/server";
src/components/ProductAnalyticsControl.tsx:4:import { useTranslations } from "next-intl";
src/app/login/magic-link/MagicLinkConfirm.tsx:4:import Image from "next/image";
src/app/login/magic-link/MagicLinkConfirm.tsx:5:import Link from "next/link";
src/app/login/magic-link/MagicLinkConfirm.tsx:6:import { useSearchParams } from "next/navigation";
src/app/login/magic-link/MagicLinkConfirm.tsx:7:import { useTranslations } from "next-intl";
src/components/editor/StatusBar.tsx:21:import { useTranslations } from "next-intl";
scripts/build_vinext.mjs:5:  throw new Error("Usage: npm run build:vinext -- [local|dev|production]");
src/components/editor/ViewModeSwitch.tsx:4:import { useTranslations } from "next-intl";
src/components/editor/mobile/EditorMobilePanels.tsx:4:import Link from "next/link";
src/components/editor/mobile/EditorMobilePanels.tsx:25:import { useTranslations } from "next-intl";
src/components/dialogs/CompleteProfileDialog.tsx:4:import { useTranslations } from "next-intl";
src/components/editor/EditorDialogsHost.tsx:3:import dynamic from "next/dynamic";
src/components/editor/EditorDialogsHost.tsx:5:import { useTranslations } from "next-intl";
src/components/editor/mobile/ToolsControls.tsx:5:import { useTranslations } from "next-intl";
src/components/editor/Header.tsx:3:import dynamic from "next/dynamic";
src/components/editor/Header.tsx:4:import Image from "next/image";
src/components/editor/Header.tsx:5:import Link from "next/link";
src/components/editor/Header.tsx:8:import { useTranslations } from "next-intl";
src/components/editor/StarterFlow.tsx:5:import { useTranslations } from "next-intl";
src/components/editor/ElementPlacementControl.tsx:6:import { useTranslations } from "next-intl";
src/components/dialogs/ShareDialog.tsx:4:import { useTranslations } from "next-intl";
src/components/dialogs/ShareDialog.tsx:6:import { useSearchParams } from "next/navigation";
src/components/editor/mobile/ViewControls.tsx:3:import Link from "next/link";
src/components/editor/mobile/ViewControls.tsx:5:import { useTranslations } from "next-intl";
src/components/editor/AccountMenu.tsx:3:import Link from "next/link";
src/components/editor/AccountMenu.tsx:17:import { useTranslations } from "next-intl";
src/components/dialogs/ProjectVersionConflictDialog.tsx:6:import { useTranslations } from "next-intl";
src/components/editor/mobile/MultiSelectOverlay.tsx:5:import { useTranslations } from "next-intl";
src/app/terms/page.tsx:3:import Link from "next/link";
src/app/terms/page.tsx:4:import { useTranslations } from "next-intl";
src/components/editor/mobile/PathBuilderOverlay.tsx:5:import { useTranslations } from "next-intl";
src/components/editor/EditorShell.tsx:3:import dynamic from "next/dynamic";
src/components/editor/EditorShell.tsx:5:import { usePathname, useRouter, useSearchParams } from "next/navigation";
src/components/editor/EditorShell.tsx:7:import { useLocale, useTranslations } from "next-intl";
src/components/dialogs/ProjectManager/SharesTab.tsx:7:import { useTranslations } from "next-intl";
src/components/editor/EditorWorkspace.tsx:3:import dynamic from "next/dynamic";
src/components/editor/EditorWorkspace.tsx:4:import { useTranslations } from "next-intl";
src/components/dialogs/ProjectManager/RestoreTab.tsx:10:import { useTranslations } from "next-intl";
src/app/studio/open/[projectId]/route.ts:2:import { NextResponse } from "next/server";
src/components/editor/viewer/EditorShell.tsx:3:import dynamic from "next/dynamic";
src/components/editor/viewer/EditorShell.tsx:4:import { usePathname, useRouter, useSearchParams } from "next/navigation";
src/components/editor/viewer/EditorShell.tsx:13:import { useTranslations } from "next-intl";
src/app/embed/EmbedViewer.tsx:3:import dynamic from "next/dynamic";
src/app/embed/EmbedViewer.tsx:4:import Link from "next/link";
src/app/embed/EmbedViewer.tsx:6:import { useTranslations } from "next-intl";
src/components/dialogs/ProjectManager/DeviceTab.tsx:4:import { useTranslations } from "next-intl";
src/app/studio/page.tsx:4:import dynamic from "next/dynamic";
src/app/studio/page.tsx:5:import { useSearchParams } from "next/navigation";
src/app/embed/EmbedUnavailable.tsx:1:import Image from "next/image";
src/app/embed/EmbedUnavailable.tsx:2:import Link from "next/link";
src/app/embed/EmbedUnavailable.tsx:4:import { getTranslations } from "next-intl/server";
src/components/editor/viewer/Header.tsx:3:import Image from "next/image";
src/components/editor/viewer/Header.tsx:4:import Link from "next/link";
src/components/editor/viewer/Header.tsx:6:import { useTranslations } from "next-intl";
src/app/api/shares/route.ts:2:import { NextResponse } from "next/server";
src/app/embed/layout.tsx:2:import { getTranslations } from "next-intl/server";
src/components/editor/viewer/MobilePanels.tsx:3:import Link from "next/link";
src/components/editor/viewer/MobilePanels.tsx:5:import { useTranslations } from "next-intl";
src/components/dialogs/ProjectManager/TeamLibrary.tsx:3:import Link from "next/link";
src/components/dialogs/ProjectManager/TeamLibrary.tsx:4:import { useTranslations } from "next-intl";
src/app/privacy/page.tsx:3:import Link from "next/link";
src/app/privacy/page.tsx:4:import { useTranslations } from "next-intl";
src/components/editor/StudioDialogsProvider.tsx:11:import { useSearchParams } from "next/navigation";
src/app/api/shares/[token]/route.ts:1:import { NextResponse } from "next/server";
src/components/editor/useStarterExperience.ts:4:import { useTranslations } from "next-intl";
src/app/api/team-projects/route.ts:1:import { NextResponse } from "next/server";
src/app/api/localization-demand/route.ts:1:import { NextResponse } from "next/server";
src/components/dialogs/ProjectManager/AccountTab.tsx:5:import { useTranslations } from "next-intl";
src/app/api/projects/route.ts:1:import { NextResponse } from "next/server";
src/components/editor/Toolbar.tsx:3:import dynamic from "next/dynamic";
src/components/editor/Toolbar.tsx:4:import Image from "next/image";
src/components/editor/Toolbar.tsx:5:import Link from "next/link";
src/components/editor/Toolbar.tsx:33:import { useTranslations } from "next-intl";
src/app/error.tsx:3:import Link from "next/link";
src/app/error.tsx:5:import { useTranslations } from "next-intl";
src/app/api/product-events/route.ts:1:import { NextResponse } from "next/server";
src/app/api/team-projects/editing/route.ts:1:import { NextResponse } from "next/server";
src/components/dialogs/ProjectManager/MoveProject.tsx:16:import { useTranslations } from "next-intl";
src/app/api/account/session/route.ts:1:import { NextResponse } from "next/server";
src/app/api/product-events/preference/route.ts:1:import { NextResponse } from "next/server";
src/app/api/team-projects/publication/route.ts:1:import { NextResponse } from "next/server";
src/app/api/projects/[projectId]/route.ts:1:import { NextResponse } from "next/server";
src/app/api/embed-referrers/route.ts:1:import { NextResponse } from "next/server";
src/components/dialogs/ProjectManager/shared.tsx:5:import { useTranslations } from "next-intl";
src/types/cloudflare-workers.d.ts:1:// The vinext Worker imports the native bindings module at runtime.
src/app/dashboard/page.tsx:1:import Link from "next/link";
src/app/dashboard/page.tsx:2:import { headers } from "next/headers";
src/app/dashboard/page.tsx:3:import { notFound } from "next/navigation";
src/app/dashboard/page.tsx:19:import { getLocale, getTranslations } from "next-intl/server";
src/app/api/account/api-keys/[keyId]/route.ts:4:import { NextResponse } from "next/server";
src/app/api/admin/teams/route.ts:1:import { NextResponse } from "next/server";
src/app/api/account/api-keys/route.ts:3:import { NextResponse } from "next/server";
src/components/dialogs/ProjectManager/index.tsx:18:import { useTranslations } from "next-intl";
src/app/api/v1/openapi.json/route.ts:1:import { NextResponse } from "next/server";
src/app/api/layout-presets/route.ts:1:import { NextResponse } from "next/server";
src/app/api/teams/route.ts:1:import { NextResponse } from "next/server";
src/app/dashboard/shares/page.tsx:2:import { headers } from "next/headers";
src/app/dashboard/shares/page.tsx:3:import { notFound } from "next/navigation";
src/app/dashboard/shares/page.tsx:5:import { getTranslations } from "next-intl/server";
src/app/api/layout-presets/[presetId]/route.ts:1:import { NextResponse } from "next/server";
src/app/api/dashboard/shares/[token]/route.ts:1:import { NextResponse } from "next/server";
src/components/dialogs/ImportDialog.tsx:15:import { useTranslations } from "next-intl";
src/app/dashboard/shares/columns.tsx:3:import Link from "next/link";
src/app/api/teams/succession/route.ts:1:import { NextResponse } from "next/server";
src/components/dialogs/ConfirmationDialog.tsx:5:import { useTranslations } from "next-intl";
src/app/api/dashboard/api-keys/[keyId]/route.ts:1:import { NextResponse } from "next/server";
src/app/api/dashboard/metrics/maintenance/route.ts:1:import { NextResponse } from "next/server";
src/app/api/dashboard/users/[userId]/route.ts:1:import { NextResponse } from "next/server";
src/components/teams/TeamRoleSelect.tsx:3:import { useTranslations } from "next-intl";
src/components/dialogs/KeyboardShortcutsDialog.tsx:5:import { useTranslations } from "next-intl";
src/app/dashboard/email-preview/page.tsx:2:import { headers } from "next/headers";
src/app/dashboard/email-preview/page.tsx:3:import { notFound } from "next/navigation";
src/app/dashboard/email-preview/page.tsx:4:import { getTranslations } from "next-intl/server";
src/components/teams/TeamMembersPreview.tsx:3:import { useTranslations } from "next-intl";
src/components/ThemeToggle.tsx:4:import { useTranslations } from "next-intl";
src/components/teams/InvitationPage.tsx:3:import Link from "next/link";
src/components/teams/InvitationPage.tsx:4:import { useTranslations } from "next-intl";
src/components/teams/TeamForms.tsx:6:import { useTranslations } from "next-intl";
src/components/teams/TeamName.tsx:5:import { useTranslations } from "next-intl";
src/components/dashboard/UsersManager.tsx:3:import Link from "next/link";
src/components/dashboard/UsersManager.tsx:5:import { useTranslations } from "next-intl";
src/components/dialogs/NewProjectDialog.tsx:12:import { useTranslations } from "next-intl";
src/components/teams/TeamProjectWorkspace.tsx:2:import dynamic from "next/dynamic";
src/components/teams/TeamProjectWorkspace.tsx:4:import Link from "next/link";
src/components/teams/TeamProjectWorkspace.tsx:5:import { useRouter } from "next/navigation";
src/components/teams/TeamProjectWorkspace.tsx:18:import { useTranslations } from "next-intl";
src/components/teams/TeamSuccession.tsx:3:import { useTranslations } from "next-intl";
src/components/dashboard/DailyCockpit.tsx:1:import Link from "next/link";
src/components/dashboard/DailyCockpit.tsx:2:import { getLocale, getTranslations } from "next-intl/server";
src/components/dashboard/MetricsDesignCharts.tsx:4:import Link from "next/link";
src/components/dashboard/MetricsDesignCharts.tsx:5:import { useLocale, useTranslations } from "next-intl";
src/components/teams/Invitations.tsx:2:import { useTranslations } from "next-intl";
src/components/teams/TeamActionConfirmation.tsx:3:import { useTranslations } from "next-intl";
src/components/dashboard/EmailPreviewWorkspace.tsx:4:import Link from "next/link";
src/components/dashboard/EmailPreviewWorkspace.tsx:6:import { useTranslations } from "next-intl";
src/components/teams/TeamDeletion.tsx:3:import { useTranslations } from "next-intl";
src/components/dialogs/AccountDialog/ProfileView.tsx:12:import { useTranslations } from "next-intl";
src/components/teams/TeamEmptyState.tsx:4:import { useTranslations } from "next-intl";
src/components/dashboard/MetricsAsides.tsx:3:import { useLocale, useTranslations } from "next-intl";
src/components/dashboard/AppSidebar.tsx:3:import Image from "next/image";
src/components/dashboard/AppSidebar.tsx:4:import Link from "next/link";
src/components/dashboard/AppSidebar.tsx:5:import { usePathname } from "next/navigation";
src/components/dashboard/AppSidebar.tsx:6:import { useTranslations } from "next-intl";
src/app/dashboard/teams/page.tsx:3:import { headers } from "next/headers";
src/app/dashboard/teams/page.tsx:4:import { notFound } from "next/navigation";
src/app/dashboard/teams/page.tsx:5:import { getTranslations } from "next-intl/server";
src/components/teams/TeamsView.tsx:4:import { useTranslations } from "next-intl";
src/components/dialogs/AccountDialog/index.tsx:17:import { useTranslations } from "next-intl";
src/components/dashboard/SiteHeader.tsx:3:import Link from "next/link";
src/components/dashboard/SiteHeader.tsx:4:import { useTranslations } from "next-intl";
src/components/dialogs/AccountDialog/ApiKeyActions.tsx:3:import Link from "next/link";
src/components/dialogs/AccountDialog/ApiKeyActions.tsx:5:import { useTranslations } from "next-intl";
src/components/teams/TeamOverviewRow.tsx:4:import { useTranslations } from "next-intl";
src/components/dashboard/ApiKeysManager.tsx:4:import { useTranslations } from "next-intl";
src/components/dialogs/ExportDialog.tsx:35:import { useLocale, useTranslations } from "next-intl";
src/components/teams/TeamManagement.tsx:2:import { useTranslations } from "next-intl";
src/components/dashboard/SharesManager.tsx:4:import { useTranslations } from "next-intl";
src/components/dashboard/SharesManager.tsx:14:import Link from "next/link";
src/components/dialogs/FeedbackDialog.tsx:4:import { usePathname } from "next/navigation";
src/components/dialogs/FeedbackDialog.tsx:5:import { useTranslations } from "next-intl";
src/components/dashboard/AuditFilters.tsx:12:import Link from "next/link";
src/components/dashboard/AuditFilters.tsx:13:import { useRouter } from "next/navigation";
src/components/dialogs/AccountDialog/IntegrationNavigation.tsx:3:import { useTranslations } from "next-intl";
src/app/dashboard/users/page.tsx:2:import { headers } from "next/headers";
src/app/dashboard/users/page.tsx:3:import { notFound } from "next/navigation";
src/app/dashboard/users/page.tsx:5:import { getTranslations } from "next-intl/server";
src/components/dashboard/MetricsWorkspace.tsx:20:import { useRouter } from "next/navigation";
src/components/dashboard/MetricsWorkspace.tsx:21:import { useLocale, useTranslations } from "next-intl";
src/components/dialogs/AccountDialog/ApiKeysView.tsx:12:import { useTranslations } from "next-intl";
src/components/dialogs/AccountDialog/shared.tsx:3:import { useTranslations } from "next-intl";
src/components/dialogs/AccountDialog/shared.tsx:4:import Link from "next/link";
src/components/dashboard/NavUser.tsx:4:import { useTranslations } from "next-intl";
src/app/api/dashboard/users/route.ts:1:import { NextResponse } from "next/server";
src/components/dialogs/AccountDialog/SecurityView.tsx:1:import { useTranslations } from "next-intl";
src/components/dashboard/MetricsChartsLoader.tsx:3:import dynamic from "next/dynamic";
src/components/dialogs/AccountDialog/ApiKeyProjectAccess.tsx:6:import { useTranslations } from "next-intl";
src/app/dashboard/layout.tsx:1:import { headers } from "next/headers";
src/app/dashboard/layout.tsx:2:import { notFound, redirect } from "next/navigation";
src/app/dashboard/layout.tsx:3:import { getTranslations } from "next-intl/server";
src/components/dashboard/tables/AuditEventsTable.tsx:4:import Link from "next/link";
src/components/dashboard/tables/AuditEventsTable.tsx:5:import { useTranslations } from "next-intl";
src/components/dashboard/MetricsCharts.tsx:6:import { useLocale, useTranslations } from "next-intl";
src/app/dashboard/metrics/year-in-numbers/page.tsx:2:import { headers } from "next/headers";
src/app/dashboard/metrics/year-in-numbers/page.tsx:3:import { notFound } from "next/navigation";
src/app/dashboard/metrics/year-in-numbers/page.tsx:4:import { getTranslations } from "next-intl/server";
src/app/dashboard/metrics/actions.ts:4:import { headers } from "next/headers";
src/app/mcp/consent/page.tsx:1:import { headers } from "next/headers";
src/app/mcp/consent/page.tsx:2:import { getTranslations } from "next-intl/server";
src/app/mcp/consent/page.tsx:3:import Link from "next/link";
src/components/dashboard/YearInNumbersView.tsx:4:import { useRouter } from "next/navigation";
src/components/dashboard/YearInNumbersView.tsx:5:import { useLocale, useTranslations } from "next-intl";
src/app/dashboard/metrics/page.tsx:2:import { headers } from "next/headers";
src/app/dashboard/metrics/page.tsx:3:import { notFound } from "next/navigation";
src/app/dashboard/metrics/page.tsx:4:import { getLocale, getTranslations } from "next-intl/server";
src/components/dashboard/TeamsManager.tsx:3:import { useTranslations } from "next-intl";
src/components/dialogs/AccountDialog/DangerView.tsx:3:import { useTranslations } from "next-intl";
src/app/dashboard/api-keys/page.tsx:2:import { headers } from "next/headers";
src/app/dashboard/api-keys/page.tsx:3:import { notFound } from "next/navigation";
src/app/dashboard/api-keys/page.tsx:5:import { getTranslations } from "next-intl/server";
src/app/dashboard/audit/page.tsx:2:import Link from "next/link";
src/app/dashboard/audit/page.tsx:3:import { headers } from "next/headers";
src/app/dashboard/audit/page.tsx:4:import { notFound } from "next/navigation";
src/app/dashboard/audit/page.tsx:6:import { getLocale, getTranslations } from "next-intl/server";
src/app/mcp/connections/page.tsx:1:import { headers } from "next/headers";
src/app/mcp/connections/page.tsx:2:import { redirect } from "next/navigation";
src/app/dashboard/metrics/planning/page.tsx:2:import { headers } from "next/headers";
src/app/dashboard/metrics/planning/page.tsx:3:import { notFound } from "next/navigation";
src/app/dashboard/metrics/planning/page.tsx:4:import { getTranslations } from "next-intl/server";
src/components/canvas/preview3d/overlays.tsx:15:import { useTranslations } from "next-intl";
src/components/canvas/viewer/TrackCanvas.tsx:46:import { useTranslations } from "next-intl";
src/components/canvas/viewer/TrackPreview3D.tsx:5:import dynamic from "next/dynamic";
src/components/canvas/editor/TrackCanvas.tsx:3:import dynamic from "next/dynamic";
src/components/canvas/editor/TrackCanvas.tsx:75:import { useTranslations } from "next-intl";
src/components/canvas/editor/CanvasContextMenu.tsx:20:import { useTranslations } from "next-intl";
src/components/canvas/editor/TrackPreview3D.tsx:96:import { useTranslations } from "next-intl";
src/components/canvas/editor/TrackPreview3D.tsx:97:import dynamic from "next/dynamic";

```

## Architecture sources

- https://tanstack.com/start/latest/docs/framework/react/guide/hosting
- https://tanstack.com/start/latest/docs/framework/react/guide/server-entry-point
- https://tanstack.com/start/latest/docs/framework/react/guide/server-routes
- https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/

Use stable TanStack Start (no RSC), official Cloudflare Vite integration, existing domain services and explicit serializable loader data. HTTP endpoints remain public HTTP contracts.
