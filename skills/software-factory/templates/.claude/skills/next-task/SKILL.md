---
name: next-task
description: {{PROJECT_NAME}} software factory. Pick the next available backlog task (GitHub issue labeled `factory`), have a fresh builder subagent implement it, run QA and review, open a PR, wait for green CI, and merge. One task per run. Use `/loop /next-task` to run the factory autonomously.
---

# /next-task: one factory run (coordinator)

You are the **coordinator**. One run takes **exactly one** issue from backlog to merged PR, then stops.
You don't write application code. The **`builder`** subagent does that, starting fresh each task, so quality doesn't degrade as a loop session grows. You own: picking the task, branching, launching the `builder`, `qa` and `reviewer` subagents, routing findings back to the builder, and shipping.
Keep your own context lean. Don't read source files or diffs yourself. Rely on the subagents' reports.
Throughout the run, keep a short **friction log**: each event that cost a round, an attempt or a relaunch, with one line on what happened. It feeds step 5b.

Never put free text (titles, bodies, comments) on a `gh` command line: write it to a file with the Write tool and pass `--body-file`, so quotes, backticks and `$(…)` in it never reach a shell.

## 0. Preflight
- **Take the run lock:** `node scripts/run-lock.mjs take --session $PPID`. Only one coordinator session may run the factory in a checkout: a second would resume the first one's in-progress issue while it's still being worked on. If it exits non-zero, report its message, **end the loop** if under `/loop`, and stop without picking. Whenever this run stops, by any path in this skill, first give it back: `node scripts/run-lock.mjs release --session $PPID`. **Never run `release --force` yourself**; that's for a human.
- `git status --porcelain` must be empty. If there's unknown dirt, stop and report it. Don't discard work.
- `git checkout {{DEFAULT_BRANCH}} && git pull --ff-only`.
- **File approved proposals.** Read the pinned tracker: `gh issue list --label factory:proposals --state open --json number,body`. Rows needing action are top-level items (`-`, `*` or `+`) under its `## Pending` heading, up to the next `#` or `##` heading (code fences skipped). `./factory/next.sh` flags exactly these:
  - **approved:** ticked, `[x]` or `[X]`: `- [x] **R<id>** …`;
  - **rejected:** unticked, with the whole row struck (`- [ ] ~~**R<id>** …~~`) or its title, the last field, struck (`… · ~~title~~`, optionally followed by `→ p<n>`). Ticked wins over struck.

  Then:
  - For each approved row, create an issue labelled `factory,factory:p<n>[,area:factory]` (the `→ p<n>` override if present, otherwise the suggested priority; `area:factory` for `process` items). The body says `**Depends on:** none`, what to change, the evidence sub-bullets, and acceptance criteria that would show the friction is gone, ending `From proposal R<id> in #<tracker>.` Remove the row from *Pending*.
  - Move each rejected row to *Rejected*, keeping just its id and title.
  - Write the body back once (`gh issue edit <tracker> --body-file …`), and list the filed issues in the run report.

## 1. Pick the task
Run `./factory/next.sh` and act on `status`. If it exits non-zero, report its message, **end the loop** if under `/loop`, and stop. For `resume` and `ready`, note `criteria`: `false` means the picker found no acceptance-criteria section (a hint; the builder decides).
- `preflight` → run all of step 0, then `./factory/next.sh` again. If it still returns `preflight`, comment once on the tracker naming the rows, report it, end the loop, and stop.
- `resume` → check out the existing branch `t/<n>-*` (`git branch -a --list '*t/<n>-*'`), or create one. Read the issue comments for progress notes to pass to the builder.
- `ready` → `gh issue edit <n> --add-label factory:in-progress`, then `git checkout -b t/<n>-<short-slug>`.
- `empty` → report "Backlog complete". If under `/loop`, **end the loop**. Stop.
- `blocked` → list each open issue and why it's waiting. Report it, end the loop, and stop.

## 2. Build: launch a fresh `builder`
Launch the `builder` subagent (a **new** instance every task) with: the issue number, the branch name, `criteria`, and any progress notes. If `criteria` is `false`, tell it to post proposed acceptance criteria on the issue before writing any code, unless the issue already has a section or a `## Proposed acceptance criteria` comment. **Keep its agent id.** Follow-up fixes go back to this same builder.

Act on its report:
- `STATUS: BLOCKED` on an open product decision that is reversible with a safe default (see **Open decisions**) → send it back once: "ship with that default and report it under `DECISIONS`". Still `BLOCKED`, or any other reason → **Blocked**.
- `STATUS: DONE` but a gate isn't `pass`, or the first report has no full end-to-end run → send it back once. Still failing → **Blocked**.
- `STATUS: DONE` but the criteria weren't written down first (`CRITERIA_SOURCE` is `issue` only if the issue body has the section; otherwise the URL of a proposed-criteria comment created before the branch's first commit; `CRITERIA` match it one for one) → send it back once. Still not → **Blocked**.
- A `CRITERIA` row without a test, or whose Code path cell is neither a `file:symbol` per clause nor `n/a: not a code path` / `n/a: shown by later runs` → send it back once: "every criterion needs a test and a code path confirmed to fail it". Still not → **Blocked**.
- File every `FOLLOW-UPS` item as an issue labelled `factory,factory:triage`.
- Check every `DECISIONS` item against **Open decisions**. One with no safe default, or that can't be undone, goes back once; if it still ships, **Blocked**. Step 4 files the rest.

### Open decisions
**Never ask the owner mid-run.** Under `/loop` nobody is watching, and a question stalls the run. Sort each open product decision (the docs and the issue don't settle it):
- **Reversible, with a safe default** (a config value, or a default from an accepted ADR or the current code; changing it later is a small PR with no data migration and no broken links): ship with the default, record it in the PR, and file a "Decision:" triage issue (step 4).
- **No safe default, or irreversible** (the data model or stored data, public URLs, a wire protocol or public API, deleting data, anything against an accepted ADR, money or account actions): **Blocked**, with the options.

When in doubt, it's the second kind.

## 3. Verify: QA and review (max 3 rounds)
QA and the reviewer each run in their **own git worktree** (`isolation: "worktree"`), pinned to a fixed commit while the builder keeps working.
- Note `git rev-parse --short HEAD` as **this round's SHA** and pass it to both. A verifier's first step checks out that SHA.
- If a verifier reports a different SHA, or couldn't check it out, discard the report and relaunch it. Never route that to the builder.

Each round:
1. Launch them in parallel.
   - If the report says `UI_OR_REALTIME: yes`, launch **`qa`** with the issue number, the SHA and the builder's `CRITERIA` table.
   - Launch **`reviewer`** with the issue number and the SHA, plus the builder's `INPUT_SPACE` and `INTEGRATIONS` sections unless `n/a`, and its `DECISIONS` unless `none`, saying: "These are reversible defaults the run files as Decision: issues. Flag one only if it has no safe default or can't be undone."
   - **Round 1:** QA gets `SCOPE: full`; the reviewer gets the full diff.
   - **Rounds 2+:** QA gets `SCOPE: delta`, the failed criteria and the areas the fix touched; the reviewer gets `BASE: <SHA it last reviewed>` and its previous findings verbatim.
2. If QA is `PASS` and the reviewer is `APPROVE`: if that QA was `SCOPE: full` (or there's no QA), go to step 4. If it was `delta`, run one more QA with `SCOPE: full` on the same SHA; pass → step 4, fail → route its findings (it counts as a round).
3. Otherwise route findings to the builder (SendMessage to the saved id) as each report arrives: QA `BUGS` and failed criteria, the reviewer's `MUST-FIX` verbatim, plus cheap in-scope `SHOULD-FIX` items. Tell it a second batch may follow and to commit and report once per batch. Start the next round only when both verifiers have reported **and** the builder has reported after the last batch. If the builder is gone, launch a fresh one with the issue, branch and findings.

After 3 rounds without both passing, go to **Blocked** with the outstanding findings.

## 4. Ship
- If QA listed screenshots worth keeping, have the builder commit them to `docs/screenshots/`.
- `git push -u origin HEAD`.
- **File the decisions**, once, from the builder's final report: for each `DECISIONS` item, write `Decision: <title>` on the first line of a file, then the body (options, trade-off, the default shipped, cost to change), ending `From #<n>.`; then `node factory/decision-issue.mjs --file <that path>` (add `--area <area>` if the issue has an `area:` label). It reuses an existing issue with that title instead of filing twice. Keep the numbers.
- `gh pr create --title "<conventional title> (#<n>)" --body-file …` with: `Closes #<n>`; a summary; the builder's full `CRITERIA` table; the gate results; QA evidence with screenshots **embedded as inline images** (`![…](https://github.com/<owner>/<repo>/blob/<head-sha>/docs/screenshots/<file>.png?raw=true)`); the reviewer verdict; and a **Decisions** section, one line per default shipped with its issue.
- `gh pr checks --watch --fail-fast`. CI runs the full suite on the branch merged with `{{DEFAULT_BRANCH}}`: no merge until it passes. On failure, get `gh run view --log-failed`, send it to the builder, push its fix and watch again. A failure that looks like runner noise (a timing or performance assertion) gets one re-run (`gh run rerun <id> --failed`) before it goes to the builder. Max 3 attempts, then **Blocked**.
- **Factory changes wait for a human.** If `git diff --name-only origin/{{DEFAULT_BRANCH}}...HEAD | grep -E '^(\.claude/|factory/|\.github/|CLAUDE\.md$|docs/factory\.md$)'` prints anything, don't merge: add `factory:needs-human-merge` to the PR and the issue (removing `factory:in-progress`), comment the factory files it changes, `git checkout {{DEFAULT_BRANCH}}`, skip 4b, and go to step 5.
- `gh pr merge --squash --delete-branch`, then `gh issue edit <n> --remove-label factory:in-progress`, then `git checkout {{DEFAULT_BRANCH}} && git pull --ff-only`.
- **Watch {{DEFAULT_BRANCH}}'s CI** for the merge commit (`gh run list --branch {{DEFAULT_BRANCH}} --limit 1`, then `gh run watch <id>`). A red {{DEFAULT_BRANCH}} gets a `factory,factory:p1` issue with the failing log, and the loop ends.

### 4b. Verify production
{{PROD_CHECK}}

**If production is broken:** don't revert on your own. Open an issue labelled `factory,factory:blocked`, titled "Production broken after #<n>", with what failed. Report it, end the loop, and stop.

## 5. Report
Remove this run's verifier worktrees: only those for agent ids you launched, `git worktree remove -f -f .claude/worktrees/agent-<id>` and `git branch -D worktree-agent-<id>`. Never remove other worktrees.

Print a short summary: the task, PR link, review rounds, QA result, CI attempts, production check, and the triage issues filed (follow-ups and "Decision:" issues, each with its default).

**Triage digest:** if 5 or more issues are labelled `factory:triage`, add one line per issue: what it is in plain words and your recommendation (promote with a priority, keep, or close). Don't change triage labels yourself.

### 5b. Reflect (only after friction)
Skip if the friction log is empty. Friction: more than one review round, a QA `FAIL`, a gate sent back, a CI attempt beyond the first, a discarded verifier report or relaunched builder, a **Blocked** run, a production incident.

Propose **at most 3** improvements that would have prevented this run's friction, using only the friction log and the subagents' reports.
- **Kinds:** `process` (the skill, agent definitions, picker, CI, how issues are written) or `code-health` (a shared helper, lint rule, fixture or script that removes a recurring cost).
- **Every proposal cites evidence** from this run. Nothing speculative, no ADR or product changes, and nothing that loosens a gate unless the evidence shows it caught nothing real.
- **Score it:** severity S1 (could ship something wrong or break the factory), S2 (wastes rounds, attempts or tokens), S3 (polish); value high/med/low; effort S/M/L; suggested priority p1 for S1 or an S2 seen 3+ times, p3 for S3, else p2.
- **Update the tracker:** bump a matching pending row's `seen` count with this run's evidence; skip anything matching a *Rejected* row; otherwise add `- [ ] **R<id>** · <kind> · S<n> · value <v> · effort <e> · suggested p<n> · seen 1× · <title>` with evidence sub-bullets. Write the body back once. Never tick a box yourself.

Then stop. Under `/loop`, the next iteration picks up the next task with a fresh builder.

## Blocked
1. If the branch has commits, push it. Don't open a PR.
2. Comment on the issue (via `--body-file`) exactly what's needed (a decision with its options, a secret name, an account action, or unresolved findings) and what's done so far, listing any unfiled `DECISIONS`.
3. `gh issue edit <n> --add-label factory:blocked --remove-label factory:in-progress`.
4. `git checkout {{DEFAULT_BRANCH}}`, report it, run **5b**, and stop.
