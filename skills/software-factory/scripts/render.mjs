#!/usr/bin/env node
// Copies the factory templates into a target repo, replacing {{KEY}} with values from a
// JSON config. Never overwrites an existing file unless --force, and refuses to write if
// any placeholder is left unfilled.
//
//   node render.mjs --config <factory.config.json> --target <repo root> [--lanes] [--dry-run] [--force]
//
// The config is a flat object of string values (see references/discovery.md for the keys).
// Without --lanes, templates/lanes/ is skipped (references/lanes.md installs it).
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const flag = (name) => args.includes(name);
const configPath = opt('--config');
const target = opt('--target');
if (!configPath || !target) {
  console.error('usage: render.mjs --config <file> --target <repo root> [--lanes] [--dry-run] [--force]');
  process.exit(2);
}
const config = JSON.parse(readFileSync(configPath, 'utf8'));
for (const [k, v] of Object.entries(config)) {
  if (typeof v !== 'string') { console.error(`config key ${k} must be a string`); process.exit(2); }
}
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'templates');
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else files.push(relative(root, p));
  }
};
walk(root);

const missing = new Set();
const plan = [];
for (const rel of files) {
  if (rel.startsWith('lanes/')) continue;
  const src = readFileSync(join(root, rel), 'utf8');
  const out = src.replace(/\{\{([A-Z0-9_]+)\}\}/g, (m, key) => {
    if (key in config) return config[key];
    missing.add(`${key} (${rel})`);
    return m;
  });
  plan.push({ rel, out, exists: existsSync(join(target, rel)) });
}
if (missing.size) {
  console.error('unfilled placeholders:\n  ' + [...missing].join('\n  '));
  process.exit(1);
}
let conflicts = 0;
for (const f of plan) {
  if (f.exists && !flag('--force')) { console.log(`exists, skipped  ${f.rel}`); conflicts++; continue; }
  if (flag('--dry-run')) { console.log(`${f.exists ? 'would overwrite' : 'would write'}  ${f.rel}`); continue; }
  const dest = join(target, f.rel);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, f.out);
  if (f.rel.endsWith('.sh')) chmodSync(dest, 0o755);
  console.log(`${f.exists ? 'overwrote' : 'wrote'}  ${f.rel}`);
}
if (flag('--lanes')) console.log('lanes: follow references/lanes.md to install templates/lanes/');
if (conflicts) console.log(`${conflicts} existing file(s) skipped: compare them by hand, or re-run with --force`);
