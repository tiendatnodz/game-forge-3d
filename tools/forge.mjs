#!/usr/bin/env node
// FORGE: the workflow, enforced. Gates are re-evaluated from evidence every time; nothing is remembered as "passed".
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build, files, sourceHash } from './build.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), SKILL = path.resolve(HERE, '..'), [cmd, ...args] = process.argv.slice(2);
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), W = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n'), has = (f) => fs.existsSync(f);
const die = (m) => { console.error('\n' + m); process.exit(1); };
const len = (s) => String(s ?? '').trim().length, EMPTY = /\b(TODO|TBD|FIXME|lorem|placeholder)\b|\.\.\.$|^<|<fill/i;
const DOCS = ['genres', 'art-direction', 'models', 'feel', 'levels-camera', 'story-audio', 'interface-performance', 'playtesting'];
export const QUESTIONS = {
  idea: 'What game do you want to make? One or two sentences: who are you, what do you do, what makes it special?',
  genre: 'Which genre? Action RPG, roguelite, platformer, survival, tower defence, puzzle, racing, shooter, simulation, other?',
  style: 'Which graphics style? Toon (ink outline), low-poly, clay, pixel, neon, realistic, or a mix you describe?',
  camera: 'Which viewpoint? Three-quarter from above, straight down, behind the character, first person, side view?',
  world: 'Which world and mood? Place, time of day, colours, funny, dark, warm, epic?',
  platform: 'Computer, phone or both? Is forced full-screen landscape wanted?',
  length: 'How long should one full play-through be, and does it need saving?',
  difficulty: 'How hard? Relaxed, balanced, demanding, or selectable?',
  story: 'How much story? None, short dialogue, or a full plot with choices? Which language?',
  must: 'What must be in it, and what do you not want?',
};
const DESIGN = {
  'Promise': 'One sentence a player would repeat to a friend. Then the fantasy: what the player feels in the first minute.',
  'Core loop': 'Second to second, minute to minute, whole session. What decision does the player make in each?',
  'Rules and controls': 'Every action, its key, its touch button, its cost and its counter-play.',
  'Characters': 'Each one: silhouette, colour, personality, movement. Why can nobody confuse them?',
  'Enemies and challenges': 'Each one asks a different question of the player. How is it announced, how is it beaten?',
  'Levels': 'Each area: its new idea, its look, its landmark, its surprise.',
  'Story': 'Beginning, turn, ending. Who wants what? What does the player learn that changes the meaning?',
  'Art direction': 'Style, five colours with their roles, light, what is brightest, what is never used.',
  'Sound': 'Music mood per area, sounds that carry information.',
  'Balance': 'Player numbers, hits to kill, hits to die, length of each fight, difficulty settings.',
  'Originality': 'What is taken as inspiration, what is entirely ours. No protected names, characters, maps or music.',
  'Build order': 'Vertical slice first, then content. What is cut first when time runs short?',
};
const RUBRIC = { fun: 'Are decisions interesting in the first minute?', feel: 'Do hits, dashes and skills feel heavy and instant?', readability: 'Can player, enemies and danger be told apart at a glance?', art: 'Does every picture look designed, with one style and clear focus?', characters: 'Are silhouettes and faces distinct and appealing?', variety: 'Does each area and enemy bring something new?', story: 'Does the text have a voice and a turn?', fairness: 'Are defeats understandable and recoverable?', interface: 'Is everything legible and reachable on a phone?' };

/* ---------- gates: each returns a list of reasons why it is closed ---------- */
const toolsHash = (d) => createHash('sha256').update(files(d).map((f) => fs.readFileSync(f, 'utf8')).join('')).digest('hex').slice(0, 16);
/** All code that belongs to the game itself: everything in src except the engine. */
const lines = (d) => (has(d) ? files(d).filter((f) => /\.(m?js|ts)$/.test(f) && !/[\\/]engine[\\/]/.test(f)) : []).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l.length > 14));
const report = () => (has('forge/report.json') ? J('forge/report.json') : null);
const GATES = [
  ['CLONE', 'The skill was cloned and all eight references were read', async () => {
    const e = [], st = J('forge/state.json'), r = J('forge/reading.json'), seen = new Set();
    if (!/^[0-9a-f]{40}$/.test(st.skillCommit || '')) e.push('forge/state.json has no skill commit. Clone the skill with git and run "forge new" from that clone.');
    if (toolsHash('forge/tools') !== st.tools) e.push('forge/tools was modified. Restore it from the cloned skill. If a tool has a real bug, report it to the user.');
    for (const d of DOCS) { const text = fs.readFileSync(`forge/docs/${d}.md`, 'utf8'), key = text.match(/Reading key: `([\w-]+)`/)?.[1], v = r[d] || {};
      if (v.key !== key) e.push(`reading.json: "${d}" has the wrong reading key. The key is inside forge/docs/${d}.md. Read the whole file.`);
      if (len(v.apply) < 80 || seen.has(v.apply)) e.push(`reading.json: "${d}.apply" must say in 80+ characters what you will do in THIS game because of that document.`); seen.add(v.apply); }
    return e;
  }],
  ['BRIEF', 'The user was asked and answered', async () => {
    const e = [], b = J('forge/brief.json');
    if (len(b.userPrompt) < 5) e.push('brief.json: copy the user\'s original request into userPrompt.');
    for (const k in QUESTIONS) { const a = b.answers?.[k] || {};
      if (!['user', 'prompt', 'delegated'].includes(a.source)) e.push(`${k}: source must be "user" (they answered), "prompt" (already in their request) or "delegated" (they told you to choose).`);
      if (len(a.quote) < 2) e.push(`${k}: quote the user's own words.`); if (len(a.decision) < 12 || EMPTY.test(a.decision)) e.push(`${k}: write the decision.`); }
    if (b.confirmed !== true || len(b.confirmation) < 2) e.push('Show the user a short summary of the brief, get a yes, then set confirmed=true and quote it in confirmation.');
    return e;
  }],
  ['DESIGN', 'A real design exists before code', async () => {
    const e = [], t = fs.readFileSync('forge/DESIGN.md', 'utf8'), parts = Object.fromEntries(t.split(/^## /m).slice(1).map((s) => [s.split('\n')[0].trim(), s.split('\n').slice(1).join('\n').replace(/^>.*$/gm, '').trim()]));
    for (const k in DESIGN) { const v = parts[k]; if (len(v) < 220) e.push(`"${k}" needs at least 220 characters of real decisions (${len(v)} now).`); else if (/\b(TODO|TBD|lorem)\b/i.test(v)) e.push(`"${k}" still has a placeholder.`); }
    return e;
  }],
  ['BUILD', 'The game builds and is not the sample with a new name', async () => {
    const e = [], c = J('forge.config.json'), sample = new Set(J('forge/state.json').sample), own = lines('src'), size = (a) => a.join('').length, same = size(own.filter((l) => sample.has(l))) / Math.max(1, size(own));
    if (c.title === 'The Lamplighter') e.push('forge.config.json still has the sample title.');
    if (size(own) < 6000) e.push('There is almost no game code yet.');
    if (same > 0.6) e.push(`${Math.round(same * 100)}% of the game code is copied from the sample (limit 60%). Characters, content and rules must be yours.`);
    if (/saveKey:\s*'forge-demo'/.test(own.join('\n'))) e.push('config.js still uses the sample saveKey.');
    if (/__GAME__\s*\.\s*debug|\.debug\./.test(fs.readFileSync('forge/driver.mjs', 'utf8').replace(/^\s*\/\/.*$/gm, ''))) e.push('forge/driver.mjs uses debug cheats.');
    const stub = files('src').filter((f) => /\.(m?js|css|html)$/.test(f) && /\b(TODO|FIXME|coming soon)\b/i.test(fs.readFileSync(f, 'utf8'))); if (stub.length) e.push('Unfinished markers in: ' + stub.join(', '));
    if (!has('dist/index.html') || !fs.readFileSync('dist/index.html', 'utf8').includes(sourceHash())) e.push('dist/index.html is older than the source. Run "forge build".');
    return e;
  }],
  ['PLAY', 'The current build was completely played with real input', async () => {
    const r = report(); if (!r) return ['No report. Run "forge play".'];
    const { seal } = await import('./play.mjs'), e = [];
    if (r.seal !== seal(r)) e.push('forge/report.json was edited. Run "forge play" again.');
    if (r.quick) e.push('That was a quick run. Run "forge play" without --quick.');
    if (r.hash !== sourceHash()) e.push('The source changed after the last play-through. Run "forge build", then "forge play".');
    if (!r.run?.won) e.push('The tester has not finished the game.'); if (r.run?.cheats) e.push('The tester used debug cheats.');
    for (const c of r.checks.filter((c) => !c.ok)) e.push(`${c.id}: ${c.detail}`); return e;
  }],
  ['LOOK', 'Every picture was opened and judged', async () => {
    const { sha } = await import('./play.mjs'), r = report(), v = has('forge/review.json') ? J('forge/review.json') : {}, e = [], seen = new Set();
    if (v.hash !== r.hash) return ['The review belongs to another build. Run "forge review", open every picture in forge/shots and fill in forge/review.json.'];
    for (const s of r.shots) { const p = v.pictures?.[s.file] || {}, f = path.join('forge/shots', s.file);
      if (!has(f) || sha(fs.readFileSync(f)) !== s.sha) e.push(`${s.file} is missing or changed.`);
      if (sha(r.salt + String(p.code || '').trim().toUpperCase()) !== s.code) e.push(`${s.file}: wrong code. Open the picture; the code is printed under it.`);
      if (len(p.weakest) < 40 || seen.has(p.weakest)) e.push(`${s.file}: "weakest" must name the weakest thing in this picture (40+ characters, not repeated).`); seen.add(p.weakest);
      if (p.blocking !== false) e.push(`${s.file}: blocking must be false. If it is true, fix the game and play again.`); }
    for (const k in RUBRIC) { const q = v.scores?.[k] || {}; if (!(q.score >= 4)) e.push(`${k}: ${q.score ?? 'no'} score. 4 of 5 is the minimum; improve the game, not the number.`); if (len(q.evidence) < 60) e.push(`${k}: give evidence (60+ characters: what you saw, which picture, which number).`); }
    return e;
  }],
  ['FIX', 'Bugs were found, understood and fixed; the first version was improved', async () => {
    const b = J('forge/bugs.json'), e = [], runs = new Set(J('forge/state.json').runs || []);
    for (const x of b) { if (x.status !== 'fixed') e.push(`#${x.id} is open: ${x.what}`); else if (len(x.cause) < 20 || len(x.fix) < 20) e.push(`#${x.id}: explain cause and fix.`); }
    if (runs.size < 2) e.push('Only one version was ever fully played. Improve what the review criticised, build, and play again. First versions are never the best version.');
    return e;
  }],
];
async function gates(show = true) {
  for (const [i, [n, d, fn]] of GATES.entries()) { let e; try { e = await fn(); } catch (x) { e = [x.message]; }
    if (e.length) { if (show) { console.log(`\n  STOP  ${i + 1}/${GATES.length} ${n}: ${d}\n`); e.slice(0, 25).forEach((m) => console.log('   - ' + m)); if (e.length > 25) console.log(`   ... and ${e.length - 25} more`); console.log('\nFix the cause. Do not start later work, and do not tell the user that this step is done.'); } return i; }
    if (show) console.log(`  open  ${i + 1}/${GATES.length} ${n}: ${d}`); }
  if (show) console.log('\nAll gates are open. Deliver dist/index.html and publish.'); return GATES.length;
}
const inProject = () => { if (!has('forge/state.json')) die('Run this inside a game folder made by "forge new".'); };
const needs = async (n) => { inProject(); if ((await gates(false)) < n) { await gates(); process.exit(1); } };

const commands = {
  async new() {
    const dir = args[0]; if (!dir) die('Usage: node tools/forge.mjs new <folder>');
    if (has(dir) && fs.readdirSync(dir).length) die(`${dir} is not empty.`);
    let commit; try { commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: SKILL, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { die('This copy of the skill is not a git clone. Run: git clone <skill repository>'); }
    if (!has(path.join(SKILL, 'SKILL.md'))) die('Run "new" from the cloned skill, not from a game.');
    fs.cpSync(path.join(SKILL, 'template'), dir, { recursive: true, filter: (f) => !/node_modules|dist$|forge[\\/]shots/.test(path.relative(SKILL, f)) });
    fs.renameSync(path.join(dir, 'gitignore.txt'), path.join(dir, '.gitignore'));
    const F = (f) => path.join(dir, 'forge', f);
    fs.cpSync(HERE, F('tools'), { recursive: true }); fs.cpSync(path.join(SKILL, 'references'), F('docs'), { recursive: true }); fs.copyFileSync(path.join(SKILL, 'SKILL.md'), F('SKILL.md'));
    W(F('state.json'), { skillCommit: commit, created: new Date().toISOString(), tools: toolsHash(HERE), runs: [], sample: [...new Set(lines(path.join(SKILL, 'template/src')))] });
    W(F('reading.json'), Object.fromEntries(DOCS.map((d) => [d, { key: '', apply: '' }])));
    W(F('brief.json'), { userPrompt: '', answers: Object.fromEntries(Object.entries(QUESTIONS).map(([k, q]) => [k, { question: q, source: '', quote: '', decision: '' }])), confirmed: false, confirmation: '' });
    fs.writeFileSync(F('DESIGN.md'), '# Design\n\n' + Object.entries(DESIGN).map(([k, v]) => `## ${k}\n\n> ${v}\n`).join('\n')); W(F('bugs.json'), []);
    console.log(`Game folder ready: ${dir}\n\nNext:\n  cd ${dir} && npm install && npx playwright install chromium\n  1. Read all of forge/docs, fill in forge/reading.json\n  2. Ask the user the questions in forge/brief.json\n  node forge/tools/forge.mjs gate`);
  },
  /** Build and play a finished example, without gates. Used to study it and to test this repository itself. */
  async demo() {
    const [name = 'sample', dir = `demo-${name}`] = args.filter((a) => !a.startsWith('--')), ex = path.join(SKILL, 'examples', name);
    if (name !== 'sample' && !has(ex)) die('Demos: sample, ' + fs.readdirSync(path.join(SKILL, 'examples')).join(', ')); if (has(dir)) die(`${dir} already exists.`);
    fs.cpSync(path.join(SKILL, 'template'), dir, { recursive: true, filter: (f) => !/node_modules|dist$/.test(path.relative(SKILL, f)) });
    if (name !== 'sample') { fs.rmSync(path.join(dir, 'src/game'), { recursive: true }); fs.cpSync(ex, dir, { recursive: true }); }
    execFileSync('npm', ['install', '--no-audit', '--no-fund'], { cwd: dir, stdio: 'inherit', shell: process.platform === 'win32' });
    process.chdir(dir); const r = await build(); console.log(`Built ${path.resolve(r.file)}: ${r.kb} KB`);
    if (args.includes('--play')) { const { play } = await import('./play.mjs'), p = await play('.', { quick: args.includes('--quick') }); console.log(`${p.checks.filter((c) => c.ok).length}/${p.checks.length} checks passed`); if (!p.passed) process.exitCode = 1; }
  },
  async questions() { Object.entries(QUESTIONS).forEach(([k, q], i) => console.log(`${i + 1}. [${k}] ${q}`)); },
  async gate() { inProject(); if ((await gates()) < GATES.length) process.exitCode = 1; },
  async status() { inProject(); const n = await gates(), r = report(), b = J('forge/bugs.json'); console.log(`\nSource ${sourceHash()}, last played ${r?.hash || 'never'}. Bugs: ${b.filter((x) => x.status !== 'fixed').length} open, ${b.filter((x) => x.status === 'fixed').length} fixed. Gate ${n} of ${GATES.length}.`); },
  async build() { await needs(3); const r = await build(); console.log(`Built ${r.file}: ${r.kb} KB, source ${r.hash}`); },
  async play() {
    await needs(3); const quick = args.includes('--quick'), r0 = await build(); console.log(`Built ${r0.kb} KB, source ${r0.hash}`);
    const { play } = await import('./play.mjs'), r = await play('.', { quick, headed: args.includes('--headed') }), b = J('forge/bugs.json');
    // Every failure becomes a ledger entry. It can only be closed with a cause and a fix, after the check passes again.
    for (const c of r.checks) { const open = b.find((x) => x.check === c.id && x.status !== 'fixed');
      if (!c.ok && !open) b.push({ id: b.length + 1, check: c.id, what: `${c.id}: ${c.detail}`, found: r.hash, status: 'open', cause: '', fix: '' }); else if (c.ok && open) open.passesAgain = r.hash; }
    W('forge/bugs.json', b); const st = J('forge/state.json'); if (!quick && r.run?.won) st.runs = [...new Set([...(st.runs || []), r.hash])]; W('forge/state.json', st);
    console.log(`\n${r.checks.filter((c) => c.ok).length}/${r.checks.length} checks passed. ${r.shots.length} pictures in forge/shots.`); if (!r.passed) { console.log('Failures were added to forge/bugs.json. Find the cause, fix it, play again.'); process.exitCode = 1; }
  },
  async review() {
    inProject(); const r = report(); if (!r) die('Run "forge play" first.'); const old = has('forge/review.json') ? J('forge/review.json') : {};
    if (old.hash === r.hash && !args.includes('--reset')) die('forge/review.json already belongs to this build. Fill it in.');
    W('forge/review.json', { hash: r.hash, pictures: Object.fromEntries(r.shots.map((s) => [s.file, { code: '', weakest: '', blocking: null }])), scores: Object.fromEntries(Object.entries(RUBRIC).map(([k, q]) => [k, { question: q, score: null, evidence: '' }])) });
    console.log(`Open these pictures one by one, then fill in forge/review.json:\n${r.shots.map((s) => '  forge/shots/' + s.file).join('\n')}`);
  },
  async bug() {
    inProject(); const b = J('forge/bugs.json'), [sub, ...rest] = args;
    if (sub === 'add') { if (len(rest[0]) < 15) die('forge bug add "what happens, where, how to repeat it"'); b.push({ id: b.length + 1, what: rest[0], found: sourceHash(), status: 'open', cause: '', fix: '' }); console.log(`#${b.length} added`); }
    else if (sub === 'fix') { const x = b.find((q) => q.id === +rest[0]); if (!x) die('Unknown bug number.'); if (len(rest[1]) < 20 || len(rest[2]) < 20) die('forge bug fix <number> "root cause" "what was changed"'); if (x.found === sourceHash() && x.passesAgain !== sourceHash()) die('The source has not changed since this bug was found. Nothing can be fixed yet.'); if (x.check && !x.passesAgain) die(`Run "forge play" first: "${x.check}" has not passed since.`); Object.assign(x, { cause: rest[1], fix: rest[2], status: 'fixed', fixedIn: sourceHash() }); console.log(`#${x.id} fixed`); }
    else b.forEach((x) => console.log(`#${x.id} ${x.status}  ${x.what.slice(0, 150)}`)); W('forge/bugs.json', b);
  },
  async publish() {
    await needs(GATES.length); const { publish } = await import('./publish.mjs'), c = J('forge.config.json'), i = args.indexOf('--description');
    if (!has('README.md')) die('Write README.md first: what the game is, how to play, controls, how to build.');
    const r = await publish({ name: args[0], isPrivate: args.includes('--private'), description: i >= 0 ? args[i + 1] : c.title, message: args.includes('--message') ? args[args.indexOf('--message') + 1] : `${c.title} ${sourceHash()}` }); console.log(`Published ${r.url} at ${r.commit.slice(0, 10)}`);
  },
};
if (!commands[cmd]) die(`Commands: ${Object.keys(commands).join(', ')}`);
await commands[cmd]().catch((e) => die(e.message));
