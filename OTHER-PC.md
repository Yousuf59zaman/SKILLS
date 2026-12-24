# Apply this SKILLS update on another PC

<!-- skills-payload e0fe55aad0cb016f60991d43b3b4d01496b228815bd88f69f425b47a8a28f6c2 -->

After an owner-requested agent pull, read [AGENTS.md](AGENTS.md) and the [apply procedure](agent-sync/references/other-pc.md). Use the freshly pulled revision and respect any narrower request.

## What to apply

- Update only these skills in eligible installed clients using the scoped backup and comparison procedure. `agent-sync`.
- Refresh the standard Agent Sync copies first. Keep customized clients intact and use the reviewed checkout for publishing and installation. Update the managed pull and push reminder through the after-pull preview, apply and verification sequence.
- Repository instructions and metadata take effect from the refreshed checkout. Keep local personal instructions intact.

## Verify and recover

Compare each installed target with the reviewed source and repeat the preview. Report unchanged, applied, missing and blocked targets. Reload affected clients only as needed. If a change fails, restore only its private backup after checking for subsequent edits. Never transfer credentials or machine bindings.

## Additional steps

For this release, first refresh the matching Agent Sync instructions and scripts from the checkout, including `scripts/other-pc.mjs` beside `scripts/sync-agent-skills.mjs`. On a PC with a distinct OpenClaw skill, keep its local client list and use the OpenClaw procedure in [the guide](agent-sync/references/other-pc.md). Never replace a customized skill with a blanket copy. No browser, login or provider changes are required for this rule.

Run `node --test agent-sync/scripts/test-other-pc.mjs agent-sync/scripts/test-after-pull.mjs` in the checkout. For the managed client reminders, follow the preview, compatible apply and recheck steps in [AGENTS.md](AGENTS.md). Verify each updated reminder mentions both push and pull. Report a genuine local prerequisite separately. A browser pairing issue does not block installation of the publishing rule.
