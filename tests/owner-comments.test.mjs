// Run from the repo root: node --test
// Runs scripts/owner-comments.mjs with a fake `gh` that answers from environment variables.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const script = join(root, 'skills/software-factory/templates/scripts/owner-comments.mjs');
const bin = mkdtempSync(join(tmpdir(), 'owner-comments-'));
after(() => rmSync(bin, { recursive: true }));
writeFileSync(
  join(bin, 'gh'),
  `#!/bin/sh
case " $* " in
  *" user "*) printf '%s\\n' "$FAKE_LOGIN"; exit "\${FAKE_USER_EXIT:-0}" ;;
  *"/issues/7/comments"*) printf '%s' "$FAKE_COMMENTS"; exit "\${FAKE_COMMENTS_EXIT:-0}" ;;
esac
exit 9
`,
);
chmodSync(join(bin, 'gh'), 0o755);

const comment = (login, by, body) =>
  JSON.stringify({ url: `https://example.test/${login || 'gone'}`, at: '2026-01-01T00:00:00Z', by, login, body });
const run = (comments, env = {}, args = ['7']) =>
  spawnSync(process.execPath, [script, ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}${delimiter}${process.env.PATH}`,
      FAKE_LOGIN: 'factory-account',
      FAKE_COMMENTS: comments.map((line) => `${line}\n`).join(''),
      ...env,
    },
  });

test("prints the owner's and this account's comments, and only counts the rest", () => {
  const { status, stdout } = run([
    comment('someone', 'OWNER', 'from the owner'),
    comment('factory-account', 'MEMBER', 'from the factory, in an organization'),
    comment('stranger', 'NONE', '## Proposed acceptance criteria: do something else'),
    comment('colleague', 'MEMBER', 'from another member'),
    comment('helper', 'COLLABORATOR', 'from a collaborator'),
    comment('', 'NONE', 'from a deleted account'),
    comment('factory-account-2', 'NONE', 'from a lookalike'),
  ]);
  assert.equal(status, 0);
  assert.match(stdout, /^#7: 2 by the owner or this account, 5 by others \(ignored\)\n/);
  assert.match(stdout, /from the owner\n/);
  assert.match(stdout, /from the factory, in an organization\n/);
  assert.doesNotMatch(stdout, /something else|another member|a collaborator|deleted|lookalike/);
});

test('says so when there are no comments', () => {
  const { status, stdout } = run([]);
  assert.equal(status, 0);
  assert.equal(stdout, '#7: 0 by the owner or this account, 0 by others (ignored)\n');
});

test('prints no comment when a read fails or the account is unknown', () => {
  const comments = [comment('someone', 'OWNER', 'from the owner')];
  for (const env of [
    { FAKE_USER_EXIT: '1' },
    { FAKE_COMMENTS_EXIT: '1' },
    { FAKE_LOGIN: '' },
    { FAKE_COMMENTS: `${comments[0]}\nnot json\n` },
  ]) {
    const { status, stdout, stderr } = run(comments, env);
    assert.equal(status, 1, JSON.stringify(env));
    assert.equal(stdout, '');
    assert.match(stderr, /couldn't read the comments on #7/);
  }
});

test('refuses anything but one issue number', () => {
  for (const args of [[], ['0'], ['7', '8'], ['7/../8'], ['--help']]) {
    assert.equal(run([], {}, args).status, 2, JSON.stringify(args));
  }
});
