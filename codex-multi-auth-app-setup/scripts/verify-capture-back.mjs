#!/usr/bin/env node
// Isolated 7-scenario end-to-end capture-back verification for codex-multi-auth.
//
// Proves every real code path in a pure temp sandbox (CODEX_HOME, CODEX_MULTI_AUTH_DIR,
// CODEX_CLI_AUTH_PATH, CODEX_CLI_ACCOUNTS_PATH, CODEX_CLI_CONFIG_PATH all redirected to
// os.tmpdir()). Real ~/.codex/auth.json and real openai-codex-accounts.json are NEVER
// read or written. Zero outbound network requests. Zero real tokens printed.

import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
function readArg(name) {
  const i = args.indexOf(name);
  if (i !== -1) return args[i + 1];
  for (const a of args) if (a.startsWith(name + "=")) return a.slice(name.length + 1);
  return undefined;
}

let passed = 0;
function pass(m) { passed += 1; console.log(`cma-verify: PASS [${passed}] — ${m}`); }
function fail(m) { console.error(`cma-verify: FAIL — ${m}`); process.exit(1); }

function pathToFileURLSafe(p) {
  let s = p.replace(/\\/g, "/");
  if (!s.startsWith("/")) s = "/" + s;
  return "file://" + encodeURI(s);
}

function locatePackageRoot() {
  const explicit = readArg("--package-root") || process.env.CODEX_MULTI_AUTH_PACKAGE_ROOT;
  if (explicit) return path.resolve(explicit);
  if (process.env.APPDATA) {
    const c = path.join(process.env.APPDATA, "npm", "node_modules", "codex-multi-auth");
    if (fs.existsSync(path.join(c, "package.json"))) return c;
  }
  fail("could not locate codex-multi-auth package; pass --package-root=<path>");
}

function makeFakeJwt(payload) {
  const b64u = (obj) => Buffer.from(JSON.stringify(obj), "utf8")
    .toString("base64")
    .replace(/=+$/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  return `${b64u({ alg: "none", typ: "JWT" })}.${b64u(payload)}.synthetic_sig`;
}

function assertEq(actual, expected, label) {
  if (actual !== expected) {
    fail(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n", "utf8");
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

async function main() {
  const packageRoot = locatePackageRoot();
  const persistFile = path.join(packageRoot, "dist", "lib", "codex-manager", "persist-selected-account.js");
  const activeSyncFile = path.join(packageRoot, "dist", "lib", "codex-manager", "active-account-sync.js");
  const loginMenuFile = path.join(packageRoot, "dist", "lib", "codex-manager", "login-menu-data.js");
  const storageFile = path.join(packageRoot, "dist", "lib", "storage.js");
  const stateFile = path.join(packageRoot, "dist", "lib", "codex-cli", "state.js");
  const cliEntry = path.join(packageRoot, "scripts", "codex-multi-auth.js");

  for (const f of [persistFile, activeSyncFile, loginMenuFile, storageFile, stateFile, cliEntry]) {
    if (!fs.existsSync(f)) fail(`required package file missing: ${f}`);
  }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cma-verify-v2-"));
  const savedEnv = { ...process.env };
  const originalFetch = globalThis.fetch;
  const realCodexConfigPath = path.join(os.homedir(), ".codex", "config.toml");
  const hashIfExists = (p) => fs.existsSync(p)
    ? crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex")
    : null;
  const realConfigHashBefore = hashIfExists(realCodexConfigPath);

  const setSandboxEnv = (dir) => {
    const multiAuthDir = path.join(dir, "multi-auth");
    const authPath = path.join(dir, "auth.json");
    const accountsPath = path.join(dir, "accounts.json");
    const configPath = path.join(dir, "config.toml");
    const storagePath = path.join(multiAuthDir, "openai-codex-accounts.json");
    fs.mkdirSync(multiAuthDir, { recursive: true });
    process.env.CODEX_HOME = dir;
    process.env.CODEX_MULTI_AUTH_DIR = multiAuthDir;
    process.env.CODEX_CLI_AUTH_PATH = authPath;
    process.env.CODEX_CLI_ACCOUNTS_PATH = accountsPath;
    process.env.CODEX_CLI_CONFIG_PATH = configPath;
    delete process.env.CODEX_MULTI_AUTH_SYNC_CODEX_CLI;
    delete process.env.CODEX_AUTH_SYNC_CODEX_CLI;
    return { dir, multiAuthDir, authPath, accountsPath, configPath, storagePath };
  };

  try {
    const sb0 = setSandboxEnv(path.join(tmp, "s1"));
    const persistMod = await import(pathToFileURLSafe(persistFile));
    const activeSyncMod = await import(pathToFileURLSafe(activeSyncFile));
    const loginMenuMod = await import(pathToFileURLSafe(loginMenuFile));
    const storageMod = await import(pathToFileURLSafe(storageFile));
    const stateMod = await import(pathToFileURLSafe(stateFile));

    if (typeof persistMod.captureCodexCliAuthIntoStorage !== "function") {
      fail("captureCodexCliAuthIntoStorage is not exported — patch not applied");
    }

    const futureExpSec = Math.floor(Date.now() / 1000) + 7200;
    const futureExpMs = futureExpSec * 1000;
    const pastExpMs = Date.now() - 3600_000;

    const acc1JwtRotated = makeFakeJwt({
      exp: futureExpSec,
      email: "acc1@example.invalid",
      "https://api.openai.com/auth": { chatgpt_account_id: "ws-acc1-uuid" },
    });
    const acc1JwtOld = makeFakeJwt({
      exp: Math.floor(pastExpMs / 1000),
      email: "acc1@example.invalid",
      "https://api.openai.com/auth": { chatgpt_account_id: "ws-acc1-uuid" },
    });
    const acc2JwtValid = makeFakeJwt({
      exp: futureExpSec,
      email: "acc2@example.invalid",
      "https://api.openai.com/auth": { chatgpt_account_id: "ws-acc2-uuid" },
    });
    const acc2JwtExpired = makeFakeJwt({
      exp: Math.floor(pastExpMs / 1000),
      email: "acc2@example.invalid",
      "https://api.openai.com/auth": { chatgpt_account_id: "ws-acc2-uuid" },
    });

    // --- Scenario 1: Direct auth.json capture + org-vs-workspace ID matching ---
    const s1RotatedRt = "rt.1.ROTATED_S1";
    writeJson(sb0.authPath, {
      auth_mode: "chatgpt",
      tokens: {
        access_token: acc1JwtRotated,
        refresh_token: s1RotatedRt,
        account_id: "ws-acc1-uuid",
      },
      last_refresh: new Date().toISOString(),
    });
    const st1 = {
      version: 3,
      accounts: [{
        accountId: "org-ACC1-PRESERVED",
        accountIdSource: "org",
        email: "acc1@example.invalid",
        refreshToken: "rt.1.OLD_S1",
        accessToken: acc1JwtOld,
        expiresAt: pastExpMs,
        enabled: true,
      }],
      activeIndex: 0,
      activeIndexByFamily: {},
    };
    assertEq(await persistMod.captureCodexCliAuthIntoStorage(st1), true, "S1 capture return");
    assertEq(st1.accounts[0].refreshToken, "rt.1.ROTATED_S1", "S1 refreshToken");
    assertEq(st1.accounts[0].accessToken, acc1JwtRotated, "S1 accessToken");
    assertEq(st1.accounts[0].expiresAt, futureExpMs, "S1 expiresAt");
    assertEq(st1.accounts[0].accountId, "org-ACC1-PRESERVED", "S1 org accountId preserved");
    pass("direct auth.json rotated tokens captured while preserving org identity");

    // --- Scenario 2: auth.json wins even when stale accounts.json exists ---
    const sb2 = setSandboxEnv(path.join(tmp, "s2"));
    stateMod.clearCodexCliStateCache();
    writeJson(sb2.accountsPath, {
      activeAccountId: "ws-acc1-uuid",
      accounts: [{
        accountId: "ws-acc1-uuid",
        email: "acc1@example.invalid",
        refreshToken: "rt.1.STALE_FROM_ACCOUNTS_JSON",
        accessToken: acc1JwtOld,
        isActive: true,
      }],
    });
    const s2FreshRt = "rt.1.FRESH_FROM_AUTH_JSON";
    writeJson(sb2.authPath, {
      auth_mode: "chatgpt",
      tokens: {
        access_token: acc1JwtRotated,
        refresh_token: s2FreshRt,
        account_id: "ws-acc1-uuid",
      },
    });
    const st2 = {
      version: 3,
      accounts: [{
        accountId: "ws-acc1-uuid",
        accountIdSource: "token",
        email: "acc1@example.invalid",
        refreshToken: "rt.1.STALE_FROM_ACCOUNTS_JSON",
        accessToken: acc1JwtOld,
        expiresAt: pastExpMs,
        enabled: true,
      }],
      activeIndex: 0,
      activeIndexByFamily: {},
    };
    assertEq(await persistMod.captureCodexCliAuthIntoStorage(st2), true, "S2 capture return");
    assertEq(st2.accounts[0].refreshToken, "rt.1.FRESH_FROM_AUTH_JSON", "S2 auth.json beat stale accounts.json");
    pass("auth.json wins over stale accounts.json (no shadow bug)");

    // --- Scenario 3: Full persistAndSyncSelectedAccount switch (Acc 1 -> Acc 2) ---
    const sb3 = setSandboxEnv(path.join(tmp, "s3"));
    stateMod.clearCodexCliStateCache();
    storageMod.setStoragePathDirect(sb3.storagePath);
    const initialStore3 = {
      version: 3,
      accounts: [
        {
          accountId: "ws-acc1-uuid",
          accountIdSource: "token",
          email: "acc1@example.invalid",
          refreshToken: "rt.1.OLD_BEFORE_SWITCH",
          accessToken: acc1JwtOld,
          expiresAt: pastExpMs,
          enabled: true,
        },
        {
          accountId: "ws-acc2-uuid",
          accountIdSource: "token",
          email: "acc2@example.invalid",
          refreshToken: "rt.2.TARGET_VALID",
          accessToken: acc2JwtValid,
          expiresAt: futureExpMs,
          enabled: true,
        },
      ],
      activeIndex: 0,
      activeIndexByFamily: { codex: 0 },
      pinnedAccountIndex: 0,
    };
    writeJson(sb3.storagePath, initialStore3);
    const s3RotatedRt = "rt.1.ROTATED_BY_CODEX_CLI";
    writeJson(sb3.authPath, {
      auth_mode: "chatgpt",
      tokens: {
        access_token: acc1JwtRotated,
        refresh_token: s3RotatedRt,
        account_id: "ws-acc1-uuid",
      },
      email: "acc1@example.invalid",
    });
    const loaded3 = await storageMod.loadAccounts();
    const res3 = await persistMod.persistAndSyncSelectedAccount({
      storage: loaded3,
      targetIndex: 1,
      parsed: 2,
      switchReason: "manual",
      setPin: true,
      bumpAffinityGeneration: true,
    });
    assertEq(res3.synced, true, "S3 synced to auth.json");
    const diskStore3 = readJson(sb3.storagePath);
    const diskAuth3 = readJson(sb3.authPath);
    assertEq(diskStore3.accounts[0].refreshToken, "rt.1.ROTATED_BY_CODEX_CLI", "S3 outgoing acc1 refresh captured on disk");
    assertEq(diskStore3.accounts[0].accessToken, acc1JwtRotated, "S3 outgoing acc1 access captured on disk");
    assertEq(diskStore3.activeIndex, 1, "S3 activeIndex switched to acc2");
    assertEq(diskStore3.pinnedAccountIndex, 1, "S3 pinnedAccountIndex switched to acc2");
    assertEq(diskAuth3.tokens.refresh_token, "rt.2.TARGET_VALID", "S3 auth.json now holds acc2");
    pass("full switch (Acc 1 -> Acc 2) saved outgoing Acc 1 rotated token before writing Acc 2 to auth.json");

    // --- Scenario 4: Refused manual switch (ECODEXSWITCHREFRESH) still saves outgoing token & preserves auth.json ---
    const sb4 = setSandboxEnv(path.join(tmp, "s4"));
    stateMod.clearCodexCliStateCache();
    storageMod.setStoragePathDirect(sb4.storagePath);
    const initialStore4 = {
      version: 3,
      accounts: [
        {
          accountId: "ws-acc1-uuid",
          accountIdSource: "token",
          email: "acc1@example.invalid",
          refreshToken: "rt.1.OLD_BEFORE_REFUSED",
          accessToken: acc1JwtOld,
          expiresAt: pastExpMs,
          enabled: true,
        },
        {
          accountId: "ws-acc2-uuid",
          accountIdSource: "token",
          email: "acc2@example.invalid",
          refreshToken: "rt.2.DEAD_TARGET",
          accessToken: acc2JwtExpired,
          expiresAt: pastExpMs,
          enabled: true,
        },
      ],
      activeIndex: 0,
      activeIndexByFamily: { codex: 0 },
      pinnedAccountIndex: 0,
    };
    writeJson(sb4.storagePath, initialStore4);
    const s4RotatedRt = "rt.1.ROTATED_SURVIVES_REFUSE";
    writeJson(sb4.authPath, {
      auth_mode: "chatgpt",
      tokens: {
        access_token: acc1JwtRotated,
        refresh_token: s4RotatedRt,
        account_id: "ws-acc1-uuid",
      },
      email: "acc1@example.invalid",
    });
    // Stub fetch offline so queuedRefresh fails deterministically with zero network traffic.
    globalThis.fetch = async () => new Response(JSON.stringify({ error: "invalid_grant" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
    let threwCode = null;
    const loaded4 = await storageMod.loadAccounts();
    try {
      await persistMod.persistAndSyncSelectedAccount({
        storage: loaded4,
        targetIndex: 1,
        parsed: 2,
        switchReason: "manual",
        setPin: true,
        bumpAffinityGeneration: true,
      });
    } catch (err) {
      threwCode = err?.code || "NO_CODE";
    } finally {
      globalThis.fetch = originalFetch;
    }
    assertEq(threwCode, "ECODEXSWITCHREFRESH", "S4 threw ECODEXSWITCHREFRESH");
    const diskStore4 = readJson(sb4.storagePath);
    const diskAuth4 = readJson(sb4.authPath);
    assertEq(diskStore4.accounts[0].refreshToken, "rt.1.ROTATED_SURVIVES_REFUSE", "S4 outgoing acc1 saved even on refused switch");
    assertEq(diskStore4.activeIndex, 0, "S4 activeIndex remained on acc1");
    assertEq(diskStore4.pinnedAccountIndex, 0, "S4 pin remained on acc1");
    assertEq(diskAuth4.tokens.refresh_token, "rt.1.ROTATED_SURVIVES_REFUSE", "S4 auth.json untouched");
    pass("refused manual switch (ECODEXSWITCHREFRESH) preserved auth.json AND saved outgoing rotated token");

    // --- Scenario 5: autoSyncActiveAccountToCodex absorbs rotated auth.json without clobbering ---
    const sb5 = setSandboxEnv(path.join(tmp, "s5"));
    stateMod.clearCodexCliStateCache();
    activeSyncMod.resetActiveAccountSyncMetaForTests();
    storageMod.setStoragePath(null);
    const initialStore5 = {
      version: 3,
      accounts: [{
        accountId: "ws-acc1-uuid",
        accountIdSource: "token",
        email: "acc1@example.invalid",
        refreshToken: "rt.1.OLD_STALE_STORE",
        accessToken: acc1JwtOld,
        expiresAt: pastExpMs,
        enabled: true,
      }],
      activeIndex: 0,
      activeIndexByFamily: { codex: 0 },
    };
    writeJson(sb5.storagePath, initialStore5);
    const s5FreshRt = "rt.1.FRESH_AUTOSYNC";
    writeJson(sb5.authPath, {
      auth_mode: "chatgpt",
      tokens: {
        access_token: acc1JwtRotated,
        refresh_token: s5FreshRt,
        account_id: "ws-acc1-uuid",
      },
      email: "acc1@example.invalid",
    });
    globalThis.fetch = async () => { throw new Error("unexpected network refresh during autoSync!"); };
    let synced5;
    try {
      synced5 = await activeSyncMod.autoSyncActiveAccountToCodex();
    } finally {
      globalThis.fetch = originalFetch;
    }
    assertEq(synced5, true, "S5 autoSync returned true");
    const diskStore5 = readJson(sb5.storagePath);
    const diskAuth5 = readJson(sb5.authPath);
    assertEq(diskStore5.accounts[0].refreshToken, "rt.1.FRESH_AUTOSYNC", "S5 store absorbed rotated refresh");
    assertEq(diskAuth5.tokens.refresh_token, "rt.1.FRESH_AUTOSYNC", "S5 auth.json retained rotated refresh");
    pass("autoSyncActiveAccountToCodex absorbed rotated auth.json instead of overwriting with stale store token");

    // --- Scenario 6: syncCodexCliActiveSelectionIfDrifted captures drifted rotated token before resync ---
    const sb6 = setSandboxEnv(path.join(tmp, "s6"));
    stateMod.clearCodexCliStateCache();
    storageMod.setStoragePathDirect(sb6.storagePath);
    const initialStore6 = {
      version: 3,
      accounts: [
        {
          accountId: "ws-acc1-uuid",
          accountIdSource: "token",
          email: "acc1@example.invalid",
          refreshToken: "rt.1.OLD_DRIFT",
          accessToken: acc1JwtOld,
          expiresAt: pastExpMs,
          enabled: true,
        },
        {
          accountId: "ws-acc2-uuid",
          accountIdSource: "token",
          email: "acc2@example.invalid",
          refreshToken: "rt.2.ACTIVE_STORE",
          accessToken: acc2JwtValid,
          expiresAt: futureExpMs,
          enabled: true,
        },
      ],
      activeIndex: 1,
      activeIndexByFamily: { codex: 1 },
    };
    writeJson(sb6.storagePath, initialStore6);
    const s6DriftRt = "rt.1.DRIFT_ROTATED";
    writeJson(sb6.authPath, {
      auth_mode: "chatgpt",
      tokens: {
        access_token: acc1JwtRotated,
        refresh_token: s6DriftRt,
        account_id: "ws-acc1-uuid",
      },
      email: "acc1@example.invalid",
    });
    const loaded6 = await storageMod.loadAccounts();
    const res6 = await loginMenuMod.syncCodexCliActiveSelectionIfDrifted(loaded6);
    assertEq(res6, true, "S6 drift sync resynced active selection");
    const diskStore6 = readJson(sb6.storagePath);
    const diskAuth6 = readJson(sb6.authPath);
    assertEq(diskStore6.accounts[0].refreshToken, "rt.1.DRIFT_ROTATED", "S6 drifted acc1 token captured before resync");
    assertEq(diskAuth6.tokens.refresh_token, "rt.2.ACTIVE_STORE", "S6 auth.json resynced to active acc2");
    pass("syncCodexCliActiveSelectionIfDrifted captured drifted account's rotated token before resync");

    // --- Scenario 7: Real CLI subprocess (`codex-multi-auth switch 2`) in isolated temp sandbox ---
    const sb7 = setSandboxEnv(path.join(tmp, "s7"));
    writeJson(sb7.storagePath, {
      version: 3,
      accounts: [
        {
          accountId: "ws-acc1-uuid",
          accountIdSource: "token",
          email: "acc1@example.invalid",
          refreshToken: "rt.1.CLI_OLD",
          accessToken: acc1JwtOld,
          expiresAt: pastExpMs,
          enabled: true,
        },
        {
          accountId: "ws-acc2-uuid",
          accountIdSource: "token",
          email: "acc2@example.invalid",
          refreshToken: "rt.2.CLI_TARGET",
          accessToken: acc2JwtValid,
          expiresAt: futureExpMs,
          enabled: true,
        },
      ],
      activeIndex: 0,
      activeIndexByFamily: { codex: 0 },
      pinnedAccountIndex: 0,
    });
    const s7CliRt = "rt.1.CLI_ROTATED_LIVE";
    writeJson(sb7.authPath, {
      auth_mode: "chatgpt",
      tokens: {
        access_token: acc1JwtRotated,
        refresh_token: s7CliRt,
        account_id: "ws-acc1-uuid",
      },
      email: "acc1@example.invalid",
    });
    writeJson(path.join(sb7.multiAuthDir, "first-run-setup.json"), { version: 2 });
    const cliEnv = {
      ...savedEnv,
      CI: "1",
      CODEX_HOME: sb7.dir,
      CODEX_MULTI_AUTH_DIR: sb7.multiAuthDir,
      CODEX_MULTI_AUTH_APP_BIND_CODEX_HOME: sb7.dir,
      CODEX_MULTI_AUTH_RUNTIME_ROTATION_PROXY: "0",
      CODEX_MULTI_AUTH_APP_BIND: "0",
      CODEX_MULTI_AUTH_APP_BIND_INSTALL: "0",
      CODEX_MULTI_AUTH_APP_LAUNCHER_INSTALL: "0",
      CODEX_MULTI_AUTH_ENFORCE_CLI_FILE_AUTH_STORE: "0",
      CODEX_CLI_AUTH_PATH: sb7.authPath,
      CODEX_CLI_ACCOUNTS_PATH: sb7.accountsPath,
      CODEX_CLI_CONFIG_PATH: sb7.configPath,
    };
    delete cliEnv.CODEX_MULTI_AUTH_SYNC_CODEX_CLI;
    delete cliEnv.CODEX_AUTH_SYNC_CODEX_CLI;
    const cliRes = spawnSync(process.execPath, [cliEntry, "switch", "2"], {
      encoding: "utf8",
      env: cliEnv,
      windowsHide: true,
      timeout: 15000,
    });
    if (cliRes.status !== 0) {
      fail(`S7 real CLI subprocess failed (exit ${cliRes.status}): ${cliRes.stderr || cliRes.stdout}`);
    }
    const diskStore7 = readJson(sb7.storagePath);
    const diskAuth7 = readJson(sb7.authPath);
    assertEq(diskStore7.accounts[0].refreshToken, "rt.1.CLI_ROTATED_LIVE", "S7 CLI captured outgoing acc1 rotated token");
    assertEq(diskStore7.activeIndex, 1, "S7 CLI switched activeIndex to 1");
    assertEq(diskStore7.pinnedAccountIndex, 1, "S7 CLI pinned account 2");
    assertEq(diskAuth7.tokens.refresh_token, "rt.2.CLI_TARGET", "S7 CLI wrote acc2 to auth.json");
    pass("real CLI subprocess (`codex-multi-auth switch 2`) captured Acc 1 rotated token and switched auth.json to Acc 2");

    const realConfigHashAfter = hashIfExists(realCodexConfigPath);
    if (realConfigHashAfter !== realConfigHashBefore) {
      fail("isolation violation: real ~/.codex/config.toml changed during isolated verification!");
    }

    console.log(`cma-verify: ALL ${passed}/7 SCENARIOS PASSED (zero live files touched)`);
  } finally {
    globalThis.fetch = originalFetch;
    for (const k of Object.keys(process.env)) {
      if (!(k in savedEnv)) delete process.env[k];
    }
    Object.assign(process.env, savedEnv);
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* best effort */ }
  }
}

main().catch((e) => fail(String(e && e.stack || e)));
