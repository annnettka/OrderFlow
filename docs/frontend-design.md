# OrderFlow frontend design

## Design direction and themes

The workspace uses a dark enterprise SaaS direction: charcoal working surfaces, restrained amber accents, readable typography, dense useful information, and subtle 8–12px corners. Light is a complete alternate palette with neutral surfaces and darker accent/status text. Every page uses the same semantic tokens, including create/details/error states, menus, dialogs, tables, notifications, and focus indicators. No decorative account, shipping, product, revenue, or unrelated module controls are present.

Dark is the default. The accessible Radix appearance radio menu offers Dark, Light, and System. `orderflow.theme` persists the chosen mode when storage is available; System listens for OS preference changes and cleans up its media listener. A guarded initial HTML bootstrap applies the saved mode before React renders. The provider sets document theme attributes and the native color scheme. Storage failures keep the in-memory mode usable and announce the persistence limitation. Theme color transitions last 180ms and are disabled for reduced motion.

| Token / role | Dark | Light |
| --- | --- | --- |
| Canvas | `#101216` | `#F3F5F8` |
| Working surface | `#191C22` | `#FFFFFF` |
| Raised surface | `#22262E` | `#F5F7FA` |
| Primary text | `#F1F3F6` | `#1A2433` |
| Secondary text | `#AEB6C4` | `#556274` |
| Primary action / text on action | `#F5A33B` / `#211606` | `#B95208` / `#FFFFFF` |
| Accent text / tint | `#FFBC68` / `#352A1B` | `#A64805` / `#FFF1E0` |
| Fine border / control boundary | `#333A45` / `#747F90` | `#D9DFE8` / `#7C899A` |
| Success text | `#90D6AC` | `#256545` |
| Processing text | `#9BC6FF` | `#315C94` |
| Error text | `#FFAAA9` | `#A82C3D` |

Inter Variable is bundled locally under its SIL Open Font License. Body/table text is 14px, metadata 12–13px, sections 18–22px, and page headings 30–32px. Technical IDs use system monospace; values use tabular numerals. Desktop content padding is 24–32px with a 1480px maximum workspace. Forms and details use a focused 1080px region. State meaning always includes text rather than color alone.

## Real-data dashboard

Five linked widgets report total, Pending, Processing, Completed, and Cancelled order counts from the existing paginated API. A donut visualizes actual status proportions; its legend supplies text, counts, percentages, and filter links. Empty data has an explicit state. Missing status responses suppress the chart rather than inventing a distribution. Recent orders use the five newest real records. System availability displays actual SQL Server/RabbitMQ readiness and provides a working refresh action.

No historical trends, revenue, fake percentages, or combined-currency financial totals are generated. Cards/legend links navigate to the relevant global filtered collection. Dashboard rows reflow into readable cards on phones; the desktop-only customer-column width is reset in that layout.

## Advanced order workspace

Search, status, currency, inclusive UTC date bounds, creation-date sorting, and page size are URL-backed. The currency/date drawer edits a draft, validates calendar/range/code shape, focuses invalid input, and applies filters across the entire database before count/pagination. Active chips remove individual filters. Reset returns to the default view. The API's existing page size default remains 20; the frontend defaults to 10. Numbered pages include first/last/current neighbors and retain valid existing page-size deep links.

Table preferences use `orderflow.table.v1`: optional ID/amount/currency/status/created/updated columns, Compact (44px) or Comfortable (56px) rows, and optional status/currency grouping. Customer/detail actions remain available. Group headers explicitly count the current page only. The checkbox header selects all current-page rows and exposes an indeterminate state for partial selection. Selection is scoped to the query/page and intersects the currently loaded rows; placeholder data cannot be copied/exported as the new page. Copy and export are disabled during fetching.

The table stays semantic and horizontally scrollable on phones, with a localized hint and keyboard-focusable region. The scroller establishes a positioning context so visually hidden table-heading text stays contained. Page-level grouping and selection are never presented as global statistics.

Personal views use `orderflow.views.v1`. Users can save up to 25 named filter/sort/page-size views, apply them from the menu, rename/delete them, favorite them into the view strip, or apply default/status presets. Applying returns to page 1. Names are trimmed, limited to 60 characters, and checked for duplicates. Invalid stored records are rejected. Failed writes keep the existing saved data and show an error. These are browser-local personal preferences: no accounts, sharing, or server synchronization are implied.

CSV exports only selected orders. It uses localized headings, UTF-8 BOM, CRLF, quoted/escaped cells, and apostrophe neutralization for spreadsheet formula prefixes, including whitespace/control/zero-width bypasses. Amounts remain exact decimal strings; status values remain API enums and timestamps remain ISO UTC. Table visibility does not remove CSV fields. The temporary download link is removed and its object URL revoked. Copy uses the Clipboard API with a bounded permission wait, a selection-copy fallback, focus restoration, and accessible failure feedback.

## Component architecture

- `components/layout.tsx`: shell, animated navigation, collapsing sidebar, mobile dialog, contextual title, route focus/scroll handling, and incoming page animation.
- Theme provider/selector and `lib/theme.ts`: mode persistence, system preference, semantic document state, and accessible choices.
- `pages/dashboard.tsx`: real count/status/recent/availability queries and navigation.
- `pages/orders-page.tsx`: query orchestration, URL filters, paging, page-scoped selection, export, and preferences.
- Workspace table, filters, columns, and saved-view components: small focused UI responsibilities, sharing existing Button/Input/Select primitives and Radix/Motion menu/dialog wrappers.
- `lib/workspace.ts`: typed preference validation, query/view conversion, page numbers, exact safe CSV, and clipboard/download helpers.
- `lib/api.ts`, contracts, validation, query keys, and format modules: cancellable TanStack Query calls, existing response guards, exact amounts, and typed optional query extensions.
- `locales/`: complete en/uk/de/pl/es/fr JSON catalogs. Test fixtures remain in test files.

No new npm dependency or validation framework was needed for the advanced workspace. The existing React/Query/Router/Motion/i18next/Radix stack remains. Backend changes are limited to optional currency/date parameters, FluentValidation, and SQL predicates in the existing list query. There are no migrations, new services, new business writes, or Compose changes in this revision.

## Localization, motion, and accessibility

English remains the default/fallback. The native-name language menu switches immediately between English, Ukrainian, German, Polish, Spanish, and French. All new labels, menus, tooltips, validation, notifications, grouping/selection counts, dialogs, and empty states are translated, including Ukrainian/Polish plural categories. The `orderflow.language` preference, HTML language, and document title update consistently. Routes, filters, cache, form drafts, and active errors survive language changes. Backend enums stay unchanged.

Money stays a decimal string across HTTP and is formatted with BigInt-assisted Intl operations without floating-point conversion. Dates display in UTC. The form retains localized guidance for dot-based decimal input. Native select/date-picker internals follow the browser/OS locale and keyboard behavior; surrounding labels/help/errors follow the selected application language.

Motion uses lightweight `m` components, LazyMotion/domAnimation, and reduced-motion handling. Incoming pages, table rows/state, view indicators, theme/filter/view/column menus, sidebar/mobile panels, dialogs, and notifications have bounded opacity/transform/color transitions. Outgoing forms unmount immediately, preserving mutation-navigation safety. Unchanged row IDs and pathname-based page keys avoid replaying whole-page entrances during filtering or refetching. Reduced motion removes movement, press transforms, skeleton pulse, and theme transitions.

Radix handles menu keyboard input and dialog focus containment/restoration. Every input retains a label; validation focuses the first invalid field and announces errors while retaining field descriptions. Toasts preserve a persistent atomic live region and distinct event identity for repeated identical messages. Successful mutation cache invalidation survives form departure; only an active initiating form navigates to the created order. Leaving does not undo an order.

## Verification and limitations

The current local suite passes 114 frontend tests and 49 backend tests (23 unit, 26 integration; no failures/skips), with real SQL Server/RabbitMQ Testcontainers. Preserved delayed-submission, invalid-field focus, repeated-toast, malformed-response, exact-decimal, localization, and reliability regressions remain. New tests cover themes/System listeners, URL/global filters, date validation, saved-view CRUD/favorites/storage failure, page selection, columns/density/grouping, copying, CSV safety, and actual SQL filtering before pagination.

Production browser checks cover all four pages in both themes, all six languages, and 320/390/768/1024/1440/1920px layouts: 288 combinations. Overflow/control/section measurements supplement visual desktop/mobile review. The mobile table positioning and customer-name wrapping corrections were checked before final captures. Copy, actual downloaded CSV content, saved-view creation/favoriting/renaming/applying/reload persistence, filters, pagination, grouping, columns, themes, and focus/error behavior were exercised through the UI. Saved-view deletion is covered by automated regression tests.

The README links 23 current unedited JPEGs: all four pages on desktop and mobile in both themes, plus advanced workspace, filter/view/theme/language states. Desktop captures are 1440x1000; native phone captures are 375x812. The separate responsive matrix verifies 390px as well. Mobile images are viewports; remaining content is available by scrolling. Form captures are unsubmitted drafts. No business records were added, changed, or removed.

This remains a local portfolio MVP with simulated notifications and no authentication, status transitions, public-deployment hardening, or shared views. Browser storage is not a backup/synchronization service. Page-only grouping/selection/export are deliberate limits. HTTP request idempotency, load testing, representative execution-plan optimization, operational replay, and retention remain future work. These checks target WCAG 2.2 AA principles; independent assistive-technology and native-language editorial audits remain additional assurance. Historical CI success for `16926e6` does not verify this uncommitted revision. See [verification.md](verification.md) for separate evidence and retained historical results.
