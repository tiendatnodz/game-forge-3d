// Create a GitHub repository (if needed) and push a folder. The token is read from GITHUB_TOKEN and is never
// written to disk, to .git/config, to the remote URL or to the output.
//   GITHUB_TOKEN=... node tools/publish.mjs <repo-name> [--dir .] [--private] [--description "..."] [--homepage URL]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SECRET = /(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}|sk-[A-Za-z0-9_-]{32,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;
export async function publish({ name, dir = '.', isPrivate = false, description = '', homepage = '', message = 'Update' }) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GITHUB_TOKEN is not set. Ask the user for a token; never write it to a file.');
  if (!/^[\w.-]+$/.test(name || '')) throw new Error('Give a repository name made of letters, digits, dot, dash or underscore.');
  const clean = (s) => String(s).replaceAll(token, '***');
  const git = (...a) => { try { return execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader', GIT_CONFIG_VALUE_0: 'AUTHORIZATION: basic ' + Buffer.from('x-access-token:' + token).toString('base64') } }).trim(); } catch (e) { throw new Error(clean(`git ${a[0]} failed: ${e.stderr || e.message}`)); } };
  const api = async (p, o = {}) => { const r = await fetch('https://api.github.com' + p, { ...o, headers: { authorization: 'Bearer ' + token, accept: 'application/vnd.github+json', 'user-agent': 'game-forge-3d' } }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
  const me = await api('/user'); if (me.status !== 200) throw new Error('GitHub rejected the token: ' + me.body.message);
  const owner = me.body.login;
  if (!fs.existsSync(path.join(dir, '.git'))) git('init', '-b', 'main');
  git('add', '-A');
  const leaks = git('diff', '--cached', '--name-only', '--diff-filter=ACMR').split('\n').filter(Boolean).filter((f) => { const p = path.join(dir, f); return fs.statSync(p).isFile() && SECRET.test(fs.readFileSync(p, 'latin1')); });
  if (leaks.length) { git('rm', '-r', '-q', '--cached', '--ignore-unmatch', ...leaks); throw new Error('Refusing to publish. These files contain a secret: ' + leaks.join(', ')); }
  if (git('status', '--porcelain')) git('-c', `user.name=${owner}`, '-c', `user.email=${me.body.id}+${owner}@users.noreply.github.com`, 'commit', '-q', '-m', message);
  let repo = await api(`/repos/${owner}/${name}`);
  if (repo.status === 404) { repo = await api('/user/repos', { method: 'POST', body: JSON.stringify({ name, private: isPrivate, description, homepage, has_wiki: false }) }); if (repo.status !== 201) throw new Error('Could not create the repository: ' + clean(JSON.stringify(repo.body))); }
  const url = `https://github.com/${owner}/${name}`;
  if (git('remote').split('\n').includes('origin')) git('remote', 'set-url', 'origin', url + '.git'); else git('remote', 'add', 'origin', url + '.git');
  git('push', '-u', 'origin', 'HEAD:main'); // no --force: someone else's work is never overwritten
  const local = git('rev-parse', 'HEAD'), remote = git('ls-remote', 'origin', 'refs/heads/main').split(/\s/)[0];
  if (local !== remote) throw new Error(`Push not confirmed: local ${local}, remote ${remote}`);
  return { url, commit: local, private: repo.body.private };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2), opt = (n) => (a.includes(n) ? a[a.indexOf(n) + 1] : undefined);
  publish({ name: a[0], dir: opt('--dir'), isPrivate: a.includes('--private'), description: opt('--description'), homepage: opt('--homepage'), message: opt('--message') }).then((r) => console.log(`Published ${r.url} at ${r.commit.slice(0, 10)}`), (e) => { console.error(e.message); process.exit(1); });
}
