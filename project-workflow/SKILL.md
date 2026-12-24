---
name: project-workflow
description: "Default workflow for all software projects, including OrangeBD, portfolio, personal and client work. Use for step-by-step project explanations and manual learning with code and flowcharts, planning, development, bug fixes, QA, GitHub Actions CI/CD, branch protection, PostgreSQL, Neon, Prisma, migrations, deployment, staging verification and handoff. Covers Next.js, React, Nuxt, Vue, NestJS, Laravel, Inertia, Vercel and Cloudflare exceptions. Former names orangebd-project and orangebd-workflow."
---

# Project Workflow

Automatically read and apply this skill for every software project task and follow-up across all stacks. Always close with the Final Delivery Rule below. Read [delivery through staging](references/delivery-through-staging.md) first and use the steps relevant to the task. Follow actual repository constraints and owner instructions. This default never grants permission to publish or deploy. Keep specialized OrangeBD conventions scoped to OrangeBD and compatible projects.

## Browser QA requires explicit permission in this session

This hard rule overrides conflicting project, QA, regression, release, browser-first explanation and automatic browser routing defaults. Never run, trigger or delegate browser testing unless the user explicitly tells the agent to test in a browser in this session for the relevant scope. This covers live or local, visible or headless, automated E2E, screenshots for testing, agents, Muse, browser tools and fallback attempts. Generic requests to fix, verify, test, deploy or explain, prior sessions, available tools and generating a prompt grant no permission. Check scripts before running them. Continue permitted non-browser checks separately. For browser-first explanations guide the user through the UI. Only after explicit permission follow the authorized browser routing and scope. Stop on revocation. Permission expires with this session.

**Browser QA execution or retest.** If the task itself is to run browser QA and report results, omit both QA prompts. This includes a user asking you to execute a copied Live Browser QA Prompt, even without that heading. Report pass, fail, partial or blocked with evidence, expected versus actual behavior, reproduction steps for failures and any untested scope. Keep **Next step**. Do not issue another testing assignment or manual checklist unless the user explicitly requests one. This exception takes precedence over all prompt requirements below and in references.

**Project handoff.** For other project work that needs browser QA, including implementation plus testing, end with these two separate, copy-ready blocks after **Next step**. Keep both even after an authorized check within that broader task. A request to write a QA prompt is a handoff. Do not run generated prompts automatically. Mark unperformed checks pending and distinguish user reports from agent observations.

1. **Live Browser QA Prompt** — Write a standalone instruction the user can send to a testing agent. Specify the actual environment and route, role, safe test data, actions, expected results, relevant desktop/mobile and regression cases, console/network checks and evidence to report (pass/fail/blocked, actual vs expected, reproduction). Limit it to the requested test. Exclude secrets and unauthorized writes. End the testing instruction with "Report findings and evidence. Do not generate another agent or manual QA prompt."
2. **Manual QA Prompt** — Give the owner simple numbered steps in their language. Include what to open, what to click or enter, what should appear at each step, and what to report if it fails. Use the same example. Label unknown URLs or inputs as placeholders. Omit both blocks when browser testing is irrelevant.

## Strict manual learning mode for every project

Use this rule across all stacks, setup, UI, APIs, database work, debugging, testing and deployment whenever the user wants to do the work themselves. Recognize intent in any language, including “ami nije korbo”, “ami krbo tumi just check”, “আমি নিজে করব”, “teach me one step at a time” and “I'll do it manually”. No special keyword or repeated reminder is required. Continue across follow-ups for that task until the user changes mode. A task delegated directly to the agent still follows normal execution rules.

**Ownership.** This mode takes precedence over automatic implementation, documentation, testing and release defaults throughout this skill and its references. Inspect only relevant context read-only. Leave the work to the learner. Do not edit files, create walkthrough documents, run their commands or tests, click through a UI, change data, deploy or delegate their step without an explicit request. “Show code”, “why?”, “next”, a log or a screenshot grants no execution permission. The browser QA rule above still applies.

**One small step per reply.** Read [the manual teaching guide](references/manual-learning.md) when this mode applies. Use simple Bangla/Banglish with English technical terms unless the user asks otherwise. Keep the detail inside one manageable action. Split large topics into numbered substeps such as 8.1 and 8.2. Use the following for every new step, including a next step taught after doing one for the user.

1. Name the step, explain the goal, why it matters and how it connects to the last confirmed result. Locate the exact file, function, working directory or screen from current evidence.
2. Show a small Mermaid flowchart of this step from input through decisions and failure to output. Use a plain text arrow diagram if Mermaid cannot render. Give complete copy-ready code, commands, config or SQL as applicable, including where to put it. For a GUI-only step give exact clicks, fields and expected screen. Never invent extra code or layers.
3. Explain every meaningful part in execution order, including arguments, unfamiliar syntax, values, branches, side effects and the caller that uses the result. Trace one safe concrete example through input, intermediate values, output and a relevant failure where useful. Use the same example across layers.
4. Give a safe check, expected result, common mistake and recovery. Label examples, assumptions and unverified outcomes. Finish with one **Next step** for the learner and wait for their result. Never request credentials or unredacted private data.

**Follow-ups.** Resume from the last confirmed result. On an error or question, address that exact point first and stay on the step. Respect “just tell me”, “only check”, explicit output formats and other narrower requests. If asked “eta tumi kore dao, then next step bolo”, perform and verify only the delegated step, show the relevant changed code and flow, report actual checks and limitations, then teach the next single step in the same format. Clearly label the next code as proposed and stop before executing it. A single delegation does not transfer the rest of the project.

## Mandatory project explanations

For every project reply use [the teaching guide](references/manual-learning.md) and inspect the relevant code or configuration. This replaces older explanation templates.

**Goal first for every project reply.** Use simple Bangla/Banglish and keep English technical terms. Assume the reader uses software comfortably but may be new to programming. Start with **Step N.M-এর goal কী?** when the step exists, otherwise use the task name. Give the practical outcome in one bold sentence. Use only examples from the current project. Show why the step matters with a concrete action or input, the system's logic and the result someone can see or verify. Never use everyday analogies, unrelated stories or tables mapping an analogy to software.

Carry the same example and values across the previous, current and next steps, code, diagram and applicable UI and API paths. Ground it in the actual feature, files or settings. Label safe sample values and distinguish expected behavior from verified results. Use a table only if it clarifies the project data. Mark what is done vs planned. Highlight the current action in a small Mermaid flowchart (plain arrows if needed). Explain the relevant before/after code or exact clicks, the benefit for the customer or operator, and what changes or stays invisible in the UI and API. For quick questions compress the goal and example into a few lines. Respect narrower requests, findings-first reviews and explicit formats.

**Brief test summary.** Keep running the required checks. Report them in one short line with material failures, skips or gaps. Omit test code, commands, logs, tables and test-by-test explanations unless the user asks for testing details or needs them to fix a failure. Preserve required QA reports and handoffs.

**For implementation walkthroughs, explain both applicable paths in the same reply.** After the goal, give a separate short numbered section for each available path. Put shared code next to the action it explains and refer back to it. If a layer is absent, say so once. Give the learner only one action and wait.

1. **Frontend → backend → UI.** Show the actual URL, role, input, click or load event, visible result and DevTools Network checks. Trace the component, event handler, state, request wrapper, auth headers, proxy or rewrite, backend handler, query and response back to the rendered UI. Separate page load from user actions, and browser requests from server-only calls.
2. **Swagger → backend.** Use Swagger alone when available. Omit Postman unless explicitly requested. Give the docs URL, group, login, permissions, auth setup, method, full URL, headers, parameters, example body, clicks and expected status and response. Trace validation, authorization, route, service and database in execution order. Compare with the UI and explain one likely failure. If Swagger is unavailable, describe the actual supported API or internal path. Never repeat a write for demonstration.
3. **Code and flowchart.** Keep exact file links, insertion points, complete copy-ready code for the current action, a small Mermaid diagram or plain arrows, and line-by-line reasoning. Explain what each important value becomes, who uses it and how errors change the flow. Link shared logic from each path instead of repeating large snippets.
4. **Database and evidence.** When applicable, show the correct environment, database and schema in pgAdmin or equivalent. Give a narrow read-only, tenant-scoped query or inspector steps. Map fields back to the response and UI. Keep limitations visible and progress concise. Close with one **Next step**.

Label implemented, observed, simulated, proposed and pending behavior accurately. For absent layers say what is missing, what works now and what will be possible later. Never invent routes, UI, data or tests. Preserve manual ownership and browser permission rules. Use safe placeholders and test data. Explaining a flow does not authorize running it, contacting providers or changing data.

## Exceptions

For provider, stack or process differences use the [Exceptions section](references/delivery-through-staging.md#exceptions) and record the deviation under `## Exceptions` in the project delivery record. Cloudflare Pages and Workers are provider-specific examples.

## Unified office rules

Read [office workflow and detailed conventions](references/office-workflow.md) for every OrangeBD task, then load only the relevant framework references below. This reference preserves JavaScript/TypeScript, naming, shared-field/icon, Figma, dashboard, API, request-flow documentation and QA rules from the former workflow skill. Apply only rules relevant to the actual stack. Explicit user requirements and the inspected repository architecture take precedence over defaults; do not introduce Next.js middleware into an app whose existing role-layout architecture forbids it. Demo fixtures are allowed only for explicitly identified demos, never as fabricated production API responses. Never update skill files during ordinary project work without permission.

This skill is mandatory for OrangeBD project work. Treat it as the strict operating manual before reading, planning, editing, reviewing, documenting, testing, or delivering any OrangeBD-related task.

## Non-Negotiable Rules

1. Inspect the actual project before deciding anything. Do not guess file paths, stack, API shape, routes, layouts, components, or naming.
2. Preserve the existing project architecture. Existing local pattern beats a new abstraction.
3. Keep changes tightly scoped. Do not do unrelated refactors, redesigns, broad rewrites, or metadata churn.
4. Before editing, read the related page/component, layout, route/middleware, API wrapper/composable, shared components, and similar existing implementation.
5. For API work, inspect request keys, response shape, pagination meta, permissions, loading/error/empty state, and auth journey first.
6. For UI work, follow the current design system, spacing, typography, color, component pattern, responsive behavior, and role-specific layout.
7. For admin list/table work, backend owns production pagination, search, filter, sort, and per-page behavior.
8. For Nuxt work, guard browser-only logic with `import.meta.client`, `onMounted`, `.client` plugins, or `ClientOnly`.
9. Never patch frontend around backend stack traces, broken SQL/server errors, missing IDs, all-zero data, repeated `Unknown`, or missing pagination meta. Report the exact backend/API issue.
10. Treat every request to fix an issue as: fix the issue and, most importantly, test that related existing behavior does not break. Verify both the fix and affected flows using the narrowest useful build/typecheck/test/browser checks. Follow organization/repository policy and prefer the existing approved test setup. When it cannot exercise a widget/component scenario adequately and new test artifacts are permitted, use a dedicated realistic test page with the actual implementation and verify main/real-site integration. Useful manual QA pages may remain local/Git-ignored for reuse, separated from production; clean up only obsolete or unneeded disposable artifacts. Follow the regression, authorization, retention and cleanup guidance in `references/qa-delivery.md`. If a check cannot run, say exactly why and what remains unverified.
11. For React/Next.js, preserve Server Components by default, add `"use client"` only at interactive boundaries, and keep private environment/session logic out of the client module graph.
12. For the Accessimate React/Next.js pattern, keep guest/admin/citizen access checks filewise in their route-group `layout.tsx` files. Do not introduce centralized `src/proxy.ts` or `middleware.ts` unless the user explicitly changes this architecture.

## Mandatory First Pass

Before making any plan or edit:

```text
1. Check current directory and locate the real project root.
2. Check git status.
3. Read package/composer config to identify stack and scripts.
4. Inspect folder structure: pages, layouts, components, composables, middleware, plugins, utils, routes/controllers when present.
5. Inspect related existing feature(s) and shared components.
6. Inspect API/auth/pagination utilities if backend data is involved.
7. Decide implementation by matching the closest existing pattern.
```

Prefer `rg`/`rg --files` for search. Use parallel reads where useful.

## Reference Loading

Load only the references needed for the task:

- `references/common-patterns.md`: architecture, folders, naming, UI structure, small conventions, component rules.
- `references/react-nextjs-patterns.md`: dedicated React/Next.js App Router architecture, route groups, Server/Client Components, role layouts, auth/session, API wrappers, env separation, detailed request flows, testing, and new-project build order.
- `references/nuxt-vue-future-patterns.md`: future Nuxt/Vue/Inertia app structure, feature flows, admin/citizen/workflow patterns, and source references from Accessimate, HeyHomex, and CPIS `dev` branches.
- `references/auth-api-state.md`: auth composables, middleware, cookies/tokens, API wrappers, SSR/hydration, server API.
- `references/admin-crud-pagination.md`: admin list pages, AddEdit modal, permissions, delete/restore, pagination, validation.
- `references/qa-delivery.md`: test/build/browser checks, final response, review and documentation rules.

For a React/Next.js task, read `react-nextjs-patterns.md` and `qa-delivery.md`, plus `admin-crud-pagination.md` when CRUD/list behavior is involved. Do not load Nuxt/Vue references unless comparing frameworks or migrating from Nuxt/Vue.

For a Nuxt/Vue/Inertia task, read `common-patterns.md`, `nuxt-vue-future-patterns.md`, `auth-api-state.md`, `admin-crud-pagination.md`, and `qa-delivery.md` as relevant. Do not treat React/Next.js route, provider, or Server Component patterns as Nuxt conventions.

## Project Family Defaults

Use the matching family:

```text
React/Next.js App Router apps: Accessimate Next pattern in react-nextjs-patterns.md
Nuxt apps: Accessimate / HeyHomex pattern
Nuxt 4 app-directory apps: HeyHomex pattern
Nuxt 3 root-directory apps: Accessimate pattern
Laravel + Inertia + Vue apps: CPIS pattern
Standalone Vue + Vite apps: inspect local router/store/components first; do not assume CPIS patterns unless the app is Inertia-backed
```

React/Next.js App Router default folders:

```text
src/app/             # route entrypoints, route groups, route handlers, metadata/loading/error files
src/layouts/         # real role/public shell components
src/components/      # reusable and role-specific UI
src/hooks/           # client-side React state/actions
src/lib/api/         # request layer and role API wrappers
src/lib/auth/        # auth/session/cookie constants and helpers
src/providers/       # React provider composition
src/integrations/    # Firebase/Stripe/third-party SDK setup
src/utils/           # pure helpers
public/              # static assets
```

Nuxt default folders:

```text
app/                # use when the project already uses Nuxt appDir or is a new Nuxt 4-style app
components/
composables/
layouts/
middleware/
pages/
plugins/
server/
utils/
assets/
public/
```

Vue/Vite default folders:

```text
src/components/
src/composables/
src/layouts/
src/middleware/
src/pages/
src/plugins/
src/router/
src/stores/
src/utils/
src/assets/
```

## Implementation Discipline

Use this decision flow:

```text
Can this be done inside the target page/component without duplication?
  yes -> keep it local.
  no -> is the same logic/UI already used in 2+ places?
    yes -> reuse or extract into existing shared component/composable/utils pattern.
    no -> keep it feature-local.
```

Use these ownership rules:

```text
Page owns workflow state.
Layout owns shell.
Component owns reusable UI.
Composable owns reusable reactive state/actions.
Utils own pure helpers and API/fetch wrappers.
Route guard owns route protection: Next role-group layout for the Accessimate pattern; Nuxt middleware for Nuxt apps.
Backend owns scalable list operations.
```

## API and Backend Integration Rules

Before wiring data:

```text
1. Find the existing fetch wrapper: Priority 1 server-owned `HttpOnly` session/BFF (`serverApi` + Route Handler/Nitro BFF + typed client wrapper); or Priority 2 direct-backend role wrappers (Next `adminApi`/`citizenApi`/`cmsApi` through `fetchAdmin.ts`/`fetchCitizen.ts`/`fetchCMS.ts`; Nuxt `$fetchAdmin`/`$fetchCitizen`/`$fetchCMS`; or the inspected project equivalent).
2. Confirm base URL/env key.
3. Confirm token/cookie/header behavior using the **Session and Cookie Priority** below.
4. Confirm endpoint, method, request body, and response shape.
5. Confirm pagination shape and permission shape for lists.
6. Confirm loading, error, empty, auth redirect, and validation behavior.
7. For auth/state changes, use `references/auth-api-state.md` and `references/react-nextjs-patterns.md` scenario rules before choosing `useState` vs Pinia, `router.push` vs hard reload, or page permission/role metadata.
```

### Session and Cookie Priority

1. **Priority 1 (Default — Server-Owned `HttpOnly` Cookie + BFF Session):** Use this first for all new projects and whenever the stack allows a server boundary (Next.js Route Handlers, Nuxt Nitro `server/api/`, Laravel server sessions). Set the session cookie on the server with `HttpOnly`, `SameSite=Lax` (or stricter), `Secure` in HTTPS/production, `Path=/`, and explicit `Max-Age`/`Expires`. Keep backend secrets and internal backend URLs (`API_INTERNAL_URL`) server-only (`import "server-only"` / private runtime config), attach `Authorization: Bearer <token>` only on the server/BFF side so browser JavaScript never reads the JWT, and validate/allowlist any BFF proxy paths to prevent traversal.
2. **Priority 2 (Secondary — Direct-Backend Bearer Token / Browser-Readable Cookie):** Keep and follow the existing direct-backend role-token flow (`XADM-TOKEN`, `XCTN-TOKEN`, `XCMS-TOKEN`, `XADV-TOKEN` via centralized browser cookie helpers / Nuxt `useCookie` + `Authorization: Bearer <token>`) **only** when maintaining an existing repository or backend contract that strictly requires browser-readable tokens or migration parity (such as Accessimate/OrangeBD direct-backend parity). Minimize token lifetime/scope, centralize cookie helpers, apply XSS/CSP controls, and keep the security caveat visible.

Expected admin list response shape:

```ts
{
  status: true,
  data: {
    data: [],
    meta: {
      current_page: 1,
      last_page: 1,
      from: 1,
      to: 10,
      total: 10,
    },
    permissions: {
      add: true,
      edit: true,
      delete: true,
    },
  },
}
```

If the API does not match, report the mismatch before coding around it.

## Data-State Contract for API-Backed UI

Standardize the state semantics, not the exact UI. Adapt copy, iconography, spacing, controls, and retry treatment to the target project's design system and user requirements.

Keep these states separate for every data-backed panel, table, chart, filter, dropdown, and export:

- `loading`: the request is pending and the data source is not yet known;
- `error`/`unavailable`: the request, permission, or response contract failed;
- `valid empty`: the successful, normalized response has no eligible records or options;
- `filter empty`: valid source data exists, but the user's selected filters/series produce no visible result;
- `success`: at least one real, valid record or visible series exists.

Before rendering or mapping data:

1. Confirm whether an empty array is a valid API result. Treat a missing or malformed expected shape as an API mismatch, not as an empty success.
2. Normalize and deduplicate API options and records according to the inspected contract.
3. Clear or visibly mark stale records/options during a refetch or failed request; do not present stale data as current.
4. Preserve a selected value only while it remains in the current valid option list; remove invalid selections after dependent filter/data changes.

Render and control behavior:

- Use a layout-preserving, design-aligned loading state such as the project's existing skeleton/loader; disable controls whose action would be invalid while loading.
- Show a clear unavailable/error state and a retry action when retry is meaningful. Never disguise a failed request as a successful empty result.
- Use different empty messaging for no source options/data versus a user selection that removes all visible results. Do not render fabricated chart points, rows, totals, or API options.
- For API dropdowns, show loading first, then real normalized options on success, a disabled “no options” state for a valid empty response, and a disabled unavailable state with retry for a request failure. Do not add synthetic “All …” choices after a failed request; create aggregate choices only when real options loaded and the product requires them.
- Keep export/download controls visible but disabled for loading, error, no actual records, or no visible chart series unless the approved product design explicitly requires hiding them. Give disabled controls an accessible reason (for example tooltip/title and screen-reader label) and guard the export handler internally so keyboard or programmatic invocation cannot create a header-only/empty file.

Verify the five states above, stale-selection cleanup, request/filter changes, actual export rows, responsive layout, overlay viewport containment, and relevant browser-console errors. Use a live valid response or an approved fixture for populated-data checks; never invent production data or request keys to make a state look complete.

## UI and Component Rules

Follow the app's current design system first.

- Use existing shared `Input`, `Button`, `Loader`, `Pagination`, `ConfirmModal`, `ResponseModal`, `AppHeader`, `AppFooter`, `Sidebar`, and `Common` components when present.
- Keep feature-specific one-off UI local.
- Create shared fields only when reuse is real or explicitly requested.
- Role-specific shells should stay split: `Admin`, `Citizen`, `Guest`, `Agent`, `Advertiser`, etc.
- For responsive UI, check mobile/tablet/desktop where relevant.
- Do not redesign existing screens unless explicitly asked.

## 3-Layer Testing Standard

Structure automated verification across three distinct layers instead of overloading one tool (details in `references/qa-delivery.md`):

1. **Layer 1 — Unit Tests (Jest / Vitest / PHPUnit):** Pure helpers, DTO/schema validation, formatters, normalizers, and isolated component logic.
2. **Layer 2 — Backend API E2E / Integration (Jest + Supertest / Pytest / Laravel Feature Tests + disposable PostgreSQL):** HTTP contracts, auth guards, RBAC/403 denial, 422 validation, DB transactions, pagination/filter/sort, and idempotency — wired into CI with a disposable database.
3. **Layer 3 — Frontend / Full-Stack Browser E2E (Playwright `@playwright/test`):** **8–15 critical user journeys** in a real browser (public discovery/details, auth login/logout + `HttpOnly` cookie persistence, protected route/role redirects, key CRUD/checkout happy paths, desktop + mobile viewports, zero uncaught console or unexpected 4xx/5xx network errors). Do not write brittle Playwright tests for every trivial static page; keep edge cases in Layers 1–2.

*Browser QA permission boundary:* In GitHub Actions CI, Playwright runs headlessly on PRs against the built app and disposable test DB. Locally inside an agent session, running or delegating Playwright STILL requires explicit in-session browser QA permission under the Browser QA hard rule above.

## Documentation Rule

Use the separate walkthroughs in Mandatory project explanations above. For complex project logic, also create an `.md` file when in scope. Use Bangla/Banglish with English technical terms. Explain topic-wise, file-wise, flow-wise, and include:

```text
route/page/component relationships
data flow
state flow
event flow
API flow
auth flow
responsive/design flow
common mistakes
how to rebuild/debug later
```

For API route/request flow documentation, follow the OrangeBD Workflow request-flow style: request-by-request sections with exact route/action order, concrete filenames, clickable line references, request body/params, token/header behavior, wrapper/backend path, response handling, emitted events, parent/coordinator state changes, and next modal/page. In the codebase stage, expand the selected request into numbered micro-steps and include small state/template/watch/validation/loading/error/timer/dropdown/cookie/useState details instead of giving only a summary.

## Final Delivery Rule

Apply this to every software project reply, including short follow-ups, explanations, reviews, and blocked or partial work. For changes identify affected files and results. For reviews lead with findings and file/line references, then assumptions and summary. Include OrangeBD-specific checks only where applicable.

Apply the workflow silently. Omit the workflow status footer. Follow the goal-first explanation and brief test summary above. Distinguish advice from execution. Never infer a pass from skipped checks.

Close with one line in the user's language before any required browser QA prompts. Keep it outside code and client deliverables. Honor an explicitly requested exact format.

- **Next step** — Give the next concrete action and who needs to take it, or state that nothing remains in scope. In manual learning mode close on the current action and wait. Complete only work delegated to you before reporting.

## Maintenance

See [consolidation record](references/consolidation.md) for the former entrypoint and preservation contract.
