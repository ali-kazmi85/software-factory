# The {{PROJECT_NAME}} software factory

Claude Code builds {{PROJECT_NAME}} one backlog task at a time. The main session is a thin coordinator. A fresh `builder` subagent implements each task, and independent `qa` and `reviewer` subagents verify it, so the quality of task 50 matches task 1. Each run of `/next-task` takes one GitHub issue to a merged PR. `/loop /next-task` repeats that until the backlog is empty or everything left is blocked.

## Pieces

| Piece | File | Role |
|---|---|---|
| Constitution | `CLAUDE.md` | Stack, rules and conventions every run loads |
| Specs | {{DOCS_LIST}} | What to build, how it looks, and decisions already made |
| Backlog | GitHub issues labelled `factory` (seeded from `factory/backlog.md` by `factory/sync-issues.mjs`) | Tasks with acceptance criteria and a `**Depends on:**` line |
| Picker | `factory/next.sh`, `factory/pick.jq` | Deterministic choice: files approved proposals first (`preflight`), then resumes an in-progress issue, then the ready issue with the highest effective priority |
| Coordinator | `.claude/skills/next-task/SKILL.md` | pick → builder → QA + review → PR → CI → merge → production check → reflect. Writes no code |
| Builder | `.claude/agents/builder.md` | Fresh per task. Criteria first, then code and tests that are shown to fail without the code |
| Reviewer | `.claude/agents/reviewer.md` | Independent diff review in its own worktree, pinned to a SHA |
| QA | `.claude/agents/qa.md` | Drives the real app in its own worktree; runs only the affected end-to-end tests |
| CI | `.github/workflows/` | `{{CHECK_CMD}}` and the full end-to-end suite on the branch merged with `{{DEFAULT_BRANCH}}`: the gate before merging |
| Proposals tracker | The pinned issue labelled `factory:proposals` | Improvements runs propose after friction, waiting for you |
| Helpers | `factory/decision-issue.mjs`, `scripts/gh-read.mjs`, `scripts/run-lock.mjs` | File Decision issues without shell quoting; read-only GitHub reads; one coordinator per checkout |

## Running it

```bash
claude                      # auto mode (or acceptEdits), so a loop isn't stalled by prompts
> /next-task                # one task, then stop
> /loop /next-task          # keep going until the loop ends itself
```

## Labels

- `factory`: part of the backlog. `factory:in-progress`: claimed by a run (a dead run's issue is resumed next time).
- `factory:blocked`: needs you; the latest comment says what. Fix it, then remove the label.
- `factory:triage`: a follow-up or `Decision:` issue a run filed. Remove the label (optionally adding a priority) to queue it, or close it.
- `factory:needs-human-merge`: the PR changes the factory itself. CI and review passed; you review and merge.
- `factory:p1` / `p2` / `p3`: priority (unlabelled is p2). A prerequisite inherits the priority of the work depending on it.
- `area:<name>`: the product area; `area:factory` and `area:infra` mark factory and CI changes.

## Steering

- **Change upcoming work:** edit the issue. Its acceptance criteria are the contract.
- **Add work:** an issue labelled `factory`, with `**Depends on:** #a, #b` (or `none`) as its first line, and acceptance criteria.
- **Reorder:** priority labels. Use `Depends on` only for real dependencies.
- **Change a decision:** edit the architecture decisions on `{{DEFAULT_BRANCH}}`. Every run reads them.
- **Pause:** stop the loop, or add `factory:blocked` to the next issue.

## Reflection

A run that hit friction (an extra round, a QA failure, a CI retry, a block, an incident) proposes up to 3 improvements with evidence to the pinned tracker. Tick to approve, add `→ p<n>` to reprioritize, strike the title to reject. The next run files approved rows as issues. A PR touching `.claude/`, `factory/`, `.github/`, `CLAUDE.md` or this file waits for a human merge: the factory never changes its own rules without you seeing it.

## Safety

- Agents never deploy, never read `.env*` files, and never use hosted data stores locally. {{SAFETY_SUMMARY}}
- After each merge, the coordinator checks production read-only. A broken production stops the loop with a `factory:blocked` issue.
- Only one coordinator session runs per checkout (`scripts/run-lock.mjs`).

## Human checkpoints

The factory blocks and moves on when a task needs: an account, billing or secret action; a product decision with no safe default; or a change to an accepted architecture decision it can't justify. Approving proposals and merging factory PRs need you too, but don't stop the loop.
