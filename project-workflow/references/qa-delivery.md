# QA, Review, Documentation, and Delivery Rules

**Browser QA override.** Apply the session permission rule in ../SKILL.md before any browser step. Without explicit permission for agent browser testing in this session, treat all browser checks below as user instructions and pending checks. When needed, append both Live Browser QA Prompt and Manual QA Prompt after the workflow status and next step.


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
browser check for UI/layout
API/manual check for interactive flows when credentials/server available
```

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

For explanations follow Mandatory project explanations in ../SKILL.md. Use the checklist below within that sequence, with file details in stage 3 and database verification last.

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

Follow the Final Delivery Rule in ../SKILL.md for every project reply. Report changed files where applicable, checks, gaps and reasons. Include applicable OrangeBD details in that same status. Give the next step before any required browser QA prompts.

For docs-only tasks, say no build was needed.

For code tasks, mention exact command(s) run and result.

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
