# Discovery: filling factory.config.json

Read the repo before asking anything. Most values can be inferred; ask only for what can't, in one batch.

## Where to look

| Question | Look at |
|---|---|
| Stack, package manager | `package.json` + lockfile, `pyproject.toml`/`uv.lock`, `go.mod`, `Cargo.toml`, `Gemfile`, `pom.xml`/`build.gradle`, `*.csproj` |
| Install / check / test commands | package scripts, `Makefile`, `justfile`, `Taskfile`, `tox.ini`, `noxfile.py`, existing CI workflows |
| End-to-end tests | Playwright/Cypress/Selenium config, `e2e/`, `tests/integration`, API test suites. For a CLI or library, the integration tests are the end-to-end suite |
| Deploy target | `vercel.json`/`vercel.ts`, `netlify.toml`, `fly.toml`, `render.yaml`, `Dockerfile` + workflows, Terraform, `app.yaml`. Whether merges to the default branch deploy |
| Commit status from the host | `gh api repos/{owner}/{repo}/commits/<recent sha on default branch>/statuses --jq '.[].context'` (read-only) shows the deploy status context, e.g. `Vercel` |
| Hosted resources to keep agents away from | env examples (`.env.example`), connection strings in config, scripts that load env files (`dev`, `start`, `migrate`) |
| Local substitutes | `docker-compose.yml`, testcontainers, SQLite fallbacks, emulators, in-memory modes |
| Specs | `PRD`, `docs/`, `context/`, design exports (PNG/PDF/Figma links), ADRs |

## Keys

Every value is a string; multi-line values are fine (markdown).

| Key | Meaning | Example |
|---|---|---|
| `PROJECT_NAME` | Short product name | `Nook` |
| `PROJECT_SUMMARY` | One sentence for the reviewer's framing | `a realtime collaborative whiteboard (React, Yjs, Hono on Vercel, Postgres).` |
| `SLUG` | Lowercase, for temp folders | `nook` |
| `DEFAULT_BRANCH` | | `main` |
| `INSTALL_CMD` | Install from the lockfile | `pnpm install --frozen-lockfile --prefer-offline` |
| `CHECK_CMD` | Lint + typecheck + unit tests, one command | `pnpm check` |
| `E2E_CMD` | Full end-to-end suite; accepts file arguments | `pnpm test:e2e` |
| `DOCS_LIST` | Inline list of the spec files | `` `docs/prd.md`, `docs/architecture.md`, `docs/design/*.png` `` |
| `TEST_GUIDE` | Which test type proves what, one or two sentences | `Logic gets Vitest; user-visible behavior gets Playwright; multi-user behavior gets Playwright with two browser contexts.` |
| `INTEGRATION_SOURCES` | Read-only ways to check other services, or "none: an assumption about another service is `unverified`." | `Stripe: only test-mode reads with the restricted read key in CI, never locally.` |
| `SAFETY_RULES` | Markdown bullets: commands agents never run and how to run the app against local services instead | see below |
| `SAFETY_RULES_SHORT` | One sentence version for the reviewer | `Never run \`pnpm dev\`; it loads hosted credentials.` |
| `SAFETY_SUMMARY` | One sentence for docs/factory.md | |
| `REVIEW_FOCUS` | The project's own data-safety risks, one sentence | `mutations outside transactions, unbounded memory, leaked sockets, idempotency of retries.` |
| `PROTECTED_AREAS` | Where a subtle bug costs most, so even a rare edge case holds up the PR and no re-check is shortened. One sentence with paths, or `none.` | `` `packages/billing/`, and any code that decides who can see a document. `` |
| `QA_RUN_APP` | Markdown bullets: how QA builds and starts the app on its own ports with local services or mocks | |
| `QA_DRIVE` | How QA exercises it | `Playwright in Chromium and WebKit` / `the CLI against fixture repos` / `HTTP requests with curl` |
| `DESIGN_REFS` | Design reference files, or `none: no design references` | |
| `PROD_CHECK` | Markdown for step 4b: wait for the deploy signal, then read-only checks | see below |

### SAFETY_RULES example

```
- **Never run `pnpm dev`, `pnpm start` or `pnpm db:migrate`.** They load `apps/api/.env.local`, which points at hosted Postgres and Redis.
- To run the API, use `DATABASE_URL=postgres://localhost:<port>/app pnpm --filter api exec tsx src/server.ts` against the Docker containers from `docker compose -p <your-name> up -d db redis` (your own project name, so you never stop another run's containers).
```

### PROD_CHECK examples

Host posts a commit status:
```
Merging to `main` deploys to production (https://example.app).
- Wait for the `Vercel` status on the merge commit: `node scripts/gh-read.mjs 'repos/{owner}/{repo}/commits/<sha>/status' --jq '.statuses[] | select(.context=="Vercel") | .state'`. Poll every 30 s for up to 15 min. `failure`, `error`, or no `success` by 15 min is an incident.
- Then read-only requests: `/` and `/api/health` must return 200. **Never POST to production.**
```

No automatic deploy:
```
Merging doesn't deploy. Skip this step; releases are a human action.
```

## Ask the user (one AskUserQuestion batch, only what you couldn't infer)

- The production URL, and whether merges to the default branch deploy.
- Which hosted resources and commands agents must never touch (confirm what you found).
- Whether there are design references, and where.
- Which parts of the code need the strictest checks (`PROTECTED_AREAS`): suggest some, such as payments, permissions or stored data.
- Anything the PRD leaves ambiguous that blocks backlog drafting (scope of the first milestone).

Write the config to the scratchpad, not the repo: it's an input to rendering, not a project file.
