// Tests the sign-up for alerts against a stand-in for Resend, so that nobody gets an email.
//   node scripts/test-alerts.mjs
import { createServer } from 'node:http';
import { onRequestPost } from '../functions/api/alerts.ts';

let mails = [];
let calls = [];
let people = new Map();
let down = false;
const server = createServer(async (req, res) => {
  let body = '';
  for await (const part of req) body += part;
  body = body && JSON.parse(body);
  const path = decodeURIComponent(req.url.split('?')[0]);
  const say = (data, status = 200) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));
  calls.push(`${req.method} ${path}`);
  if (down || req.headers.authorization !== 'Bearer key') return say({ message: 'no' }, 500);
  if (path === '/emails' && req.method === 'GET') return say({ data: mails });
  if (path === '/emails') return mails.unshift({ ...body, created_at: new Date().toISOString().replace('T', ' ').replace('Z', '+00') }), say({ id: 1 });
  if (path === '/segments' && req.method === 'GET') return say({ data: [{ id: 'E', name: 'Eye alerts, English' }] });
  if (path === '/segments') return say({ id: 'A', name: body.name });
  if (path === '/contacts') return people.has(body.email) ? say({ message: 'exists' }, 409) : (people.set(body.email, { off: body.unsubscribed, in: [] }), say({ id: 1 }));
  const [, , email, , segment] = path.split('/');
  if (!people.has(email)) return say({}, 404);
  if (req.method === 'PATCH') people.get(email).off = body.unsubscribed;
  else people.get(email).in.push(segment);
  say({ id: 1 });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const RESEND_API = `http://127.0.0.1:${server.address().port}`;
const error = console.error;
console.error = () => {};

const post = async (data, { origin = 'https://eye.tripolilabs.com', key = 'key' } = {}) => {
  const answer = await onRequestPost({ env: { RESEND_API, RESEND_API_KEY: key }, request: new Request('https://tripolilabs.com/api/alerts', { method: 'POST', headers: { Origin: origin }, body: typeof data === 'string' ? data : JSON.stringify(data) }) });
  return `${answer.status} ${(await answer.json()).error ?? 'ok'}`;
};
let bad = 0;
const is = (what, saw, want) => { const ok = JSON.stringify(saw) === JSON.stringify(want); if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', what, ok ? '' : `${JSON.stringify(saw)}, not ${JSON.stringify(want)}`); };
const token = () => new URL(mails[0].text.match(/https:\S+/)[0]).searchParams.get('alerts');

is('another website may not use it', await post({ email: 'a@b.co' }, { origin: 'https://evil.example' }), '403 failed');
is('without a key it says so', await post({ email: 'a@b.co' }, { key: '' }), '503 failed');
for (const email of ['', 'x', 'a@b', 'a b@c.co', 'a@b.co, c@d.co', 'a@b.co\nBcc: c@d.co', '<a@b.co>', 5]) is(`refuses ${JSON.stringify(email)}`, await post({ email }), '422 address');
is('refuses nonsense', [await post('nonsense'), await post('null'), await post('x'.repeat(3000))], ['400 failed', '422 address', '413 failed']);
is('a machine is told it worked', [await post({ email: 'a@b.co', website: 'x' }), mails.length], ['200 ok', 0]);

is('sends the link', [await post({ email: ' Ann@Example.com ', lang: 'en' }), mails[0].to, people.size], ['200 ok', ['ann@example.com'], 0]);
const link = token();
is('a changed link does not work', [await post({ token: `${link.slice(0, 20)}x${link.slice(21)}` }), await post({ token: 'x' }), await post({ token: 'x.y' }), people.size], ['410 old', '410 old', '410 old', 0]);
is('a link signed with another key does not work', await post({ token: link }, { key: 'other' }), '410 old');
is('the link signs them up', [await post({ token: link }), people.get('ann@example.com')], ['200 ok', { off: false, in: ['E'] }]);
people.get('ann@example.com').off = true;
is('someone who left can come back', [await post({ token: link }), people.get('ann@example.com').off], ['200 ok', false]);
const now = Date.now;
Date.now = () => now() + 3 * 864e5;
is('an old link does not work', await post({ token: link }), '410 old');
Date.now = now;

await post({ email: 'ann@example.com' });
const count = mails.length;
is('the third request in a day sends nothing', [await post({ email: 'ann@example.com' }), mails.length], ['200 ok', count]);
is('Arabic gets Arabic', [await post({ email: 'b@example.com', lang: 'ar' }), mails[0].html.includes('dir="rtl"'), mails[0].text.includes('/ar/?alerts='), await post({ token: token() }), people.get('b@example.com').in], ['200 ok', true, true, '200 ok', ['A']]);
const fill = (subject) => { for (let i = 0; i < 40; i++) mails.unshift({ to: ['x@y.zz'], subject, created_at: new Date().toISOString() }); };
fill('Brown water in the sea: 9 hectares');
is('a big alert does not block signing up', await post({ email: 'c@example.com' }), '200 ok');
fill('Confirm your alerts');
is('a flood is stopped', await post({ email: 'c@example.com' }), '429 busy');
down = true;
is('says so when the service is down', await post({ email: 'd@example.com' }), '502 failed');
server.close();
console.error = error;
console.log(bad ? `${bad} broken` : 'all good');
process.exit(bad ? 1 : 0);
