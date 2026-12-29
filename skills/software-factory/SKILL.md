---
name: software-factory
description: Set up an autonomous Claude Code "software factory" in a GitHub-hosted project, modelled on the Nook factory. A coordinator skill (/next-task) takes one GitHub issue at a time to a merged PR, using fresh builder, QA and reviewer subagents, a deterministic picker, priority and triage labels, a proposals tracker for self-improvement, CI as the merge gate, and safety permissions. Also turns a PRD into a reviewed backlog of issues with acceptance criteria. Optional parallel lanes. Use this whenever someone wants to set up, bootstrap, install or replicate a software factory, an autonomous build loop, "/next-task" or "the Nook factory" in another repo, or wants Claude to build a product from a PRD issue by issue unattended, even if they don't say "factory".
---

# Set up a software factory

You're installing a Nook-style factory into the user's project. The factory itself is a set of files in their repo (a coordinator skill, three agent definitions, a picker, helpers, docs) plus GitHub labels, a pinned tracker issue and a seeded backlog. Your job is to adapt those files to the project's stack, get the inputs right, and hand over a loop the owner can start with `/loop /next-task`.

Why it works, so you can adapt it sensibly rather than copy it blindly: no agent checks its own work (separate builder, reviewer and QA, each pinned to a commit); acceptance criteria are written before code and every one has a test shown to fail without its code; CI on the merged result is the only path to the default branch; open questions never stall the loop (reversible ones ship a default that the PR and the issue record, irreversible ones block the issue); friction turns into proposals a human approves; and agents can't deploy, read secrets or change the factory's own rules without a human merge. `references/lessons.md` has the incidents behind these rules; read it if you're tempted to drop one.

Skill folder: this file's directory, called `$SKILL` below.

## 0. Preconditions
Check, and stop with a clear list if any fail: a git repo with a GitHub remote; `gh auth status` ok; `jq` and `node` (18+) installed; a clean working tree. Look for an existing `.claude/skills/next-task`, `.claude/agents/` or `factory/`: if present, this is an update, so compare before overwriting anything, and finish the pieces that rendering doesn't: fill the new config keys (such as `PROTECTED_AREAS`), create the missing labels (`scripts/setup-labels.sh` skips the ones that exist), confirm CI runs on draft PRs, append the lanes section again if the project uses lanes, and delete `factory/decision-issue.mjs`, which nothing uses since 0.2.0. Do it while no task is in progress.

The setup itself is not a factory run, so the factory's own rules about agents don't apply yet, but treat the user's hosted resources with the same care: never run commands that load production credentials while discovering.

## 1. Discover the project
Follow `references/discovery.md`: infer the stack, commands, end-to-end tests, deploy target, hosted resources and specs from the repo, then ask the user one batch of questions for what you couldn't infer. Write `factory.config.json` in the scratchpad.

Gaps to raise rather than paper over:
- **No end-to-end tests or no CI gate:** the factory needs both. Make them T01 in the backlog (or a setup PR), not an afterthought.
- **No PRD or specs:** ask for them. Without written inputs the builder invents requirements; offer to draft a PRD with the user first.
- **No architecture decisions doc:** create `docs/architecture.md` recording the stack choices already made (as short ADRs), so builders and reviewers have something to hold changes to.

## 2. Render the factory files
On a new branch `factory/setup`:
```bash
node $SKILL/scripts/render.mjs --config <config> --target <repo> --dry-run
node $SKILL/scripts/render.mjs --config <config> --target <repo>
```
It writes `.claude/skills/next-task/SKILL.md`, `.claude/agents/{builder,qa,reviewer}.md`, `factory/` (picker, sync helper, backlog header), `scripts/` (read-only GitHub wrapper, comment filter, run lock) and `docs/factory.md`, refusing to overwrite existing files or leave placeholders unfilled.

Then read each rendered agent file once as its future reader would. Fix anything that reads oddly for this stack (a QA section written for browsers in a CLI project, say). Adapting the wording is expected; weakening a gate is not.

Add the factory section to `CLAUDE.md` from `$SKILL/github/claude-md-section.md` (fill its placeholders by hand; merge with an existing CLAUDE.md rather than replacing it). Add `.claude/worktrees/` and `.claude/lanes/` to `.gitignore`.

## 3. Permissions and gates
- `node $SKILL/scripts/merge-settings.mjs --target <repo> --default-branch <branch> --allow 'Bash(<check cmd>:*)' … --deny 'Bash(<prod deploy cmd>:*)' …` prints what it would add; show the user, then re-run with `--write`. Allow the project's install, check and test commands; deny its production deploy, destructive database and secret-reading commands.
- Confirm CI runs `CHECK_CMD` and the full end-to-end suite on pull requests, drafts included, and on pushes to the default branch. If it doesn't, write the workflow for the stack, or make it T01.
- Recommend branch protection on the default branch requiring CI (the user does this; it's a repo setting).

## 4. Backlog from the PRD
Follow `references/backlog.md`: draft `factory/backlog.md`, show the user a summary table, iterate until they approve. Don't create issues yet.

## 5. GitHub setup (after one explicit yes)
These create things on GitHub, so list them and ask once before doing any:
1. Labels: `bash $SKILL/scripts/setup-labels.sh --dry-run area:<a> area:<b> …`, then without `--dry-run`.
2. Proposals tracker: create an issue titled "Factory proposals" labelled `factory:proposals` with the body from `$SKILL/github/tracker.md` (`--body-file`), then `gh issue pin <n>`.
3. Commit the setup (`feat(factory): set up the software factory`), push `factory/setup`, open a PR. The user reviews and merges it: factory files always get a human merge.
4. After the merge: `node factory/sync-issues.mjs --dry-run`, then `node factory/sync-issues.mjs` to seed the backlog.

## 6. Hand over
On the default branch, run `./factory/next.sh` and show the user what it would pick (it should be T01 or the first ready task). Explain how to run it:
```
claude            # in auto mode or acceptEdits, so the loop isn't stalled by prompts
> /next-task      # one task, watch it end to end the first time
> /loop /next-task
```
Tell them what will wait on them: `factory:blocked` issues, `factory:triage` follow-ups, PRs labelled `factory:needs-human-merge`, and proposals to tick in the pinned tracker. Decisions a run shipped are on issues labelled `factory:decisions`; nothing waits for those. Suggest watching the first two or three runs before leaving it unattended.

## 7. Optional: lanes
If the user wants parallel work, and the single-lane loop has run cleanly, follow `references/lanes.md`. Don't install lanes on day one.

## What not to do
- Don't create labels, issues or PRs, or change repo settings, before the user's yes in step 5.
- Don't merge the setup PR yourself.
- Don't copy Nook's stack-specific content (Yjs, Konva, Vercel, Neon, its issue numbers) into another project's files.
- Don't drop a gate to make setup simpler (criteria-first, the break-and-confirm test check, independent verifiers, CI before merge, human merge for factory files). If the project truly can't support one yet, make enabling it an early backlog task and say so in the handover.
