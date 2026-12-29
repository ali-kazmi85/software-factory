// The one way factory agents read an issue's comments. In a public repo anyone can comment,
// and agents act on what they read: this prints only the comments by the account `gh` is
// logged in as (the factory posts from it, and in an organization's repo it's the only one
// that can be told apart) and by the repo's owner (GitHub's `author_association` is `OWNER`),
// and only a count of the rest.
//
//   node scripts/owner-comments.mjs <issue number>
//
// Prints a first line with both counts (also when there are no comments), then each comment,
// oldest first, under a `=== <url> · <date>` line. Every page is read before anything is
// printed: if the read fails, it prints no comments, says so and exits non-zero.
// Exit codes: 0 done, 1 the comments couldn't be read, 2 a usage error.
import { spawnSync } from 'node:child_process';
import { ghArgs } from './gh-read.mjs';

/** @typedef {{ url: string, at: string, by: string, login: string, body: string }} Comment */

const JQ = '.[] | {url: .html_url, at: .created_at, by: .author_association, login: (.user.login // ""), body}';

/**
 * The comment on one line of gh's output. Throws if it isn't one, without quoting the line,
 * which may be anyone's text.
 * @param {string} line
 * @returns {Comment}
 */
function parse(line) {
  /** @type {any} */
  let value;
  try {
    value = JSON.parse(line);
  } catch {
    throw new Error('GitHub returned something that is not JSON');
  }
  for (const key of ['url', 'at', 'by', 'login', 'body']) {
    if (typeof value?.[key] !== 'string') throw new Error(`a comment has no "${key}" text`);
  }
  return value;
}

/**
 * What gh prints for these arguments, or a throw. No shell.
 * @param {string[]} args
 */
function gh(args) {
  const run = spawnSync('gh', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
    maxBuffer: 256 * 1024 * 1024,
  });
  if (run.error) throw new Error(`could not run gh: ${run.error.message}`);
  if (run.status !== 0) throw new Error(`gh failed (${run.signal ?? `exit ${run.status}`})`);
  return run.stdout;
}

/** The account gh is logged in as. */
function ownLogin() {
  const login = gh(['api', '--method', 'GET', 'user', '--jq', '.login']).trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*(\[bot\])?$/.test(login)) {
    throw new Error("gh didn't say which account it is logged in as");
  }
  return login;
}

/** @param {string} issue @returns {Comment[]} */
function readComments(issue) {
  const path = `repos/{owner}/{repo}/issues/${issue}/comments?per_page=100`;
  const call = ghArgs([path, '--paginate', '--jq', JQ]);
  if (!call.ok) throw new Error(call.error);
  return gh(call.args).split('\n').filter(Boolean).map(parse);
}

const [issue, ...rest] = process.argv.slice(2);
if (issue === undefined || rest.length > 0 || !/^[1-9][0-9]{0,9}$/.test(issue)) {
  process.stderr.write('usage: node scripts/owner-comments.mjs <issue number>\n');
  process.exitCode = 2;
} else {
  try {
    const me = ownLogin();
    const all = readComments(issue);
    const trusted = all.filter(({ by, login }) => by === 'OWNER' || login === me);
    const counts = `#${issue}: ${trusted.length} by the owner or this account, ${all.length - trusted.length} by others (ignored)`;
    const shown = trusted.map(({ url, at, body }) => `\n=== ${url} · ${at}\n${body}\n`);
    process.stdout.write(`${counts}\n${shown.join('')}`);
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error);
    process.stderr.write(`owner-comments: couldn't read the comments on #${issue}: ${why}\n`);
    process.exitCode = 1;
  }
}
