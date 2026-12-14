---
name: codex-account-switch
description: Switch the standalone (routing-disabled) Codex multi-auth account to number N (1-5), repair it by delete + re-add when credential refresh fails, then sign ChatGPT web into the same Google mail and relaunch the Desktop app. Use when Yousuf says "switch to N", "switch codex account to N", or asks to change the active Codex account outside shared-backend mode. For shared-backend (routing-enabled) mode use codex-app-switch instead.
---

# Codex account switch (standalone, with re-login repair)

Owner-taught flow (learned live 2026-12-10, re-validated 2026-12-11): Yousuf only says the account
number. Agent runs the switch, checks which mail that number is, repairs the
stored credential by remove + re-add in the login menu when refresh fails,
then signs ChatGPT web in with the same Google mail and relaunches the
Desktop app onto the new auth.

## Mode gate (check first, read-only)

- If `%USERPROFILE%\.paseo\codex-shared-bridge\routing-enabled.json` EXISTS:
  stop. Shared mode is owned by `codex-app-switch` (stop -> switch -> boot).
  Never bare-switch in shared mode.
- If it does NOT exist (standalone, the 2026-12-10 state): use this skill.
  Bare `codex-multi-auth switch N` is correct here.
- Agent shells often lack `node`/`codex-multi-auth` on PATH. Always invoke
  by full path: `& "$env:APPDATA\npm\codex-multi-auth.cmd" ...`
  (PowerShell) or quoted path in cmd.exe terminals. Never guess from PATH.
- Read-only first: `list` for pin/state, and index->email mapping from
  `~/.codex/multi-auth/openai-codex-accounts.json` extracting ONLY
  index/email fields (never print tokens, account ids beyond the mail,
  or whole auth files).

## Step 1 - Try the switch

```powershell
& "$env:APPDATA\npm\codex-multi-auth.cmd" switch N
```

- Success (`Switched to account N: ... pinned`): note the mail for N, verify
  with `list` (pinned = N), then go to Step 5 (web sign-in) skipping repair.
  (Validated live: a direct switch can succeed first try - 2026-12-10
  switch-to-2 needed no repair.)
- Refused with `ECODEXSWITCHREFRESH` ("credential refresh did not succeed...
  Sign in to the target account again"): the stored credential for N is
  stale. Do NOT retry blindly. Go to Step 2 (repair). Nothing was written
  by the refused switch; the previous pin stays intact.
- The `list` state column is quota/health, NOT credential validity:
  a `ready` account can still refuse refresh (validated live 2026-12-11,
  an account marked `ready` still refused switch), and a
  `rate-limited` account can switch fine (2026-12-10 switch-to-2).
  Only the switch result itself proves credential health - just try it.

## Step 2 - Remove the target mail in the login menu (repair only)

Run the interactive login UI in a visible terminal (Paseo terminal works;
cmd.exe syntax: quoted path, no leading `&`):

```
"C:\Users\<user>\AppData\Roaming\npm\codex-multi-auth.cmd" login
```

Terminal lessons (learned live): send the command text with literal=true
and NO trailing newline, then a separate Enter key token - a literal
newline sometimes concatenates two commands onto one prompt line, which
executes garbage/help text. Verify the prompt line before Enter. The menu
can render blank for 6-12s while node loads; wait, then a Down/Enter
keypress triggers the first render. Capture with scrollback=true,
stripAnsi=false, and a start offset once history grows long.

Menu facts learned live (v2.25.0 dashboard):

- Saved Accounts order in the MENU is NOT storage order. Never count Downs
  from memory - use Search: press `/`, type the target mail prefix, Enter.
  The list filters to that one account.
- Move with Down ONE keypress at a time and capture after each: rapid keys
  are dropped during the ~200ms rerender. Confirm the `>` cursor sits on
  the exact target mail row before Enter.
- Enter opens account details (header shows the mail - verify it matches
  the target). Press `d` (Delete hotkey), then confirm dialog defaults to
  **No**: press Down (to Yes), verify `> Yes`, then Enter.
- Verify with `list`: total drops by 1, target mail gone, pin reconciled
  (accounts after the removed slot shift down one; pinned mail follows its
  account, not its old number).
- Never use Danger Zone / Delete All Accounts.

## Step 3 - Re-add the same mail (Manual OAuth in our browser tab)

Back in the login menu (cursor returns to Add New Account):

1. Enter (Add) -> Get Started: Down to **Manual / Incognito** -> Enter.
   (Easy mode opens the OS browser in a tab the browse extension cannot
   drive; Manual prints the auth URL and copies it to the clipboard.)
2. Read the URL from the clipboard (`Get-Clipboard -Raw` via shell; never
   repeat it to the user) and navigate an owned browse tab to it.
3. OpenAI login page -> **Continue with Google**.
4. Google chooser: select the target mail if listed; otherwise
   **Use another account**, type the target email, Next.
5. reCAPTCHA "I'm not a robot" may appear before the password page (click
   the checkbox and try to clear it) or may not appear at all (validated
   live both ways). At the password page, STOP and use browse `handoff`:
   the owner types the password and any 2FA himself. Never type, guess, or
   read credentials. Click the password field first so it is focused, then
   handoff with a message to type + Next + 2FA, then Continue. If handoff
   returns `continued` but the field is still empty (owner clicked
   Continue early), focus the field again and re-handoff with explicit
   type-first wording.
6. Workspace page: **GPT** is pre-checked (owner's choice) -> Continue.
7. Browser lands on `chrome-error://` (localhost:1455 refused is EXPECTED
   in Manual mode - no local server). Recover the full callback URL from
   the page: `performance.getEntriesByType('navigation')[0].name`.
   Verify its `state` matches the authorize URL state.
8. In the terminal paste prompt, paste the FULL callback URL
   (`http://localhost:1455/auth/callback?code=...&state=...`) and Enter.
   A bare code is rejected ("missing code or state parameter") and kills
   the attempt - restart from Step 3 if that happens.
9. Wait for `Added account. Total: N`. A warning that the automatically
   selected workspace is not authorized for these credentials (backend
   default used instead) is non-fatal - proceed. Answer `n` to "Add
   another account?", then `q` to quit the menu (it may return to the
   dashboard first - `q` there exits). Note: adding CLEARS the manual pin
   (`pinnedAccountIndex` becomes undefined; active points at the new
   account) - Step 4 is still required.
10. Numbering rotation: the re-added mail is now the LAST index. Re-read
    the index->email mapping; the target mail's NEW number is what the
    next switch uses. (Examples learned live: an old #1 account deleted
    and re-added rotated to #5 on 2026-12-10 and again on 2026-12-11;
    every remaining slot shifts down by one, e.g. `account-a`..`account-e`
    reorder after delete + re-add - always re-read the live mapping,
    never hardcode.)

## Step 4 - Pin the target mail

```powershell
& "$env:APPDATA\npm\codex-multi-auth.cmd" switch <NEW_INDEX_OF_TARGET_MAIL>
```

Verify: exit 0, `Switched to account ... (<mail>) (pinned...)`, and
`list` shows `pinned to account <NEW_INDEX>`. A `rate-limited` state after
this is quota state, not a credential failure - switch success is the gate.

## Step 5 - ChatGPT web sign-in with the same mail

In an owned browse tab on https://chatgpt.com/:

- Already signed in as a DIFFERENT account (the usual case): close any
  promo dialog covering the sidebar (e.g. Fast-mode), open the profile
  menu (`button[aria-label="Open profile menu"] >> nth=1` is the visible
  bottom profile button; nth=0 is a hidden icon button that fails clicks),
  click **Log out**, verify the confirm page shows the OLD mail, click
  **Log out**, wait for the "Welcome back / Choose an account" dialog.
- Logged-out or session-expired home: Log in -> Continue with Google
  (selector `text="Continue with Google" >> nth=0` when the role
  selector matches 2 elements), or "Log in to another account" from the
  Welcome back dialog.
- Google chooser: select the target mail. After a Step 3 repair it is
  now a saved Chrome account (no password needed); on a direct switch
  with no repair it may still be listed from earlier sign-ins.
- Workspace chooser: click **GPT**.
- "Transfer your account history?" dialog: choose **Start fresh** unless
  the owner explicitly asked to transfer personal data into the workspace.
  (The dialog is conditional - the 2026-12-11 run went straight home.)
- Verify the signed-in home (sidebar with chats/projects, composer).

## Step 6 - Relaunch Desktop onto the new auth

Standalone mode: the Desktop app re-reads `~/.codex/auth.json` at startup.

```powershell
$pfn = (Get-AppxPackage -Name "OpenAI.Codex" | Select-Object -First 1).PackageFamilyName
Stop-Process -Name "ChatGPT" -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
Start-Process "shell:AppsFolder\$pfn!App"
```

Resolve the AUMID dynamically (do not hardcode the family name). Verify
ChatGPT processes are back (count > 0; observed 9-10) and `list` still
shows the target pinned.

## Rules

- Discovery of the mail for number N is read-only and safe to show the
  owner (his own accounts, private session). Tokens never leave the store.
- Delete only after search-filter + details-header both show the target
  mail. One wrong Down can land on Delete All - verify cursor EVERY move.
- Terminal key sends drop when batched: one Down, capture, confirm `>`.
- Passwords/2FA: owner types them (handoff). CAPTCHA checkbox: try once,
  hand off if an image challenge appears.
- Reply briefly in Bangla/Banglish: target number now (note rotation if
  re-added), mail, pinned state, ChatGPT web signed-in mail, Desktop
  relaunched, and any quota/state note. No tokens, no OAuth URLs/codes.
- If any guard refuses unexpectedly (storage lock, state mismatch,
  workspace warning persisting), stop and report the exact stage.
