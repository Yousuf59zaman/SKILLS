# SKILLS

**Every agent handling an authorized push to main** must ship matching [other-PC instructions](OTHER-PC.md) in that revision. Follow the [publication checklist](agent-sync/references/other-pc.md).

**Agents handling an owner-requested pull from main** should read [AGENTS.md](AGENTS.md) after the fast-forward, even if the repository is current. Read the current handoff, reconcile missed revisions and apply and verify all compatible updates as part of that request.

- [Agent sync](agent-sync/SKILL.md) includes the scoped after-pull command and the separate project workflow installer.
- [Personal Chrome setup](tools/personal-chrome/README.md) describes what transfers and which checks stay local.

A terminal-only Git pull updates the files. It does not run the installer. No background sync or automatic Git hooks are used.
