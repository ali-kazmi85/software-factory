# Optional: parallel lanes

Lanes let one coordinator work on up to N issues at once (`/next-task --lanes 2`), each in its own worktree with its own builder and verifiers, while shipping stays one PR at a time. Offer this only once the single-lane loop has run cleanly for a few tasks, and only if the backlog has `area:` labels: unlabelled, `area:factory` and `area:infra` issues always run alone, so without labels lanes mostly sit idle.

## Prerequisites
- Local test runs must not collide. Each run needs its own ports, build folder and local service instances. Nook derives a block of ten ports per issue (`20000 + 10 × (issue mod 1200)`) and passes them as env vars to its e2e harness, which refuses a port it didn't start. Add the equivalent to the project's test harness first, as an `area:infra` factory issue, and update the agents' Safety sections to use it.
- Anything machine-wide (a performance test, a shared emulator) needs a lock so only one runs at a time.

## Install
1. Copy `templates/lanes/lane-close.mjs` to `factory/lane-close.mjs`. `factory/lanes.sh` and `factory/lanes.jq` are already installed by the core render (inert until `--lanes`).
2. Append `templates/lanes/lanes-section.md` to `.claude/skills/next-task/SKILL.md`, after **Blocked**. Fill `{{INSTALL_CMD}}` and `{{CHECK_CMD}}`, and rewrite the sentence about e2e ports and the perf lock to match what the project now has. Update the skill's description to mention `--lanes N`. Remove references to issue numbers from Nook (`#80`, `#163` and so on) or leave them as history; they don't resolve in this repo.
3. In `factory/lanes.jq`, the port-block overlap rule (`number % 1200`) matches Nook's scheme; change or delete it to match the project's.
4. Add to `.claude/settings.json` allow: `Bash(./factory/next.sh --lanes:*)`, `Bash(git worktree add .claude/lanes/:*)`, `Bash(git worktree remove .claude/lanes/:*)`, `Bash(git -C .claude/lanes/:*)`, `Bash(git push origin --delete t/*)`.
5. Add `.claude/lanes/` to `.gitignore`.
6. Add a **Lanes** section to `docs/factory.md`: picking, claiming, one-at-a-time shipping, refills, the `lanes.log` file, and checkpoints (defaults in the constants at the top of `factory/lane-close.mjs`).

These are factory files, so this change goes through a PR the owner merges.

## Judging it
Run two lanes for a day, then compare with single-lane runs: no port clashes or checkout damage in `.claude/lanes/lanes.log`, merges and production checks strictly one at a time, CI flake rate no worse, and issues closed per day up. Go to three lanes only if all hold and few lanes sat idle for overlaps.
