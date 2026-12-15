#!/usr/bin/env node
// codex-multi-auth-app-setup — update + capture-back patch + launcher + verify
//
// 1) Optionally upgrade global `codex-multi-auth` to npm `@latest` (`--upgrade`)
//    and `@openai/codex` (`--upgrade-codex`), comparing installed vs latest.
// 2) Apply full modern capture-back + switch-safety patches across all 4 modular
//    entrypoints (validated transactionally before writing):
//      - dist/lib/codex-manager/persist-selected-account.js
//          * Direct ~/.codex/auth.json capture-back (wins over stale accounts.json)
//          * Saves rotated outgoing tokens BEFORE target refresh / activeIndex change
//          * Preserves ECODEXSWITCHREFRESH refusal guard on failed manual switches
//      - dist/lib/codex-manager/active-account-sync.js
//          * Captures rotated auth.json tokens before startup/wrapper auto-sync
//      - dist/lib/codex-manager/login-menu-data.js
//          * Captures rotated auth.json tokens before login-menu drift sync
//      - dist/lib/codex-manager/commands/best.js
//          * Captures rotated auth.json tokens before `best --live` probes
// 3) Install/verify `codex-app` launcher (`codex-app.ps1` + `.cmd` + `codex-stop-all.cmd`)
//    on user bin dir with strict no-downgrade revision checks.
// 4) Verify syntax, exports, and run the 7-scenario isolated capture-back test
//    (pure temp sandbox — real ~/.codex/auth.json and store are NEVER read or written).
//
// Idempotent. Dry-run by default; --apply to write. Never prints tokens.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = path.dirname(SCRIPT_DIR);

function hasFlag(name) { return args.includes(name); }
function readArg(name) {
  const i = args.indexOf(name);
  if (i !== -1) return args[i + 1];
  const eq = `${name}=`;
  for (const a of args) if (a.startsWith(eq)) return a.slice(eq.length);
  return undefined;
}
function info(m) { console.log(`cma-setup: ${m}`); }
function warn(m) { console.warn(`cma-setup: ${m}`); }
function fail(m) { console.error(`cma-setup: ${m}`); process.exit(1); }

const APPLY = hasFlag("--apply");
const CHECK = hasFlag("--check") || !APPLY;
const UPGRADE = hasFlag("--upgrade");
const UPGRADE_CODEX = hasFlag("--upgrade-codex");
const VERIFY_ONLY = hasFlag("--verify-only");
const SYNC_FROM_BIN = hasFlag("--sync-from-bin");
const SKIP_LAUNCHER = hasFlag("--skip-launcher");
const KEEP_RUNTIME_PROXY = hasFlag("--keep-runtime-proxy");

if (APPLY && hasFlag("--check")) {
  fail("use either --apply or --check, not both");
}

function pathExists(p) { try { fs.accessSync(p); return true; } catch { return false; } }
function normalizeJs(t) { return t.replace(/\r\n/g, "\n"); }
function timestamp() { return new Date().toISOString().replace(/[:.]/g, "-"); }

function compareSemver(a, b) {
  const parse = (v) => String(v || "").split("-")[0].split(".").map((n) => Number.parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < 3; i += 1) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  }
  return 0;
}

function backupBeforeEdit(file, backups) {
  if (!pathExists(file)) fail(`cannot patch missing file: ${file}`);
  const bak = `${file}.cma-setup-${timestamp()}.bak`;
  fs.copyFileSync(file, bak);
  backups.push(bak);
  return bak;
}

function replaceOnce(text, needle, replacement, label) {
  const idx = text.indexOf(needle);
  if (idx === -1) fail(`patch marker not found: ${label}`);
  if (text.indexOf(needle, idx + needle.length) !== -1) {
    fail(`patch marker matched multiple times: ${label}`);
  }
  return text.slice(0, idx) + replacement + text.slice(idx + needle.length);
}

function run(cmd, cargs, opts = {}) {
  return spawnSync(cmd, cargs, { encoding: "utf8", windowsHide: true, ...opts });
}

function runNpm(npmArgs, opts = {}) {
  if (process.platform === "win32") {
    const candidates = [
      path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js"),
      process.env.APPDATA ? path.join(process.env.APPDATA, "npm", "node_modules", "npm", "bin", "npm-cli.js") : null,
      path.join("C:\\Program Files\\nodejs", "node_modules", "npm", "bin", "npm-cli.js"),
    ].filter(Boolean);
    const npmCli = candidates.find((p) => pathExists(p));
    if (npmCli) {
      return run(process.execPath, [npmCli, ...npmArgs], opts);
    }
    return run("cmd.exe", ["/d", "/s", "/c", "npm.cmd", ...npmArgs], opts);
  }
  return run("npm", npmArgs, opts);
}

function locatePackageRoot() {
  const explicit = readArg("--package-root") || process.env.CODEX_MULTI_AUTH_PACKAGE_ROOT;
  if (explicit) return path.resolve(explicit);
  const npmRoot = runNpm(["root", "-g"]);
  if (npmRoot.status === 0 && npmRoot.stdout.trim()) {
    const c = path.join(npmRoot.stdout.trim(), "codex-multi-auth");
    if (pathExists(path.join(c, "package.json"))) return c;
  }
  if (process.env.APPDATA) {
    const c = path.join(process.env.APPDATA, "npm", "node_modules", "codex-multi-auth");
    if (pathExists(path.join(c, "package.json"))) return c;
  }
  fail("could not locate global codex-multi-auth package; pass --package-root or run `npm i -g codex-multi-auth@latest`");
}

function resolveCodexHome() {
  return path.resolve(readArg("--codex-home") || process.env.CODEX_HOME || path.join(os.homedir(), ".codex"));
}

function resolveBinDir() {
  const explicit = readArg("--bin-dir");
  if (explicit) return path.resolve(explicit);
  return path.join(os.homedir(), "bin");
}

function readPackageVersion(packageRoot) {
  try { return JSON.parse(fs.readFileSync(path.join(packageRoot, "package.json"), "utf8")).version; }
  catch { return undefined; }
}

function queryLatestNpmVersion(pkgName) {
  const r = runNpm(["view", pkgName, "version"], { timeout: 15000 });
  if (r.status === 0 && r.stdout && r.stdout.trim()) {
    return r.stdout.trim().split(/\r?\n/).pop().trim();
  }
  return undefined;
}

function ensurePackageVersion(packageRoot) {
  const v = readPackageVersion(packageRoot);
  if (!v) fail(`could not read codex-multi-auth version at ${packageRoot}`);
  const isModernMin = compareSemver(v, "2.6.0") >= 0;

  if (UPGRADE) {
    const latest = queryLatestNpmVersion("codex-multi-auth");
    if (latest) {
      const cmp = compareSemver(v, latest);
      if (cmp >= 0) {
        info(`codex-multi-auth ${v} is already at latest (${latest})`);
        return { version: v, upgraded: false, latest };
      }
      if (!APPLY) {
        info(`[dry-run] would upgrade codex-multi-auth ${v} -> ${latest}`);
        return { version: v, upgraded: false, latest };
      }
      info(`upgrading codex-multi-auth ${v} -> ${latest} ...`);
      const r = runNpm(["install", "-g", "codex-multi-auth@latest"], { stdio: "inherit" });
      if (r.status !== 0) fail("npm install -g codex-multi-auth@latest failed");
      const nv = readPackageVersion(packageRoot);
      info(`codex-multi-auth now ${nv}`);
      return { version: nv, upgraded: nv !== v, previous: v, latest };
    }
    // Offline / registry lookup failed: still allow explicit --apply --upgrade if < 2.6.0
    if (!APPLY) {
      info(`[dry-run] could not query npm latest; installed codex-multi-auth is ${v}`);
      return { version: v, upgraded: false, latest: undefined };
    }
    warn("could not query npm latest version; attempting `npm install -g codex-multi-auth@latest` directly");
    const r = runNpm(["install", "-g", "codex-multi-auth@latest"], { stdio: "inherit" });
    if (r.status !== 0) fail("npm install -g codex-multi-auth@latest failed");
    const nv = readPackageVersion(packageRoot);
    info(`codex-multi-auth now ${nv}`);
    return { version: nv, upgraded: nv !== v, previous: v, latest: nv };
  }

  if (isModernMin) {
    info(`codex-multi-auth ${v} (≥2.6 modular layout)`);
    return { version: v, upgraded: false };
  }
  if (!APPLY) {
    info(`codex-multi-auth ${v} is < 2.6.0; run with --apply --upgrade to install latest`);
    return { version: v, upgraded: false };
  }
  fail(`codex-multi-auth ${v} is < 2.6.0; the modern patch targets ≥2.6.0. Re-run with --apply --upgrade.`);
}

function maybeUpgradeCodex() {
  if (!APPLY || !UPGRADE_CODEX) return;
  info("upgrading @openai/codex -> latest ...");
  const r = runNpm(["install", "-g", "@openai/codex@latest"], { stdio: "inherit" });
  if (r.status !== 0) warn("npm install @openai/codex@latest failed (non-fatal; the app is MSIX anyway)");
}

// --- Canonical capture-back helper (v2: direct auth.json first + org/workspace match) ---
// Marker exported verbatim so verify/test suites can assert exact presence.
const CAPTURE_HELPER_VERSION = "CMA_CAPTURE_BACK_V2";

const CAPTURE_HELPER = `/**
 * CMA_CAPTURE_BACK_V2
 * Capture the live Codex CLI auth (~/.codex/auth.json that Codex CLI / ChatGPT
 * Desktop actually used and may have refreshed) back into the canonical
 * multi-auth store for the matched existing account BEFORE an account switch,
 * startup auto-sync, login drift-sync, or live quota probe overwrites auth.json
 * or refreshes with a now-stale stored refresh token.
 *
 * Reads auth.json directly first so a stale ~/.codex/accounts.json cannot shadow
 * freshly rotated tokens in auth.json; falls back to loadCodexCliState only if
 * auth.json is absent/unreadable. One-way capture only (CLI -> store): updates
 * an existing matched account's tokens, never creates accounts, never wipes a
 * stored token, preserves org accountIdSource, swallows all errors.
 */
async function readLiveCodexAuthSnapshot() {
    if (typeof getCodexCliAuthPath === "function" && typeof readFile === "function") {
        try {
            const authPath = getCodexCliAuthPath();
            if (typeof authPath === "string" && authPath.trim().length > 0) {
                const raw = await readFile(authPath, "utf-8");
                const parsed = JSON.parse(raw);
                const tokens = parsed && typeof parsed === "object" && parsed.tokens && typeof parsed.tokens === "object"
                    ? parsed.tokens
                    : null;
                if (tokens) {
                    const pickStr = (obj, keys) => {
                        for (const k of keys) {
                            if (typeof obj[k] === "string" && obj[k].trim().length > 0) {
                                return obj[k].trim();
                            }
                        }
                        return undefined;
                    };
                    const pickNum = (obj, keys) => {
                        for (const k of keys) {
                            const v = obj[k];
                            if (typeof v === "number" && Number.isFinite(v)) return v;
                            if (typeof v === "string" && v.trim().length > 0) {
                                const n = Number(v);
                                if (Number.isFinite(n)) return n;
                            }
                        }
                        return undefined;
                    };
                    const accessToken = pickStr(tokens, ["access_token", "accessToken"]) ?? "";
                    const refreshToken = pickStr(tokens, ["refresh_token", "refreshToken"]);
                    const idToken = pickStr(tokens, ["id_token", "idToken"]);
                    if (accessToken || refreshToken) {
                        const accountId = pickStr(tokens, ["account_id", "accountId"]) ??
                            (accessToken && typeof extractAccountId === "function" ? extractAccountId(accessToken) : undefined);
                        const rawEmail = (typeof extractAccountEmail === "function"
                            ? extractAccountEmail(accessToken, idToken)
                            : undefined) ?? pickStr(parsed, ["email", "user_email"]);
                        const email = typeof sanitizeEmail === "function"
                            ? sanitizeEmail(rawEmail)
                            : (typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : undefined);
                        let expiresAt = pickNum(tokens, ["expires_at", "expiresAt"]) ??
                            pickNum(parsed, ["expires_at", "expiresAt"]);
                        if (accessToken && typeof decodeJWT === "function") {
                            const decoded = decodeJWT(accessToken);
                            if (typeof decoded?.exp === "number" && Number.isFinite(decoded.exp)) {
                                expiresAt = decoded.exp * 1000;
                            }
                        }
                        return { accountId, email, accessToken, refreshToken, expiresAt, isActive: true };
                    }
                }
            }
        }
        catch {
            // Fall through to loadCodexCliState when auth.json is absent or unreadable.
        }
    }
    if (typeof loadCodexCliState === "function") {
        const state = await loadCodexCliState({ forceRefresh: true });
        if (!state || !Array.isArray(state.accounts) || state.accounts.length === 0) {
            return null;
        }
        const activeId = typeof state.activeAccountId === "string" ? state.activeAccountId.trim() : "";
        let snapshot;
        if (activeId) {
            snapshot = state.accounts.find((entry) => entry && entry.accountId === activeId);
        }
        if (!snapshot) {
            snapshot = state.accounts.find((entry) => entry && entry.isActive) ?? state.accounts[0];
        }
        return snapshot ?? null;
    }
    return null;
}

export async function captureCodexCliAuthIntoStorage(storage) {
    if (!storage || !Array.isArray(storage.accounts) || storage.accounts.length === 0) {
        return false;
    }
    try {
        const snapshot = await readLiveCodexAuthSnapshot();
        if (!snapshot) {
            return false;
        }
        const candidate = {
            accountId: snapshot.accountId,
            email: snapshot.email,
            refreshToken: snapshot.refreshToken,
        };
        let targetIndex = findMatchingAccountIndex(storage.accounts, candidate, {
            allowUniqueAccountIdFallbackWithoutEmail: true,
        });
        // #700 compatibility: store may keep an "org-..." accountId while auth.json
        // carries the workspace account_id returned by codexCliAccountIdFor.
        if ((typeof targetIndex !== "number" || targetIndex < 0) &&
            typeof snapshot.accountId === "string" &&
            snapshot.accountId.length > 0 &&
            typeof codexCliAccountIdFor === "function") {
            const matches = [];
            for (let i = 0; i < storage.accounts.length; i += 1) {
                const entry = storage.accounts[i];
                if (!entry) continue;
                const mappedId = codexCliAccountIdFor(entry, entry.accessToken);
                if (typeof mappedId === "string" && mappedId.trim() === snapshot.accountId) {
                    matches.push(i);
                }
            }
            if (matches.length === 1) {
                targetIndex = matches[0];
            }
        }
        if (typeof targetIndex !== "number" ||
            targetIndex < 0 ||
            targetIndex >= storage.accounts.length) {
            return false;
        }
        const account = storage.accounts[targetIndex];
        if (!account) {
            return false;
        }
        let changed = false;
        if (typeof snapshot.refreshToken === "string" &&
            snapshot.refreshToken.length > 0 &&
            snapshot.refreshToken !== account.refreshToken) {
            account.refreshToken = snapshot.refreshToken;
            changed = true;
        }
        const hasAccess = typeof snapshot.accessToken === "string" && snapshot.accessToken.length > 0;
        if (hasAccess && snapshot.accessToken !== account.accessToken) {
            account.accessToken = snapshot.accessToken;
            changed = true;
        }
        if (typeof snapshot.expiresAt === "number" &&
            Number.isFinite(snapshot.expiresAt) &&
            snapshot.expiresAt > 0 &&
            snapshot.expiresAt !== account.expiresAt &&
            (hasAccess ||
                !(typeof account.expiresAt === "number" && Number.isFinite(account.expiresAt)) ||
                snapshot.expiresAt > account.expiresAt)) {
            account.expiresAt = snapshot.expiresAt;
            changed = true;
        }
        if (typeof snapshot.accountId === "string" &&
            snapshot.accountId.length > 0 &&
            snapshot.accountId !== account.accountId &&
            account.accountIdSource !== "org") {
            account.accountId = snapshot.accountId;
            changed = true;
        }
        return changed;
    }
    catch {
        return false;
    }
}
`;

const CAPTURE_CALL = `    // Capture the outgoing (currently-active) account's live auth.json tokens
    // back into the store BEFORE mutating activeIndex or overwriting auth.json.
    // Persist immediately while activeIndex still points to the outgoing account
    // so even a refused target switch (ECODEXSWITCHREFRESH) preserves the rotated token.
    let capturedOutgoing = false;
    if (typeof storage.activeIndex === "number" &&
        storage.activeIndex >= 0 &&
        storage.activeIndex < storage.accounts.length &&
        storage.activeIndex !== targetIndex) {
        capturedOutgoing = await captureCodexCliAuthIntoStorage(storage);
    }
    else if (storage.activeIndex === targetIndex) {
        capturedOutgoing = await captureCodexCliAuthIntoStorage(storage);
    }
    else {
        capturedOutgoing = await captureCodexCliAuthIntoStorage(storage);
    }
    if (capturedOutgoing) {
        await saveAccountsWithRetry(storage, saveAccounts);
    }
`;

const MANUAL_REFRESH_REFUSE_GUARD = `            // Manual switches must not replace working auth with a stale token pair.
            // Refuse before the post-switch storage/auth save; outgoing rotated tokens
            // were already captured and persisted above while activeIndex was unchanged.
            if (setPin && switchReason === "manual") {
                const error = new Error("Account switch refused: credential refresh did not succeed. No replacement credentials were written by this operation. Sign in to the target account again before retrying.");
                error.code = "ECODEXSWITCHREFRESH";
                throw error;
            }
`;

function planPersistPatch(packageRoot) {
  const file = path.join(packageRoot, "dist", "lib", "codex-manager", "persist-selected-account.js");
  if (!pathExists(file)) fail(`expected ≥2.6 modular file not found: ${file}`);
  const original = normalizeJs(fs.readFileSync(file, "utf8"));

  const hasCapture = original.includes(CAPTURE_HELPER_VERSION);
  const hasRefuseGuard = original.includes('error.code = "ECODEXSWITCHREFRESH"');
  if (hasCapture && hasRefuseGuard) {
    return { label: "persist-selected-account.js", file, alreadyPatched: true, nextText: original };
  }
  if (original.includes("captureCodexCliAuthIntoStorage") && !hasCapture) {
    fail(`older capture-back v1 patch detected in ${file}; reinstall clean codex-multi-auth (--apply --upgrade) before applying v2`);
  }

  let text = original;
  if (!hasCapture) {
    text = replaceOnce(
      text,
      `import { setCodexCliActiveSelection } from "../codex-cli/writer.js";\n`,
      `import { readFile } from "node:fs/promises";
import { decodeJWT } from "../auth/auth.js";
import { getCodexCliAuthPath, loadCodexCliState } from "../codex-cli/state.js";
import { setCodexCliActiveSelection } from "../codex-cli/writer.js";
`,
      "persist-selected-account imports",
    );
    text = replaceOnce(
      text,
      `import { getStoragePath, readAffinityGenerationFromDisk, saveAccounts, } from "../storage.js";`,
      `import { findMatchingAccountIndex, getStoragePath, readAffinityGenerationFromDisk, saveAccounts, } from "../storage.js";`,
      "persist-selected-account storage import",
    );
    text = replaceOnce(
      text,
      `/**\n * Persist an explicit account selection and sync it to the Codex CLI state.`,
      `${CAPTURE_HELPER}/**\n * Persist an explicit account selection and sync it to the Codex CLI state.`,
      "persist-selected-account helper insertion",
    );
    text = replaceOnce(
      text,
      `    const account = storage.accounts[targetIndex];\n    if (!account) {\n        throw new Error(\`Account \${parsed} not found.\`);\n    }\n`,
      `    const account = storage.accounts[targetIndex];\n    if (!account) {\n        throw new Error(\`Account \${parsed} not found.\`);\n    }\n${CAPTURE_CALL}`,
      "persist-selected-account capture call",
    );
  }
  if (!hasRefuseGuard) {
    text = replaceOnce(
      text,
      `        else {\n            console.warn(\`Switch validation refresh failed for account \${parsed}: \${normalizeFailureDetail(refreshResult.message, refreshResult.reason)}.\`);\n        }`,
      `        else {\n${MANUAL_REFRESH_REFUSE_GUARD}            console.warn(\`Switch validation refresh failed for account \${parsed}: \${normalizeFailureDetail(refreshResult.message, refreshResult.reason)}.\`);\n        }`,
      "persist-selected-account ECODEXSWITCHREFRESH guard",
    );
  }
  return { label: "persist-selected-account.js", file, alreadyPatched: text === original, nextText: text };
}

function planActiveSyncPatch(packageRoot) {
  const file = path.join(packageRoot, "dist", "lib", "codex-manager", "active-account-sync.js");
  if (!pathExists(file)) fail(`expected ≥2.6 modular file not found: ${file}`);
  const original = normalizeJs(fs.readFileSync(file, "utf8"));
  const MARKER = "CMA_ACTIVE_SYNC_CAPTURE_V2";
  if (original.includes(MARKER)) {
    return { label: "active-account-sync.js", file, alreadyPatched: true, nextText: original };
  }

  let text = original;
  text = replaceOnce(
    text,
    `import { findMatchingAccountIndex, getStoragePath, loadAccounts, setStoragePath, withAccountStorageTransaction, } from "../storage.js";`,
    `import { findMatchingAccountIndex, getStoragePath, loadAccounts, saveAccounts, setStoragePath, withAccountStorageTransaction, } from "../storage.js";
import { saveAccountsWithRetry } from "./forecast-report-shared.js";
import { captureCodexCliAuthIntoStorage } from "./persist-selected-account.js";`,
    "active-account-sync imports",
  );
  text = replaceOnce(
    text,
    `    const prePassFingerprint = statFingerprint(storagePath);\n    const preMirrorFingerprints = statFingerprints(codexCliMirrorPaths());\n    const storage = await loadAccounts();\n    if (!storage || storage.accounts.length === 0) {\n        return false;\n    }\n`,
    `    let prePassFingerprint = statFingerprint(storagePath);\n    const preMirrorFingerprints = statFingerprints(codexCliMirrorPaths());\n    const storage = await loadAccounts();\n    if (!storage || storage.accounts.length === 0) {\n        return false;\n    }\n    // ${MARKER}: absorb live rotated auth.json tokens into storage before\n    // checking expiry or mirroring back into auth.json.\n    if (await captureCodexCliAuthIntoStorage(storage)) {\n        await saveAccountsWithRetry(storage, saveAccounts);\n        prePassFingerprint = statFingerprint(storagePath);\n    }\n`,
    "active-account-sync pre-sync capture",
  );
  return { label: "active-account-sync.js", file, alreadyPatched: text === original, nextText: text };
}

function planLoginMenuDataPatch(packageRoot) {
  const file = path.join(packageRoot, "dist", "lib", "codex-manager", "login-menu-data.js");
  if (!pathExists(file)) fail(`expected ≥2.6 modular file not found: ${file}`);
  const original = normalizeJs(fs.readFileSync(file, "utf8"));
  const MARKER = "CMA_LOGIN_MENU_CAPTURE_V2";
  if (original.includes(MARKER)) {
    return { label: "login-menu-data.js", file, alreadyPatched: true, nextText: original };
  }

  let text = original;
  text = replaceOnce(
    text,
    `import { setCodexCliActiveSelection } from "../codex-cli/writer.js";\n`,
    `import { setCodexCliActiveSelection } from "../codex-cli/writer.js";
import { saveAccounts } from "../storage.js";
import { saveAccountsWithRetry } from "./forecast-report-shared.js";
import { captureCodexCliAuthIntoStorage } from "./persist-selected-account.js";
`,
    "login-menu-data imports",
  );
  text = replaceOnce(
    text,
    `    try {\n        const cliState = await loadCodexCliState({ forceRefresh: true });\n`,
    `    try {\n        // ${MARKER}: capture rotated auth.json tokens into storage before\n        // inspecting drift or overwriting auth.json.\n        if (await captureCodexCliAuthIntoStorage(storage)) {\n            await saveAccountsWithRetry(storage, saveAccounts);\n        }\n        const cliState = await loadCodexCliState({ forceRefresh: true });\n`,
    "login-menu-data drift capture",
  );
  return { label: "login-menu-data.js", file, alreadyPatched: text === original, nextText: text };
}

function planBestCommandPatch(packageRoot) {
  const file = path.join(packageRoot, "dist", "lib", "codex-manager", "commands", "best.js");
  if (!pathExists(file)) fail(`expected ≥2.6 modular file not found: ${file}`);
  const original = normalizeJs(fs.readFileSync(file, "utf8"));
  const MARKER = "CMA_BEST_CMD_CAPTURE_V2";
  if (original.includes(MARKER)) {
    return { label: "commands/best.js", file, alreadyPatched: true, nextText: original };
  }

  let text = original;
  text = replaceOnce(
    text,
    `import { DEFAULT_LIVE_PROBE_MODEL } from "../quota-cache-helpers.js";\n`,
    `import { DEFAULT_LIVE_PROBE_MODEL } from "../quota-cache-helpers.js";
import { captureCodexCliAuthIntoStorage } from "../persist-selected-account.js";
`,
    "commands/best imports",
  );
  text = replaceOnce(
    text,
    `    const storage = await deps.loadAccounts();\n    if (!storage || storage.accounts.length === 0) {\n        if (options.json) {\n            logInfo(JSON.stringify({ error: "No accounts configured." }, null, 2));\n        }\n        else {\n            logInfo("No accounts configured.");\n        }\n        return 1;\n    }\n`,
    `    const storage = await deps.loadAccounts();\n    if (!storage || storage.accounts.length === 0) {\n        if (options.json) {\n            logInfo(JSON.stringify({ error: "No accounts configured." }, null, 2));\n        }\n        else {\n            logInfo("No accounts configured.");\n        }\n        return 1;\n    }\n    // ${MARKER}: capture rotated auth.json tokens before live quota probes.\n    if (await captureCodexCliAuthIntoStorage(storage)) {\n        await deps.saveAccounts(storage);\n    }\n`,
    "commands/best pre-probe capture",
  );
  return { label: "commands/best.js", file, alreadyPatched: text === original, nextText: text };
}

function applyAllPatches(packageRoot, changedFiles, backups) {
  // Plan ALL 4 patches in memory first so a missing anchor in any file aborts
  // cleanly with ZERO partial disk writes.
  const plans = [
    planPersistPatch(packageRoot),
    planActiveSyncPatch(packageRoot),
    planLoginMenuDataPatch(packageRoot),
    planBestCommandPatch(packageRoot),
  ];

  let anyPending = false;
  for (const p of plans) {
    if (p.alreadyPatched) {
      info(`${p.label}: capture-back v2 already present — skipping`);
      continue;
    }
    anyPending = true;
    if (APPLY) {
      backupBeforeEdit(p.file, backups);
      fs.writeFileSync(p.file, p.nextText, "utf8");
      changedFiles.push(p.file);
      info(`patched ${p.file}`);
    } else {
      info(`[dry-run] would patch ${p.file}`);
    }
  }

  return {
    plans,
    allPresent: !anyPending || APPLY,
    alreadyPatched: !anyPending,
    changed: APPLY && anyPending,
  };
}

function launcherRevision(text) {
  const m = /SHARED-CANONICAL-REVISION=(\d+)/.exec(String(text || ""));
  return m ? parseInt(m[1], 10) : 0;
}

function syncSkillFromBin(binDir) {
  const pairs = [
    ["codex-app.ps1", "codex-app.ps1"],
    ["codex-app.cmd", "codex-app.cmd"],
    ["codex-stop-all.cmd", "codex-stop-all.cmd"],
  ];
  const backupDir = path.join(os.homedir(), ".codex", "backups", `cma-skill-sync-${timestamp()}`);
  let createdBackupDir = false;
  for (const [binName, skillName] of pairs) {
    const from = path.join(binDir, binName);
    const to = path.join(SKILL_DIR, "scripts", skillName);
    if (!pathExists(from)) fail(`bin asset missing for skill sync: ${from}`);
    if (pathExists(to) && normalizeJs(fs.readFileSync(to, "utf8")) === normalizeJs(fs.readFileSync(from, "utf8"))) {
      info(`skill ${skillName} already matches bin`);
      continue;
    }
    if (!APPLY) {
      info(`[dry-run] would sync skill ${skillName} from bin`);
      continue;
    }
    if (pathExists(to)) {
      if (!createdBackupDir) { fs.mkdirSync(backupDir, { recursive: true }); createdBackupDir = true; }
      fs.copyFileSync(to, path.join(backupDir, skillName));
    }
    fs.copyFileSync(from, to);
    info(`synced skill ${skillName} from bin (backup in ${backupDir})`);
  }
}

function installLauncher(binDir, changedFiles, backups) {
  if (SKIP_LAUNCHER) {
    info("launcher check skipped (--skip-launcher)");
    return "skipped";
  }
  const ps1Src = path.join(SKILL_DIR, "scripts", "codex-app.ps1");
  const cmdSrc = path.join(SKILL_DIR, "scripts", "codex-app.cmd");
  const stopSrc = path.join(SKILL_DIR, "scripts", "codex-stop-all.cmd");
  if (!pathExists(ps1Src) || !pathExists(cmdSrc) || !pathExists(stopSrc)) fail("launcher assets missing in skill scripts/");
  const ps1Dst = path.join(binDir, "codex-app.ps1");
  const cmdDst = path.join(binDir, "codex-app.cmd");
  const stopDst = path.join(binDir, "codex-stop-all.cmd");
  const ps1Changed = !pathExists(ps1Dst) || normalizeJs(fs.readFileSync(ps1Dst, "utf8")) !== normalizeJs(fs.readFileSync(ps1Src, "utf8"));
  const cmdChanged = !pathExists(cmdDst) || normalizeJs(fs.readFileSync(cmdDst, "utf8")) !== normalizeJs(fs.readFileSync(cmdSrc, "utf8"));
  const stopChanged = !pathExists(stopDst) || normalizeJs(fs.readFileSync(stopDst, "utf8")) !== normalizeJs(fs.readFileSync(stopSrc, "utf8"));
  if (!ps1Changed && !cmdChanged && !stopChanged) {
    info(`codex-app launcher already up-to-date in ${binDir}`);
    return "up-to-date";
  }
  // No-downgrade rule (shared-canonical revision anchor): never copy an
  // older skill-bundled ps1 over a newer installed one, and never install
  // over same-revision drift. Repair with --sync-from-bin first.
  const srcRev = launcherRevision(fs.readFileSync(ps1Src, "utf8"));
  if (pathExists(ps1Dst)) {
    const dstRev = launcherRevision(fs.readFileSync(ps1Dst, "utf8"));
    if (dstRev > srcRev) fail(`refusing to downgrade ${ps1Dst} (installed revision ${dstRev} > skill revision ${srcRev}); sync the skill from bin first`);
    if (dstRev === srcRev && normalizeJs(fs.readFileSync(ps1Dst, "utf8")) !== normalizeJs(fs.readFileSync(ps1Src, "utf8"))) {
      fail(`refusing to install over same-revision drift in ${ps1Dst}; sync the skill from bin first`);
    }
  }
  if (!APPLY) {
    info(`[dry-run] would install codex-app.ps1 + codex-app.cmd + codex-stop-all.cmd to ${binDir}`);
    return "pending (--apply)";
  }
  if (!pathExists(binDir)) { fs.mkdirSync(binDir, { recursive: true }); info(`created ${binDir}`); }
  for (const [src, dst] of [[ps1Src, ps1Dst], [cmdSrc, cmdDst], [stopSrc, stopDst]]) {
    if (pathExists(dst)) {
      const b = `${dst}.cma-setup-${timestamp()}.bak`;
      fs.copyFileSync(dst, b);
      backups.push(b);
    }
    fs.copyFileSync(src, dst);
    changedFiles.push(dst);
  }
  info(`installed codex-app.ps1 + codex-app.cmd + codex-stop-all.cmd to ${binDir}`);
  const pathHasBin = (process.env.Path || process.env.PATH || "")
    .split(path.delimiter).some((p) => path.resolve(p) === path.resolve(binDir));
  if (!pathHasBin) warn(`${binDir} is not on PATH. Add it, or launch via full path.`);
  return "installed";
}

function checkSyntax(files) {
  for (const f of files) {
    const r = run(process.execPath, ["--check", f]);
    if (r.status !== 0) fail(`node --check failed for ${f}\n${r.stderr || r.stdout}`);
  }
  info(`syntax check OK (${files.length} files)`);
}

function pathToFileURLSafe(p) {
  let s = p.replace(/\\/g, "/");
  if (!s.startsWith("/")) s = "/" + s;
  return "file://" + encodeURI(s);
}

function importTest(packageRoot) {
  const targets = [
    pathToFileURLSafe(path.join(packageRoot, "dist", "lib", "codex-manager", "persist-selected-account.js")),
    pathToFileURLSafe(path.join(packageRoot, "dist", "lib", "codex-manager", "active-account-sync.js")),
    pathToFileURLSafe(path.join(packageRoot, "dist", "lib", "codex-manager", "login-menu-data.js")),
    pathToFileURLSafe(path.join(packageRoot, "dist", "lib", "codex-manager", "commands", "best.js")),
  ];
  const code = `Promise.all(${JSON.stringify(targets)}.map(u=>import(u))).then(([p])=>{if(typeof p.captureCodexCliAuthIntoStorage!=="function")process.exit(2);process.exit(0);}).catch(e=>{console.error(String(e&&e.stack||e));process.exit(1);});`;
  const r = run(process.execPath, ["--input-type=module", "-e", code]);
  if (r.status !== 0) fail(`import test failed (exit ${r.status})\n${r.stderr || r.stdout}`);
  info("import test OK (all 4 patched modules load cleanly + captureCodexCliAuthIntoStorage exported)");
}

function verifyCaptureBack(packageRoot) {
  const verify = path.join(SKILL_DIR, "scripts", "verify-capture-back.mjs");
  if (!pathExists(verify)) fail(`verify script missing: ${verify}`);
  const pkgArg = `--package-root=${packageRoot}`;
  const r = run(process.execPath, [verify, pkgArg], { stdio: "inherit" });
  if (r.status !== 0) fail(`isolated capture-back test FAILED (exit ${r.status})`);
  info("isolated capture-back test PASSED");
}

function resolveChatGptAumid() {
  if (process.platform !== "win32") return null;
  const ps = `try { $p = Get-AppxPackage -Name 'OpenAI.Codex' -ErrorAction SilentlyContinue; if ($p) { "$($p.PackageFamilyName)!App" } } catch { }`;
  const r = run("powershell.exe", ["-NoProfile", "-Command", ps]);
  if (r.status === 0 && r.stdout && r.stdout.trim()) return r.stdout.trim();
  return null;
}

function inspectAndCleanRuntimeProxy(packageRoot, codexHome, changedFiles, backups) {
  if (KEEP_RUNTIME_PROXY) {
    info("runtime proxy check skipped (--keep-runtime-proxy)");
    return "skipped (--keep-runtime-proxy)";
  }
  const configPath = path.join(codexHome, "config.toml");
  const cliEntry = path.join(packageRoot, "scripts", "codex-multi-auth.js");
  const hasConfig = pathExists(configPath);
  const configText = hasConfig ? fs.readFileSync(configPath, "utf8") : "";
  const hasProxyInConfig = /\bcodex-multi-auth-runtime-proxy\b/.test(configText);

  const startupCmdPath = process.platform === "win32" && process.env.APPDATA
    ? path.join(process.env.APPDATA, "Microsoft", "Windows", "Start Menu", "Programs", "Startup", "Codex Multi Auth Runtime Router.cmd")
    : null;
  const isDefaultHome = path.resolve(codexHome).toLowerCase() === path.resolve(path.join(os.homedir(), ".codex")).toLowerCase();
  const hasStartupRouterCmd = Boolean(isDefaultHome && startupCmdPath && pathExists(startupCmdPath));

  const cliEnv = {
    ...process.env,
    CI: "1",
    CODEX_HOME: codexHome,
    CODEX_CLI_CONFIG_PATH: configPath,
    CODEX_MULTI_AUTH_DIR: path.join(codexHome, "multi-auth"),
    CODEX_MULTI_AUTH_APP_BIND_CODEX_HOME: codexHome,
  };

  let statusText = "";
  if (pathExists(cliEntry)) {
    const st = run(process.execPath, [cliEntry, "rotation", "status"], { env: cliEnv, timeout: 15000 });
    statusText = `${st.stdout || ""}\n${st.stderr || ""}`;
  }
  const rotationEnabled = /Runtime rotation proxy:\s*enabled/i.test(statusText) ||
    /Stored setting:\s*enabled/i.test(statusText);
  const boundInStatus = /Codex app bind:\s*bound/i.test(statusText);
  const helperNotRunning = /Codex app helper:\s*not running/i.test(statusText);
  const needsUnbind = hasProxyInConfig || boundInStatus;
  const needsDisable = rotationEnabled;

  if (!needsUnbind && !needsDisable && !hasStartupRouterCmd) {
    info("direct Codex provider OK (no orphaned codex-multi-auth-runtime-proxy; rotation disabled)");
    return "clean (direct provider; rotation disabled)";
  }

  const reasons = [];
  if (hasProxyInConfig) reasons.push("config.toml references codex-multi-auth-runtime-proxy");
  if (boundInStatus && helperNotRunning) reasons.push("bound helper not running");
  if (rotationEnabled) reasons.push("runtime rotation enabled");
  if (hasStartupRouterCmd) reasons.push("stale Startup runtime-router launcher present");

  if (!APPLY) {
    warn(`[dry-run] orphaned/active runtime proxy detected (${reasons.join("; ")}); --apply will back up config.toml and run rotation unbind-app + rotation disable`);
    return `pending cleanup (${reasons.join("; ")})`;
  }

  if (!pathExists(cliEntry)) {
    fail(`cannot clean runtime proxy: CLI entry missing at ${cliEntry}`);
  }
  if (hasConfig && needsUnbind) {
    backupBeforeEdit(configPath, backups);
  }
  if (needsUnbind) {
    info("running `codex-multi-auth rotation unbind-app` to remove orphaned runtime proxy from config.toml ...");
    const u = run(process.execPath, [cliEntry, "rotation", "unbind-app"], { env: cliEnv, timeout: 15000 });
    if (u.status !== 0) {
      fail(`codex-multi-auth rotation unbind-app failed (exit ${u.status}): ${(u.stderr || u.stdout || "").trim()}`);
    }
    if (hasConfig) changedFiles.push(configPath);
  }
  if (needsDisable) {
    info("running `codex-multi-auth rotation disable` so fixed-account mode stays on direct OpenAI provider ...");
    const d = run(process.execPath, [cliEntry, "rotation", "disable"], { env: cliEnv, timeout: 15000 });
    if (d.status !== 0) {
      fail(`codex-multi-auth rotation disable failed (exit ${d.status}): ${(d.stderr || d.stdout || "").trim()}`);
    }
  }
  if (hasStartupRouterCmd && startupCmdPath && pathExists(startupCmdPath)) {
    const backupDir = path.join(os.homedir(), ".codex", "backups", `cma-startup-cleanup-${timestamp()}`);
    fs.mkdirSync(backupDir, { recursive: true });
    const bakPath = path.join(backupDir, path.basename(startupCmdPath));
    fs.copyFileSync(startupCmdPath, bakPath);
    backups.push(bakPath);
    fs.unlinkSync(startupCmdPath);
    changedFiles.push(startupCmdPath);
    info(`removed stale Startup runtime-router launcher (backup in ${bakPath})`);
  }
  if (hasConfig) {
    const afterConfig = fs.readFileSync(configPath, "utf8");
    if (/\bcodex-multi-auth-runtime-proxy\b/.test(afterConfig)) {
      fail(`codex-multi-auth-runtime-proxy still present in ${configPath} after rotation unbind-app`);
    }
  }
  info("cleaned orphaned runtime proxy and disabled runtime rotation (config.toml back on direct OpenAI provider)");
  return "cleaned (unbound + rotation disabled; restart Codex Desktop to reconnect)";
}

// --- main ---
const backups = [];
const changedFiles = [];
const packageRoot = locatePackageRoot();
const codexHome = resolveCodexHome();
const binDir = resolveBinDir();

info(`package root: ${packageRoot}`);
info(`codex home:   ${codexHome}`);
info(`bin dir:      ${binDir}`);
info(`mode:         ${APPLY ? "APPLY" : "DRY-RUN (--check)"}`);

const pkgInfo = ensurePackageVersion(packageRoot);
maybeUpgradeCodex();

const patchResult = applyAllPatches(packageRoot, changedFiles, backups);
const patchedFiles = patchResult.plans.map((p) => p.file);

if (VERIFY_ONLY) {
  if (patchResult.allPresent) {
    checkSyntax(patchedFiles);
    importTest(packageRoot);
    verifyCaptureBack(packageRoot);
  } else {
    fail("capture-back v2 patch not fully applied; run with --apply first.");
  }
  info("verify-only complete");
  process.exit(0);
}

if (SYNC_FROM_BIN) {
  syncSkillFromBin(binDir);
}

const launcherStatus = installLauncher(binDir, changedFiles, backups);
const proxyStatus = inspectAndCleanRuntimeProxy(packageRoot, codexHome, changedFiles, backups);

if (APPLY) {
  if (patchResult.allPresent) {
    checkSyntax(patchedFiles);
    importTest(packageRoot);
    verifyCaptureBack(packageRoot);
  }
} else if (patchResult.alreadyPatched) {
  info("dry-run: all 4 modules already patched — running isolated verification");
  checkSyntax(patchedFiles);
  importTest(packageRoot);
  verifyCaptureBack(packageRoot);
} else {
  info("dry-run: patch not yet fully applied — skipping verification (run --apply)");
}

const aumid = resolveChatGptAumid();
info(aumid ? `new ChatGPT desktop app AUMID: ${aumid}` : "new ChatGPT desktop app (OpenAI.Codex) not found — install from Microsoft Store");

info(`--- summary ---`);
info(`codex-multi-auth: ${pkgInfo.version}${pkgInfo.upgraded ? ` (upgraded from ${pkgInfo.previous})` : ""}`);
info(`capture-back v2 patch (4 modules + ECODEXSWITCHREFRESH): ${patchResult.alreadyPatched ? "present" : patchResult.changed ? "applied" : "pending (--apply)"}`);
info(`launcher: ${launcherStatus}`);
info(`direct provider / rotation: ${proxyStatus}`);
info(`AUMID: ${aumid || "not found"}`);
info(`files changed: ${changedFiles.length}; backups: ${backups.length}`);
if (backups.length) backups.forEach((b) => info(`  backup: ${b}`));
info(APPLY ? "done." : "dry-run complete; re-run with --apply to make changes.");
