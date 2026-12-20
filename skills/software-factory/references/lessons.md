# Why the rules exist (from the Nook factory)

Nook's factory shipped an MVP's critical path (27 of 28 seed tasks) in 4.1 days, with 105 production deploys in 6 days, about 41 serious defects caught before merge vs 11 found later, and 12–21 hours of owner time. Each rule below answers an incident, a measured cost or a risk the factory ran into.

| Rule | Why |
|---|---|
| Fresh builder per task; coordinator writes no code | Quality drifts as one session's context fills. Fresh agents keep task 100 like task 1 |
| Reviewer and QA in their own worktrees, pinned to a SHA | Reports always match a known commit, and the builder can keep fixing while they verify |
| Criteria written (or posted) before the first commit | Criteria written after the code describe the code, not the need. The coordinator checks the comment's timestamp |
| Break-and-confirm check for every criterion | Tests that passed with their behaviour removed were common. Breaking the code path proves the test covers it |
| Input-space tests for parsers and process control | Hand-written examples kept missing CRLF, unclosed code fences, `~~` inside titles and PID reuse; generated cases found them |
| Integration assumptions checked against real read-only data | A smoke workflow was built on GitHub `deployment_status` events, but the host only posted commit statuses. One read-only call would have shown it |
| GitHub reads only through `scripts/gh-read.mjs` | The agent token can write, and `gh api` silently becomes a POST when a field flag is added |
| No free text on `gh` command lines; `--body-file` and `decision-issue.mjs` | Quotes, backticks and `$(…)` in issue text broke or ran in the shell |
| Max 3 verification rounds, then block | Without a cap, a hard issue loops forever; with it, the owner sees it after bounded cost |
| QA runs only affected end-to-end tests; builder runs the full suite once; CI is the gate | Running the full suite repeatedly on a shared machine caused most load-related flakes |
| Reversible decisions ship a default plus a `Decision:` issue; irreversible ones block | Mid-run questions stalled unattended loops for hours; guessing irreversible things (URLs, schema) is worse |
| Factory-file PRs need a human merge | The factory must never loosen its own gates unseen |
| Agents can't deploy to production | Safety, with a cost: one missed deploy took 3.4 h to restore, almost all waiting for the owner. Consider a narrow, owner-approved recovery path later |
| Watch the default branch's CI after each merge | Main's CI was red on 11% of pushes from flaky tests that went unnoticed for a while |
| One coordinator per checkout (run lock) | A second session would resume the first one's in-progress issue while it's still being built |
| Triage digest in every report | The factory files about 10 follow-ups a day; without a digest the owner falls behind and triage becomes the bottleneck |
| Lanes only with area labels; shipping one at a time | Overlapping issues in parallel invite merge conflicts; serial shipping keeps each production check attributable to one PR |
