# software-factory

A Claude Code skill that sets up an autonomous **software factory** in any GitHub-hosted project. Once it's set up, `/loop /next-task` takes your backlog one GitHub issue at a time to merged, deployed pull requests, while you set direction and hold the keys.

It's modelled on the factory that built [Nook](https://github.com/ali-kazmi85/nook), a realtime whiteboard: there, the factory finished 27 of the 28 seeded MVP tasks in 4.1 days, with 105 production deploys in 6 days.

## How the factory works

- **Four agents, separate jobs.** A coordinator picks the work and ships it, but never writes code. A fresh builder implements each issue. An independent reviewer and an independent QA agent verify it, each in its own git worktree pinned to a commit.
- **Gates before your users.** Acceptance criteria are written before code. Every criterion needs a test shown to fail without its code. Review, QA and CI run side by side, for up to 3 rounds. CI must pass on the branch merged with main. After each deploy, production gets a read-only check.
- **Decisions never stall the loop.** A reversible decision ships a safe default, recorded in the PR and on the issue. An irreversible one blocks that issue with the options written out, and the loop moves on.
- **It improves itself, with your approval.** When a run hits friction, it proposes fixes in a pinned tracker issue. You tick the ones to build. Changes to the factory's own rules always wait for a human merge.
- **Guardrails.** Agents can't deploy, read secrets, use hosted databases locally, or change their own rules.

## What the skill does in your repo

1. Reads the repo to work out your stack, commands, tests, deploy target and specs, then asks only what it couldn't find.
2. Writes the factory files, adapted to your stack, on a `factory/setup` branch:
   - the `/next-task` coordinator skill;
   - the builder, QA and reviewer agents;
   - the picker and helper scripts;
   - `docs/factory.md`, and a section in `CLAUDE.md`.
3. Adds safe permission rules to `.claude/settings.json`, after showing them to you, and checks that CI gates every PR.
4. Turns your PRD into a draft backlog (`factory/backlog.md`) for you to review.
5. After one confirmation from you: creates the labels and a pinned proposals tracker, and opens the setup PR for you to merge. Once it's merged, it creates the backlog issues.
6. Hands over: shows what the factory would pick first and what will wait on you.

Parallel "lanes" (several issues at once) are an optional add-on, for once the single-lane loop runs cleanly.

## Install

### With the skills CLI ([skills.sh](https://www.skills.sh/))

For Claude Code, across all your projects:

```
npx skills add ali-kazmi85/software-factory -g -a claude-code
```

- **One project only:** leave out `-g`. The skill goes into that project's `.claude/skills/`, where you can commit it for your team.
- **Other agents:** pass a different `-a` value (for example `-a codex`), or leave it out and the CLI asks which agents to install for.
- **Updates:** `npx skills update` (add `-g` for a global install).

### As a Claude Code plugin

```
/plugin marketplace add ali-kazmi85/software-factory
/plugin install software-factory@software-factory
```

### By hand

Copy `skills/software-factory` into `~/.claude/skills/`.

## Use

In the project you want a factory for:

```
> set up a software factory for this repo from docs/prd.md
```

or `/software-factory`.

### Requirements

- A git repo with a GitHub remote.
- `gh` (logged in), `jq` and Node 18+.
- Ideally a PRD, and an end-to-end test setup. If either is missing, the skill makes it an early task.

## License

MIT
