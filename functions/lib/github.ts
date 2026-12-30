/**
 * Talks to GitHub as the TripoliLabs app, which may only write issues in two repositories
 * and add them to the board. Its key is the secret GITHUB_APP, "app id:private key"
 * (see "Messages from the website" in the README).
 */
export interface Env {
  GITHUB_APP?: string;
  /** Only for tests. */
  GITHUB_API?: string;
}
export const ORG = 'TripoliLabs';
/** Public: proposals, questions and problems. */
export const COMMUNITY = 'community';
/** Private: contact details, and offers of a spot or of help. */
export const INBOX = 'inbox';
/** The board of the organisation, github.com/orgs/TripoliLabs/projects/2 */
export const BOARD = 2;

export class Failed extends Error {
  constructor(public status: number, what: string) {
    super(`GitHub ${status}: ${what}`);
  }
}

const url64 = (data: ArrayBuffer | string) =>
  btoa(typeof data === 'string' ? data : String.fromCharCode(...new Uint8Array(data)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

let kept: { token: string; until: number } | undefined;

export function github(env: Env) {
  const api = env.GITHUB_API || 'https://api.github.com';

  /** Tries once more after a short wait when GitHub stumbles: losing a message is worse than having it twice. */
  async function call(token: string, path: string, body?: unknown) {
    try {
      return await once(token, path, body);
    } catch (e) {
      if (e instanceof Failed && e.status < 500 && ![403, 409, 429].includes(e.status)) throw e;
      console.warn('again', e);
      await new Promise((done) => setTimeout(done, 1200));
      return once(token, path, body);
    }
  }

  async function once(token: string, path: string, body?: unknown, method = body ? 'POST' : 'GET') {
    const answer = await fetch(api + path, {
      method,
      headers: {
        Accept: 'application/vnd.github.full+json',
        Authorization: `Bearer ${token}`,
        'User-Agent': 'tripolilabs-website',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!answer.ok) throw new Failed(answer.status, `${method} ${path} ${(await answer.text()).slice(0, 200)}`);
    return answer.json() as Promise<any>;
  }

  async function token() {
    if (kept && kept.until > Date.now()) return kept.token;
    const [id, key] = (env.GITHUB_APP || '').trim().split(':');
    if (!id || !key) throw new Error('GITHUB_APP is not set');
    const now = Math.floor(Date.now() / 1000);
    const claim = `${url64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${url64(JSON.stringify({ iat: now - 60, exp: now + 540, iss: id }))}`;
    const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const secret = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(key), (c) => c.charCodeAt(0)), algorithm, false, ['sign']);
    const jwt = `${claim}.${url64(await crypto.subtle.sign(algorithm.name, secret, new TextEncoder().encode(claim)))}`;
    const { id: place } = await call(jwt, `/orgs/${ORG}/installation`);
    const made = await call(jwt, `/app/installations/${place}/access_tokens`, {});
    kept = { token: made.token, until: Date.parse(made.expires_at) - 300_000 };
    return kept.token;
  }

  const get = async (path: string) => call(await token(), path);
  const post = async (path: string, body: unknown) => call(await token(), path, body);

  return {
    get,
    issue: (repo: string, title: string, body: string, labels: string[]) => post(`/repos/${ORG}/${repo}/issues`, { title, body, labels }),
    /** The board is a convenience: a message that is not on it has still arrived. */
    async board(issues: { node_id: string }[]) {
      try {
        const { data } = await post('/graphql', { query: `{organization(login:"${ORG}"){projectV2(number:${BOARD}){id}}}` });
        const project = data?.organization?.projectV2?.id;
        if (!project) throw new Error('no board');
        for (const { node_id } of issues) {
          const { errors } = await post('/graphql', {
            query: 'mutation($project:ID!,$item:ID!){addProjectV2ItemById(input:{projectId:$project,contentId:$item}){item{id}}}',
            variables: { project, item: node_id },
          });
          if (errors) throw new Error(errors[0].message);
        }
      } catch (e) {
        console.error('board', e);
      }
    },
  };
}

interface Context {
  request: Request;
  waitUntil(work: Promise<unknown>): void;
}
/** Answers with JSON that everyone may share for a while, so that visitors don't use up GitHub's limits. */
export async function shared({ request, waitUntil }: Context, name: string, seconds: number, make: () => Promise<unknown>) {
  const store = (caches as unknown as { default: Cache }).default;
  const key = new Request(new URL(`/api/${name}`, request.url));
  const found = await store.match(key);
  if (found) return found;
  try {
    const answer = Response.json(await make(), { headers: { 'Cache-Control': `public, max-age=${seconds}` } });
    waitUntil(store.put(key, answer.clone()));
    return answer;
  } catch (e) {
    const status = e instanceof Failed && [404, 410].includes(e.status) ? 404 : 502;
    if (status === 502) console.error(e);
    return Response.json({ error: status === 404 ? 'missing' : 'failed' }, { status, headers: { 'Cache-Control': 'no-store' } });
  }
}
