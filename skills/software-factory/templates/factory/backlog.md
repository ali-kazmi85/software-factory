# {{PROJECT_NAME}} factory backlog

Source of truth for the seeded GitHub issues. `node factory/sync-issues.mjs` creates them: one issue per `## Txx · Title` section, in order, with `depends:` turned into `**Depends on:** #n` lines (which `factory/next.sh` reads). `--dry-run` parses without touching GitHub.
Edit a task here **before** it's synced. After syncing, edit the GitHub issue directly.

Milestones: (filled in by the setup)

---
