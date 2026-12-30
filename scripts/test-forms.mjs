// Runs the built site with its functions against a stand-in for GitHub, so nothing real is written.
// `pnpm build && node scripts/test-forms.mjs`; add --stay to keep it open on http://127.0.0.1:4330
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { generateKeyPairSync, createVerify } from 'node:crypto';

const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
const app = `77:${keys.privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64')}`;
const bot = { login: 'tripolilabs-website[bot]', type: 'Bot' };
const repos = [{ name: 'atrigrid' }, { name: 'tripolilabs.com' }, { name: 'community' }, { name: 'inbox', private: true }]
  .map((r) => ({ private: false, archived: false, has_issues: true, ...r }));
const html = (s) => `<p>${s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n\n/g, '</p><p>')}</p>`;
const issue = (number, title, more = {}) => ({
  number, title, node_id: `I_${number}`, body_html: html('What has to be done, and why.'), user: { login: 'someone', type: 'User' }, labels: [], assignees: [],
  created_at: new Date(Date.now() - 9e8).toISOString(), state: 'open', html_url: 'https://github.com/TripoliLabs/', ...more,
});
const issues = {
  atrigrid: [
    issue(87, 'Hardware: buy the Tripoli parts and find which we can always get locally', { labels: [{ name: 'hardware' }] }),
    issue(79, 'Regulatory: confirm the 868 MHz rules with the TRA', { labels: [{ name: 'question' }, { name: 'hardware' }], assignees: [{}] }),
    issue(75, 'Field: choose and document the first three node sites', { labels: [{ name: 'good first issue' }, { name: 'hardware' }] }),
    issue(99, 'A pull request', { pull_request: {} }),
  ],
  'tripolilabs.com': [], community: [], inbox: [issue(1, 'SECRET contact')],
};
const board = [];
let down = false;
let stumble = 0;
createServer(async (req, res) => {
  let body = '';
  for await (const part of req) body += part;
  body = body && JSON.parse(body);
  const say = (data, status = 200) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));
  const { pathname: path } = new URL(req.url, 'http://x');
  const token = req.headers.authorization?.slice(7);
  if (down || (req.method === 'POST' && path.endsWith('/issues') && stumble-- > 0)) return say({}, 500);
  if (path === '/orgs/TripoliLabs/installation' || path === '/app/installations/5/access_tokens') {
    const [head, claim, sign] = token.split('.');
    if (!createVerify('RSA-SHA256').update(`${head}.${claim}`).verify(keys.publicKey, sign, 'base64url')) return say({}, 401);
    return say(path.startsWith('/orgs') ? { id: 5 } : { token: 'good', expires_at: new Date(Date.now() + 36e5).toISOString() });
  }
  if (token !== 'good') return say({}, 401);
  if (path === '/graphql') {
    if (body.variables) board.push(body.variables.item);
    return say({ data: { organization: { projectV2: { id: 'P' } } } });
  }
  if (path === '/orgs/TripoliLabs/repos') return say(repos); // the private one too: the site must drop it by itself
  const [, repo, , number, comments] = path.match(/^\/repos\/TripoliLabs\/([^/]+)(\/issues)?(?:\/(\d+))?(\/comments)?$/) || [];
  if (!issues[repo]) return say({}, 404);
  if (path.endsWith(repo)) return say(repos.find((r) => r.name === repo));
  if (comments) return say(repo === 'community' ? [{ body_html: '<p>Good question. Yes, a balcony works.</p>', user: { login: 'someone', type: 'User' }, created_at: new Date().toISOString() }] : []);
  if (number) return issues[repo].find((i) => i.number === +number) ? say(issues[repo].find((i) => i.number === +number)) : say({}, 404);
  if (req.method === 'GET') return say([...issues[repo]].reverse());
  const made = issue(issues[repo].length + 1, body.title, { body: body.body, body_html: html(body.body), user: bot, created_at: new Date().toISOString(), labels: body.labels.map((name) => ({ name })) });
  made.node_id = `${repo}-${made.number}`;
  issues[repo].push(made);
  say(made, 201);
}).listen(4331);

const site = 'http://127.0.0.1:4330';
const run = spawn('npx', ['--yes', 'wrangler@4', 'pages', 'dev', 'dist', '--ip', '127.0.0.1', '--port', '4330', '--binding', `GITHUB_APP=${app}`, '--binding', 'GITHUB_API=http://127.0.0.1:4331', '--compatibility-date', '2026-11-01'],
  { detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
let log = '';
for (const s of [run.stdout, run.stderr]) s.on('data', (d) => (log += d));
const end = (code) => { try { process.kill(-run.pid); } catch {} process.exit(code); };
process.on('SIGINT', () => end(0)).on('SIGTERM', () => end(0));
for (let i = 0; !(await fetch(`${site}/ask/`).then((r) => r.ok, () => false)); i++) {
  if (i > 90) { console.log(log); end(1); }
  await new Promise((r) => setTimeout(r, 500));
}

let bad = 0;
const check = (what, ok, seen) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', what, ok ? '' : JSON.stringify(seen)); };
const send = async (fields, headers = { Accept: 'application/json' }) => {
  const r = await fetch(`${site}/api/send`, { method: 'POST', body: new URLSearchParams(fields), headers, redirect: 'manual' });
  return { status: r.status, to: r.headers.get('location'), ...(await r.json().catch(() => ({}))) };
};
const last = (repo) => issues[repo].at(-1);
let r;

r = await send({ kind: 'propose', title: 'Fix <b>it</b> @octocat', need: 'Line one\n<img src=x> @team ![x](http://a/b)', name: 'Rana *x*', contact: 'rana@example.com' });
check('a proposal goes to its page', r.to === '/thread/?at=community/1&new=1', r);
check('its title is kept, and tags nobody', last('community').title === 'Fix <b>it</b> @\u200boctocat', last('community').title);
check('its text holds no HTML, pictures or tags', !/<img|@team|[^\\]!\[/.test(last('community').body) && last('community').body.includes('Line one\n'), last('community').body);
check('the contact is not in public', !JSON.stringify(issues.community).includes('example.com'), issues.community);
check('the contact is in the inbox', last('inbox').body.includes('rana@\u200bexample.com') && last('inbox').title === 'Contact for community#1', last('inbox'));
r = await send({ kind: 'ask', title: 'هل تكفي شرفة؟', lang: 'ar' });
check('an Arabic question, no name', r.to === '/ar/thread/?at=community/2&new=1' && last('community').labels[0].name === 'question', r);
check('no contact, nothing in the inbox', issues.inbox.length === 2, issues.inbox.length);
r = await send({ kind: 'report', title: 'Map', more: 'x', about: 'Atrigrid' }, {});
check('without JavaScript', r.status === 303 && r.to.startsWith('/thread/'), r);
r = await send({ kind: 'offer', area: 'El Mina', spot: 'Roof, 5th floor', name: 'Ali', contact: '+961 3 000 000' });
check('an offered spot is private', r.to === '/sent/' && last('inbox').title === 'A spot in El Mina' && issues.community.length === 3, r);
r = await send({ kind: 'help', task: 'atrigrid/75', part: 'I can walk', name: 'Ali', contact: 'x', lang: 'ar' });
check('help with a task is private', r.to === '/ar/sent/' && last('inbox').title === 'Wants to help with atrigrid#75', r);
await new Promise((r) => setTimeout(r, 300));
check('all of them are on the board', board.length === 5, board);
let count = issues.community.length + issues.inbox.length;
r = await send({ kind: 'offer', area: 'x', spot: 'y' });
check('an offer needs a contact', r.error === 'missing', r);
r = await send({ kind: 'ask', title: '  ' });
check('empty is refused', r.error === 'missing', r);
r = await send({ kind: 'ask', title: 'x'.repeat(121) });
check('too long is refused', r.error === 'long', r);
r = await send({ kind: 'toString', title: 'x' });
check('unknown kinds are refused', r.status === 400, r);
r = await send({ kind: 'help', task: '../inbox', name: 'a', contact: 'b' });
check('odd tasks are refused', r.status === 400, r);
r = await send({ kind: 'ask', title: 'x' }, { Accept: 'application/json', Origin: 'https://elsewhere.example' });
check('other websites are refused', r.status === 403, r);
r = await send({ kind: 'ask', title: 'Buy', website: 'http://spam' });
check('machines are told all is well', r.to === '/sent/', r);
check('and none of these wrote anything', issues.community.length + issues.inbox.length === count);

const read = async (path) => { const a = await fetch(site + path); return { status: a.status, text: await a.text() }; };
r = await read('/api/tasks');
check('tasks: no pull requests, nothing private, easy ones first', JSON.parse(r.text).map((t) => t.number).join() === '75,87,79' && !r.text.includes('SECRET'), r);
r = await read('/api/thread?at=community/2');
check('a conversation shows its answers', r.status === 200 && JSON.parse(r.text).comments.length === 1, r);
for (const at of ['inbox/1', 'inbox/2', 'INBOX/1', '../inbox/1', 'community/../inbox/1', '..%2Finbox/1', 'atrigrid/99', 'community/999', 'nothing/1', '']) {
  r = await read(`/api/thread?at=${at.includes('%') ? at : encodeURIComponent(at)}`);
  check(`not shown: "${at}"`, r.status === 404 && !r.text.includes('SECRET'), r);
}
stumble = 1;
r = await send({ kind: 'ask', title: 'After a stumble' });
check('GitHub stumbles once: the message still arrives', last('community').title === 'After a stumble' && r.to, r);
stumble = 0;
down = true;
r = await send({ kind: 'ask', title: 'x' });
check('GitHub is down: the sender is told', r.error === 'failed' && r.status === 502, r);
down = false;
for (let i = issues.community.length; i < 30; i++) await send({ kind: 'ask', title: `Flood ${i}` });
count = issues.community.length;
r = await send({ kind: 'ask', title: 'One too many' });
check('a flood is stopped', r.error === 'busy' && issues.community.length === count, r);

console.log(bad ? `${bad} failed` : 'all passed');
if (!process.argv.includes('--stay')) end(bad ? 1 : 0);
issues.community.forEach((i) => (i.created_at = new Date(Date.now() - 9e8).toISOString()));
