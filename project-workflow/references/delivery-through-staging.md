# Project delivery through staging

**Browser QA override.** Apply the session permission rule in ../SKILL.md before any browser step. Without explicit permission for agent browser testing in this session, treat all browser checks below as user instructions and pending checks. Follow the handoff rule in ../SKILL.md. For browser QA execution or retest reports, omit both QA prompts even on failure or blockage. This overrides prompt instructions below.


Use this sequence for new projects. For existing projects inspect the current stage and apply the relevant steps. Preserve existing delivery contracts. Mark inapplicable steps explicitly. A workflow supplies guidance only. Verify authorization for writes, pushes, merges, database changes and deployments. If the owner is practicing manually, explain one step at a time and verify the result before advancing.

## 1. Plan and build locally

- Confirm audience, objective, roles, acceptance criteria, scope, time, ownership and release target. Track work in the team's ClickUp, Jira, Excel or existing tracker. Record the starting revision, outstanding edits and rollback point.
- Use supplied Figma designs with authorized MCP/CLI access. Otherwise document approved design exploration, original AI-assisted assets or OpenDesign. Check responsive layouts, accessibility and differences manually. Keep employer materials private unless cleared.
- Inspect actual package manager, lockfile, runtime, workspaces, migrations and scripts. Use the pinned toolchain. Start isolated local services. Example for HeyHomeX only: `docker compose up -d --wait postgres` then `pnpm dev`. Verify Docker is running first.
- Implement on the personal branch. Trace UI interaction through client request, endpoint, authorization, service, data layer and response. Use Swagger when available and read-only pgAdmin queries where applicable. Test success, invalid input, access denial, empty/loading/error states and regressions. Fix and repeat. Summarize the result in one short line unless testing detail is requested.

## 2. Git and continuous integration

- Confirm default branch and which pushes trigger external deployment before making changes. Default path: `dev-yousuf` (or each contributor's branch) via PR into `dev`, then via PR into `main` for staging. Optional shared dev site. Follow existing feature or hotfix policies where applicable. Production requires separate owner authorization.
- Inspect diffs, ignored files and actual Git tree including case-sensitive asset paths. Keep real env files, tokens, private references, unauthorized fonts, domain verification and generated outputs out of commits. Track approved static media, optimize large files or use approved storage. Test from a clean checkout. Verify CSS fallbacks and runtime asset URLs.
- Version CI under `.github/workflows/ci.yml` for GitHub. Trigger PRs targeting dev/main from any branch. For push coverage include actual contributor branches by explicit names or agreed patterns. HeyHomeX used only dev-yousuf on push. Avoid duplicate expensive jobs when feasible. Use read-only contents, reviewed action SHAs, checkout without persisted credentials, bounded timeout, explicit runtime and frozen installs. Keep CI and deploy toolchains aligned or record differences.
- Run lint, typecheck, build, and the **3-layer testing standard** in dependency order: (1) Unit tests (Jest/Vitest), (2) Backend API E2E tests against a disposable PostgreSQL service container with applied migrations (not skipped in CI), and (3) Frontend Playwright (`@playwright/test`) critical-journey E2E tests (8–15 core user flows across desktop/mobile + console error check) headlessly on PRs when web UI exists. Only use placeholders for checks requiring no live dependency. Never expose deployment secrets to PRs. Example verified API unit command from workspace root: `pnpm --filter @heyhomex/api exec jest --runInBand`. Check failing step logs, fix and rerun. Skipped layers (such as API E2E not wired in CI or missing Playwright web E2E) must be reported as unverified gaps. Local agent execution of Playwright still requires explicit in-session browser QA permission.
- After a successful run configure active rules for dev/main when authorized. Require PRs, resolved conversations, current base and the actual GitHub Actions job (`Checks` in HeyHomeX). Block deletion and force pushes. No routine bypass. Solo approvals 0, team policy typically 1+. Avoid blanket update restrictions. Verify effective rules and unprotected working branch.
- Review the exact diff and required checks at each PR head. Sync a stale base without rewriting shared history. Recheck after updates. Investigate failed optional checks and record scope before proceeding. Merge normally only within authority. Confirm commit on remote. Keep long-lived branches.

## 3. Isolated staging data and secrets

- Map local, CI, preview, staging, existing reviewer and production separately. Create a dedicated staging database with the approved provider and plan. Match the API region. For managed PostgreSQL such as Neon, enable optional auth or realtime only if designed for them. Avoid linking an existing live project. Confirm endpoint, branch and DB together, since database names can repeat.
- Use a direct TLS connection for pgAdmin and migrations and a compatible pooled runtime URL for serverless traffic. Register a distinct staging server, host, port (usually 5432), database and role. Verify SSL settings from provider. Use least privilege and separate runtime/migration credentials when possible.
- Keep real values in approved secret stores. Commit safe example keys only. Inspect actual env precedence. `.env.local` can point to a remote database. Explicitly load ignored `.env.staging` for manual tasks in an isolated process. Clear inherited overrides and abort on missing or unexpected target. Never echo credentials. Confirm backing up and rollback before changing populated data.
- Inspect schema, versioned SQL, destructive operations and seed code. Check `SELECT current_database(), current_user` and public table inventory first. For Prisma run `prisma migrate status`, then authorized `prisma migrate deploy` with verified staging configuration. Keep `migrate dev` local. Recheck status against repository migrations and inspect `_prisma_migrations` for completion, failures and rollback. Table count alone proves little.
- Seed approved sample data once where needed. Review deletes, reused logins, idempotency and external side effects. Never auto-seed on every deploy. Check row counts and representative records. Disable real payments and notifications for demos. Restrict public reviewer privileges, destructive actions and credential-based access even for sample data. Verify enforcement in code and negative tests.
- If automating migrations use a single serialized, protected release step with scoped credentials and recovery. Confirm migration completion before dependent code promotion. Git auto-deploy alone does not provide this ordering.

### Worked example for a pnpm and Prisma workspace

Confirm the scripts actually exist. For HeyHomeX the API working directory is `apps/api`. The app reads `DATABASE_URL`. In a fresh terminal, verify the effective direct host, database and schema without showing passwords. Confirm the expected staging project independently. A common database name such as `neondb` alone is insufficient. Keep the same validated environment for every command. Stop if the target changes.

1. With the approved staging URL in the process environment run `pnpm exec prisma migrate status`. Distinguish unapplied migrations on an empty database from connectivity or migration failures.
2. After approval run `pnpm exec prisma migrate deploy`. Check status again and compare the migration history to the committed migration directories. Inspect failed or rolled-back attempts separately.
3. Only on a designated fixture database with an approved seed, run `pnpm exec prisma db seed` if configured. In this project the equivalent direct entry point is `pnpm exec tsx prisma/seed.ts`. Run one command only. Explicit file loading on a compatible Node version uses `pnpm exec node --env-file=.env.staging --import tsx prisma/seed.ts` after checking the file and removing inherited URL overrides.
4. In pgAdmin verify the intended schema and sample rows with read-only queries. End the temporary session before local development.

```sql
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;
SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations" ORDER BY started_at;
SELECT (SELECT count(*) FROM "Property") AS properties, (SELECT count(*) FROM "User") AS users;
```

## 4. Deployment and automatic staging QA

- Verify access protection and expected audiences before exposure. For Vercel monorepos prefer independent projects when services release separately. Import the same repository, scope access and choose the API root first, then web. Confirm preset, install/build scripts, output, Node version, runtime region, Git connection and branch mapping. Only attach the intended database. Pin the server-side API URL exactly as its request builder expects. Keep secrets off the frontend. Confirm exact CORS origin after assigning the final web domain.
- For a dedicated staging project, Vercel Production can mean its stable staging alias. Scope secrets to that target. Give previews isolated resources or intentionally disable unneeded preview builds under approved policy. Document missing Preview variables separately. Never fix them by copying privileged staging credentials.
- Smoke-test deployed API health and a database-backed endpoint. A root 404 can be expected for an API. Check rendered web data, search, details, images, optimized images and video responses. A ready build can still have broken assets.
- Prove automatic CD using a reviewed change through both PRs. Observe provider deployment triggered by the merged SHA without manual redeploy. Compare deployed SHA, readiness, aliases and content for each affected service. Check unexpected skips, cache and rollback route.
- Prepare the manual and AI browser passes. Run the AI pass only on explicit in-session browser-test instructions. Test desktop/mobile, roles, login/logout, denied access, UI/API/database consistency, console/network failures and changed journeys. Fix, redeploy and retest until criteria pass. HTTP checks alone never establish browser QA. Record each pass separately.
- Update project docs and tracker with date, environment, commit, PRs, CI and deployment evidence, tests, gaps, rollback point and next action. Keep secrets out. Stop at staging unless explicitly authorized further.

### Example staging smoke test

For HeyHomeX map `apps/api` to the staging API and `apps/web` to the staging web project. API keys include `DATABASE_URL`, a unique `JWT_SECRET`, `JWT_EXPIRES_IN` and exact `WEB_ORIGIN`. Inspect reviewer endpoints separately from `AUTH_REVIEWER_MODE`. The web server uses `API_INTERNAL_URL` with the origin only because request paths include `/api`. Verify `/api/health`, `/api/v1/property`, `/` and `/search?q=Kailua`, open a listing and compare it with the API and database. Test direct and optimized image URLs, video playback and mobile layout. Recheck role boundaries before client review.

## Exceptions

Record deviations under `### Example staging smoke test

For HeyHomeX map `apps/api` to the staging API and `apps/web` to the staging web project. API keys include `DATABASE_URL`, a unique `JWT_SECRET`, `JWT_EXPIRES_IN` and exact `WEB_ORIGIN`. Inspect reviewer endpoints separately from `AUTH_REVIEWER_MODE`. The web server uses `API_INTERNAL_URL` with the origin only because request paths include `/api`. Verify `/api/health`, `/api/v1/property`, `/` and `/search?q=Kailua`, open a listing and compare it with the API and database. Test direct and optimized image URLs, video playback and mobile layout. Recheck role boundaries before client review.

## Exceptions` in the project's maintained delivery notes. Include date, default, actual choice, reason, affected environments, verification, rollback and outstanding risk. Keep evidence in that project. Promote reusable exceptions here only when approved.

- **Cloudflare Pages / Workers**: confirm Pages versus Workers, supported adapter and runtime, build output, bindings and environment scopes. Map the intended Git branch to the correct deployment target, verify preview and stable domain protection including alternate URLs, and test actual functions, storage and rollback. Use Git integration or an approved CI deploy path and avoid duplicate deployments. Do not assume Vercel settings apply.
- **Different stacks**: follow Composer and framework tests for Laravel, reviewed `php artisan migrate --force` only on the authorized target. Use Nuxt/Nitro presets appropriate to hosting. Static sites can omit API, database and seed steps. Preserve team release branches when main is real production.
- **HeyHomeX, 2026-12-18**: Next.js web and NestJS API on separate staging projects. pnpm CI, npm Vercel overrides. 35 migrations, 67 public entries and six sample listings. Two PRs delivered 26 assets. Both stable deployments matched the merge commit. Preview builds failed due to absent Preview variables. HTTP checks passed. Separate browser QA, reviewer privilege checks and automated migrations remained outstanding. These counts are example evidence only.
