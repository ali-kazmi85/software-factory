## Software factory

This repo is built by an autonomous **software factory**: Claude Code runs `/next-task`, which takes one GitHub issue from the backlog to a merged PR. The coordinator delegates implementation to a fresh `builder` subagent per task, and verification to the `qa` and `reviewer` subagents. `/loop /next-task` keeps it going. Read `docs/factory.md` for how it works.

### Source of truth

| What | Where |
|---|---|
{{SOURCE_TABLE}}
| Backlog | GitHub issues labelled `factory`. Seed text lives in `factory/backlog.md` |

### Commands

```
{{INSTALL_CMD}}
{{CHECK_CMD}}        # must pass before any commit
{{E2E_CMD}}          # end-to-end suite
```

{{SAFETY_RULES}}

### Engineering rules

1. Every acceptance criterion in an issue needs a test that fails without its code.
2. Validate input at every boundary, with size limits.
3. Prefer proven libraries over custom primitives, but don't add a dependency for something under ~30 lines.
4. Keep files small and cohesive. No dead code, no commented-out code, no TODOs without an issue number.
{{EXTRA_RULES}}

### Git and PR conventions

- Branch: `t/<issue#>-<short-slug>`. One issue per branch and per PR.
- Commits: Conventional Commits (`feat(area): what (#14)`).
- PR body: `Closes #<n>`, what changed, how it was verified, and screenshots for UI changes.
- `{{DEFAULT_BRANCH}}` is always deployable. Never force-push it, never skip hooks or CI, never commit `.env*` files or secrets.

### When stuck

If a task needs a human decision, a secret or an account action, or is blocked by an earlier task: label the issue `factory:blocked`, comment exactly what's needed, and move on. Don't guess on product decisions with no safe default; check the architecture decisions first.
