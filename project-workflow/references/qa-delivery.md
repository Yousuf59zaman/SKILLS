# QA, Review, Documentation, and Delivery Rules

**Browser QA override.** Apply the session permission rule in ../SKILL.md before any browser step. Without explicit permission for agent browser testing in this session, treat all browser checks below as user instructions and pending checks. Follow the handoff rule in ../SKILL.md. For browser QA execution or retest reports, omit both QA prompts even on failure or blockage. This overrides prompt instructions below.


Use this reference before final delivery, code review, documentation tasks, frontend UI tasks, and API integration tasks.

## Pre-Edit Checklist

Before editing:

```text
1. git status --short
2. identify project root
3. inspect package/composer scripts
4. inspect relevant routes/pages/layouts/components
5. inspect API/fetch/auth utilities if needed
6. inspect similar feature implementation
7. decide smallest matching change
```

Do not revert unrelated dirty changes.

## Build and Test Checks

Use project scripts. Do not assume scripts.

CPIS `dev` branch frontend scripts currently include:

```json
{
  "dev": "vite",
  "build": "vite build"
}
```

CPIS Laravel scripts commonly include:

```json
{
  "dev": "concurrently runs php artisan serve, queue listener, pail logs, and npm run dev",
  "test": "php artisan test"
}
```

Nuxt scripts commonly include:

```json
{
  "dev": "nuxt dev",
  "build": "nuxt build",
  "generate": "nuxt generate",
  "preview": "nuxt preview",
  "postinstall": "nuxt prepare"
}
```

Run the narrowest useful check:

```text
typecheck for TS logic
build for integration
lint only when relevant and safe
browser check for UI/layout (only with explicit in-session browser QA permission)
API/manual check for interactive flows when credentials/server available
```

## 3-Layer Testing Standard (Unit + API E2E + Frontend Playwright E2E)

Do not confuse backend API E2E tests (Supertest/HTTP) with frontend browser E2E tests (Playwright). Keep every full-stack or web+API project balanced across three layers:

| Layer | Tooling | What It Covers | Scope & Cadence |
|---|---|---|---|
| **1. Unit Tests** | Jest, Vitest, Pytest, PHPUnit | Pure utils/formatters, DTO/Zod validation, state normalizers, isolated UI logic | Fast (ms); run locally and on every CI push/PR |
| **2. Backend API E2E** | Jest + Supertest, FastAPI TestClient/Pytest, Laravel Feature tests + disposable PostgreSQL | Endpoints, `JwtAuthGuard`/session checks, RBAC/403 denial, 422 validation, DB migrations/transactions, soft-delete/restore, pagination/filter/sort, webhook/idempotency logic | Full backend contract; wire into CI with a disposable PostgreSQL service + applied migrations |
| **3. Frontend Browser E2E** | Playwright (`@playwright/test`) | Real browser clicks, forms, `HttpOnly` cookie persistence across reloads, protected route & role redirects, hydration, desktop + mobile viewports, zero uncaught console errors, zero unexpected 4xx/5xx network calls | Focused on **8–15 critical user journeys** (not every minor page, to avoid slow/flaky suites); run headlessly in CI on PRs |

Critical Playwright journeys to prioritize:

```text
1. Public discovery -> search/filter -> detail page (including direct reload / SSR check)
2. Registration / login / logout / HttpOnly session persistence after reload
3. Protected route denial and role-based redirects (guest -> login, wrong role -> own dashboard)
4. Core workspace flow (favorites/save, primary create/edit/delete or checkout happy path)
5. Admin table smoke (backend search/filter/pagination + error/empty handling)
6. Desktop + mobile viewport layout and zero uncaught console / unexpected network failures
```

Execution rules:

- Never claim frontend E2E coverage when only backend Supertest/API E2E suites exist.
- Never replace automated Playwright E2E with `"echo No web tests added yet"` on a production-bound web app; disclose missing web E2E as an explicit gap.
- Running Playwright locally through an AI agent counts as browser testing and requires explicit in-session permission under `../SKILL.md`. Without that permission, author/review test code only, run non-browser checks (Layers 1–2, lint, typecheck, build), and provide both copy-ready QA prompts only for project handoffs.

## Bug Fixes Include Regression Verification

Interpret every request to fix an issue as: "fix the issue and, most importantly, test that other kono kisu jatey break na hoy." The user does not need to repeat the testing requirement.

- Confirm the reported failure and identify related flows and shared consumers affected by the change. Keep the fix scoped and preserve unrelated user changes.
- Verify the corrected behavior and those existing flows. Include success, error, loading cleanup, retry, duplicate submission, keyboard interaction, or auth behavior when relevant to the fix.
- Use the project's existing checks plus appropriate behavioral verification. A successful build alone does not prove that an interactive flow works. Use isolated or controlled tests when live persistence is unnecessary; testing does not authorize unrelated production writes.
- Review the final diff and report the checks actually run, their results, and anything unverified with the reason, including missing authenticated browser/backend access. Do not claim that nothing can break beyond the evidence obtained.

Scale verification to the affected behavior. Do not add unrelated refactors or permanent trivial tests just to satisfy this requirement.

## Dedicated Widget/Component Test Pages

Check organization/repository testing and deployment policies and the task's authorized scope first. Prefer the existing approved test suite, harness, fixtures and test environment. Create a dedicated realistic local test page only when the existing setup cannot adequately exercise the scenario and new test artifacts are permitted. Existing authorization and documented team conventions are sufficient; do not ask for repeated generic permission. If adding a page, file or route is prohibited, use a permitted alternative within the approved setup; request only genuinely missing authorization or report the verification gap when no permitted approach works.

Use this flow: approved test setup -> reproduce -> fix -> regression checks -> main/real-site verification -> retain useful QA pages / clean up obsolete artifacts. A dedicated page is an optional part of that setup, not a requirement for every issue. `.gitignore` controls Git tracking only: it does not grant permission, restrict access or prevent deployment, and ignored files in a served directory may still be accessible. Authorization for local testing does not by itself authorize exposing or deploying a new route.

- Load the same actual production widget/component code, build, or embed used by the site. Create realistic host markup and interactions; do not substitute a copied widget implementation, fabricate production API responses, or weaken the fixture to hide a failure.
- Keep an explicit feature-specific test matrix. Cover applicable normal, edge, error and loading cases; keyboard/focus and pointer interaction; ON/OFF, reset, reload and cross-page persistence; dynamic content/SPA navigation; representative viewport widths; and interaction with related features. Record the cases actually checked rather than claiming all possible cases are covered.
- Provide the owner with steps for manual checks in a visible real browser. Verify observable focus, state, scrolling, layout and relevant console/network behavior; automated checks complement these observations.
- Fix confirmed failures and follow the regression-verification guidance above, including affected existing flows. Keep meaningful permanent regression tests and required durable fixtures in the team's approved test location and version control. Keep useful permitted manual QA/demo pages local and Git-ignored by default for later reproduction and retesting, unless repository policy requires versioning an approved reusable fixture. Do not delete a useful page merely because the current test has finished.
- Organize manual QA pages by feature/scenario, reuse existing pages where practical, and keep them in an approved local/test-only location. Follow repository conventions to exclude them from production builds, deployment and production navigation; check the framework's serving/build behavior rather than relying on `.gitignore` alone.
- Track the pages/files, local routes, navigation links and debug hooks created for this task. Clean up only obsolete or no-longer-needed task-owned disposable artifacts and temporary links/hooks, after inspecting references and test dependencies. Preserve pre-existing/user files and fixtures required by regression tests. Do not perform blanket cleanup of unrelated temporary files or remove useful retained QA pages.
- Finish by checking the main page and representative real host pages where the feature runs. A dedicated-page pass alone does not establish real-site integration. Where cleanup was needed, review its diff, check for dangling links/routes/imports, and rerun affected checks when cleanup could change their behavior. Report useful retained test artifacts and their location, plus any unavailable browser, viewport or real-site checks and their reasons instead of treating them as passes.

## Frontend QA Checklist

For UI changes check:

```text
desktop layout
mobile layout
tablet if relevant
no horizontal overflow
text fits containers
header/sidebar behavior
modal open/close
loading state
empty state
error state
dark mode if project supports it
console errors if browser-tested
```

For admin tables check:

```text
loadData runs
search works
filter works
page query pagination works
Create button respects permissions
Edit action respects permissions
Delete action opens confirm
delete success removes row
restore action appears in trashed view
response modal appears
validation errors display
```

For API integration check:

```text
request URL/baseURL
method
request body keys
auth token header
response data path
pagination meta
permissions object
422 mapping
401 behavior
404/409 behavior
500 behavior
```

## Code Review Mode

When user asks for review:

1. Findings first, ordered by severity.
2. Include file/line references.
3. Prioritize bugs, regressions, missing tests, API mismatch, hydration risk, auth risk, pagination risk.
4. Put open questions/assumptions after findings.
5. Keep summary brief.
6. If no issues, say that clearly and mention residual test gaps.

## Documentation Tasks

For explanations follow Mandatory project explanations in ../SKILL.md. Put file details beside the action in each walkthrough and connect the database evidence to both the API and UI results.

```text
create .md for requested docs or complex walkthroughs in scope
use Bangla/Banglish with English technical terms
explain topic-wise
explain file-wise
explain route/page/component relationships
explain data/state/event/API/auth/rendering/responsive flow
include code snippets where useful
include common mistakes
include how to rebuild/debug later
```

For complex dashboard/report/claimant/admin flows, cover all relevant tabs and panels.

## Delivery Response

Follow the Final Delivery Rule in ../SKILL.md for every project reply. Report changed files where applicable, checks, gaps and reasons. Include applicable OrangeBD details in the answer. Give the next step before any required browser QA prompts.

For docs-only tasks, say no build was needed.

For ordinary code tasks, summarize verification in one short line. Name material failures or gaps. Give test commands and test walkthroughs only on request or when needed to resolve a failure. Keep any requested QA report or handoff.

## Strict Do Not

Do not:

```text
change architecture without need
move Nuxt components without checking auto-import naming impact
replace custom dashboard panels with generic renderers unless explicitly requested
fake backend endpoints for UI demos
hardcode permissions in frontend
call production-complete when pagination/search/filter is frontend-only
hide API/backend semantic problems with frontend mapping
leave loading stuck on error paths
ship without checking responsive layout for frontend changes
```

## Useful Escalation Language

If API is invalid:

```text
I cannot safely map this response yet because the API is missing <field/meta/ID>. The frontend pattern expects <expected shape>. Backend should return <exact required shape> before this is production-complete.
```

If credentials/server unavailable:

```text
I verified build/typecheck/static behavior. I could not verify the authenticated browser flow because credentials/server were not available.
```
