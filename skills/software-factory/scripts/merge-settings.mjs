#!/usr/bin/env node
// Merges the factory's permission rules into a repo's .claude/settings.json, keeping
// everything already there. Prints the rules it would add; writes only with --write.
//
//   node merge-settings.mjs --target <repo root> [--allow <rule>]... [--deny <rule>]... [--write]
//
// Extra --allow rules are the project's own check, test and install commands; extra --deny
// rules are its dangerous commands (production deploys, hosted-database tools).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const target = args[args.indexOf('--target') + 1];
if (!args.includes('--target') || !target) { console.error('usage: merge-settings.mjs --target <repo root> [--allow r]... [--deny r]... [--write]'); process.exit(2); }
const many = (name) => args.flatMap((a, i) => (a === name ? [args[i + 1]] : []));

const ALLOW = [
  'Bash(node:*)', 'Bash(jq:*)',
  'Bash(git status:*)', 'Bash(git diff:*)', 'Bash(git log:*)', 'Bash(git add:*)', 'Bash(git commit:*)',
  'Bash(git checkout:*)', 'Bash(git switch:*)', 'Bash(git branch:*)', 'Bash(git pull:*)', 'Bash(git fetch:*)',
  'Bash(git rev-parse:*)', 'Bash(git worktree list:*)',
  'Bash(git push -u origin t/*)', 'Bash(git push origin t/*)', 'Bash(git push -u origin HEAD)', 'Bash(git push)',
  'Bash(gh issue:*)', 'Bash(gh pr:*)', 'Bash(gh run:*)',
  'Bash(./factory/next.sh)', 'Bash(lsof -i:*)',
];
const DENY = [
  'Bash(git push --force:*)', 'Bash(git push -f:*)', 'Bash(git reset --hard:*)',
  'Bash(gh repo delete:*)', 'Read(./**/.env)', 'Read(./**/.env.*)',
];

const path = join(target, '.claude', 'settings.json');
const settings = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : { $schema: 'https://json.schemastore.org/claude-code-settings.json' };
settings.permissions ??= {};
const add = (key, rules) => {
  const list = (settings.permissions[key] ??= []);
  const added = rules.filter((r) => r && !list.includes(r));
  list.push(...added);
  return added;
};
const branch = many('--default-branch')[0] || 'main';
const addedAllow = add('allow', [...ALLOW, ...many('--allow')]);
const addedDeny = add('deny', [...DENY, `Bash(git push origin ${branch}:*)`, ...many('--deny')]);
console.log(`allow +${addedAllow.length}:\n  ${addedAllow.join('\n  ') || '(none)'}`);
console.log(`deny +${addedDeny.length}:\n  ${addedDeny.join('\n  ') || '(none)'}`);
if (args.includes('--write')) {
  mkdirSync(join(target, '.claude'), { recursive: true });
  writeFileSync(path, JSON.stringify(settings, null, 2) + '\n');
  console.log(`wrote ${path}`);
} else console.log('(dry run: add --write to save)');
