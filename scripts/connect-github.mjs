// Connects the forms to GitHub, once: `node scripts/connect-github.mjs`, then follow the page it opens.
// It registers a GitHub App that can only write issues in the two repositories you choose
// (community and inbox) and add them to the board. The key stays in this process: the
// page copies it for you to paste into Cloudflare, and it is gone when you stop the script.
import { createServer } from 'node:http';
import { createPrivateKey, createSign, randomBytes } from 'node:crypto';

const ORG = 'TripoliLabs';
const API = process.env.GITHUB_API || 'https://api.github.com';
const PORT = 4340;
const BOARD = 2; // as in functions/lib/github.ts
const state = randomBytes(16).toString('hex');
let app, secret, done;

const manifest = {
  name: 'TripoliLabs website',
  url: 'https://tripolilabs.com',
  description: 'Passes on the messages people send on tripolilabs.com.',
  public: false,
  redirect_url: `http://localhost:${PORT}/made`,
  hook_attributes: { url: 'https://tripolilabs.com', active: false },
  default_permissions: { issues: 'write', metadata: 'read', organization_projects: 'write' },
};
const call = async (token, path, body) => {
  const r = await fetch(API + path, {
    method: body ? 'POST' : 'GET',
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'tripolilabs-website', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`GitHub answered ${r.status} to ${path.replace(/manifests\/[^/]+/, 'manifests/…')}`);
  return r.json();
};
const jwt = () => {
  const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const text = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iat: now - 60, exp: now + 540, iss: String(app.id) })}`;
  return `${text}.${createSign('RSA-SHA256').update(text).sign(app.pem, 'base64url')}`;
};

/** Finds the installation, checks what it can reach, and makes the board if there is none. */
async function verify() {
  const place = await call(jwt(), `/orgs/${ORG}/installation`).catch(() => null);
  if (!place) return 'The app is not installed yet.';
  const { token } = await call(jwt(), `/app/installations/${place.id}/access_tokens`, {});
  const { repositories } = await call(token, '/installation/repositories');
  const names = repositories.map((r) => r.name).sort().join(', ');
  if (names !== 'community, inbox') return `It can reach: ${names || 'nothing'}. It should be exactly community and inbox.`;
  const ask = (query, variables) => call(token, '/graphql', { query, variables });
  const org = (await ask(`{organization(login:"${ORG}"){id projectV2(number:${BOARD}){title}}}`)).data?.organization;
  if (org?.projectV2) return done = `Connected. Messages will go on the board “${org.projectV2.title}”.`;
  const made = await ask('mutation($o:ID!){createProjectV2(input:{ownerId:$o,title:"TripoliLabs"}){projectV2{number url}}}', { o: org?.id });
  const board = made.data?.createProjectV2?.projectV2;
  return done = board ? `Connected. The board is ${board.url}${board.number === BOARD ? '' : `. Set BOARD to ${board.number} in functions/lib/github.ts.`}`
    : `Connected, but the board could not be made (${made.errors?.[0]?.message}). Make it on github.com/orgs/${ORG}/projects.`;
}

const page = (body) => `<!doctype html><html lang="en"><meta charset="utf-8"><title>Connect the website to GitHub</title>
<style>body{font:1.15rem/1.6 system-ui;max-width:36em;margin:10vh auto;padding:0 1.5rem;color:#0c2231}button,.b{font:inherit;padding:.6em 1.2em;border:0;border-radius:99px;background:#0c2231;color:#fff;cursor:pointer;text-decoration:none;display:inline-block}li{margin:1.2em 0}</style>${body}`;

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const say = (body, status = 200) => res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(page(body));
  // only this computer's browser, at this address, may ask for the key
  if (req.headers.host !== `localhost:${PORT}`) return say('No.', 403);
  try {
    if (url.pathname === '/made') {
      if (url.searchParams.get('state') !== state) return say('This link is not from this run.', 400);
      if (!app) {
        app = await call('', `/app-manifests/${encodeURIComponent(url.searchParams.get('code'))}/conversions`, {});
        secret = `${app.id}:${createPrivateKey(app.pem).export({ type: 'pkcs8', format: 'der' }).toString('base64')}`;
      }
      return res.writeHead(303, { Location: '/' }).end();
    }
    if (url.pathname === '/verify') return say(`<h1>${app ? await verify() : 'Start with step 1.'}</h1><p><a class="b" href="/">Back</a></p>`);
    if (url.pathname !== '/') return say('Nothing here.', 404);
    if (!app) return say(`<h1>Connect the website to GitHub</h1><p>GitHub will show you an app called “TripoliLabs website”. Press <b>Create GitHub App</b> there, and you come back here.</p>
      <form method="post" action="https://github.com/organizations/${ORG}/settings/apps/new?state=${state}"><input type="hidden" name="manifest" value='${JSON.stringify(manifest).replace(/'/g, '&#39;')}'><button>Go to GitHub</button></form>`);
    say(`<h1>Two steps left</h1><ol>
      <li>Install the app: choose <b>Only select repositories</b>, then <b>community</b> and <b>inbox</b>.<br><a class="b" href="${app.html_url}/installations/new" target="_blank">Install</a> <a class="b" href="/verify">Check it</a>${done ? `<br>${done}` : ''}</li>
      <li>In Cloudflare open Workers &amp; Pages, <b>tripolilabs-com</b>, Settings, Variables and Secrets, Add. Type <b>Secret</b>, name <b>GITHUB_APP</b>, and paste the key as its value. Do it for Production.<br><button id="copy">Copy the key</button></li></ol>
      <p>Then stop the script. Close this page when you are done.</p>
      <script>document.querySelector('#copy').onclick=async(e)=>{await navigator.clipboard.writeText(${JSON.stringify(secret)});e.target.textContent='Copied'}</script>`);
  } catch (e) {
    say(`<h1>That did not work</h1><p>${e.message}</p><p><a class="b" href="/">Back</a></p>`, 502);
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Open http://localhost:${PORT} in your browser.`));
