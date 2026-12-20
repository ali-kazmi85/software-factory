# From a PRD to the starting backlog

The backlog is the factory's input. Its quality sets the pace more than anything else: on Nook, 27 well-specified seed tasks ran to the MVP's critical path in 4 days, while vague issues are what cost rounds and blocks.

## Read first
The PRD, designs, architecture decisions and any estimate or plan. Note requirement IDs (e.g. `WB-01`, `AC-05`) so tasks can cite them.

## Shape the work

1. **Foundation first.** T01 scaffolds the repo, tooling, CI (check + end-to-end on PRs) and the deploy pipeline, so every later PR gets a real gate. Skip what already exists.
2. **Riskiest piece early.** If something might not work on the chosen platform (realtime transport, a third-party API, performance), make an early *spike* task whose criteria include a written recommendation. Nook's T04 proved the WebSocket gateway on day 1.
3. **Vertical slices.** Each task delivers something testable end to end, sized for one builder session: roughly 1–2 days of human work, a few hundred lines. Split anything bigger.
4. **Explicit dependencies.** `depends:` only on tasks whose output this one needs. Never to sequence by preference; priority labels do that.
5. **Area labels.** Give every task an `area:<name>` (e.g. `area:web`, `area:api`, `area:data`), and `area:infra` for CI, build or test-harness changes. Parallel lanes keep issues in the same area apart, and an unlabelled issue runs alone.
6. **Acceptance tests as tasks.** If the PRD lists acceptance tests, give them a task near the end of the milestone that writes them as end-to-end specs; it becomes the "done" signal.
7. **Leave open product questions out** or mark them clearly; don't invent answers the factory would then treat as the contract.

## Task format (factory/backlog.md)

```
## T05 · Short imperative title
milestone: M1 Core flow
depends: T01, T03
labels: area:api

One or two sentences of context, citing PRD IDs and decisions (e.g. "See PRD 4.2, ADR-003").

**Scope**
- What to build, concretely.
- What's explicitly out of scope, if it's tempting.

**Acceptance criteria**
- [ ] Observable outcome a test or QA can check.
- [ ] Error / empty / retry path.
- [ ] Measured budget, if any (e.g. "p95 under 200 ms on the seeded dataset").
```

Rules the picker and sync script rely on: the heading is exactly `## T<number> · <title>`; `milestone:`, `depends:` and `labels:` lines come straight after it; the criteria section is headed `**Acceptance criteria**` followed directly by a list. Every task needs a milestone.

## Review with the user
Show the draft as a short table (ID, title, depends, area, milestone) plus the full file path. Ask them to cut, merge, add or reorder. This is the cheapest moment to fix scope. Iterate until they approve.

## Seed
After an explicit yes: `node factory/sync-issues.mjs --dry-run` (parses only), then `node factory/sync-issues.mjs`. It creates milestones and issues and rewrites each `depends:` into `**Depends on:** #n`. It's idempotent: re-running only creates missing tasks.
