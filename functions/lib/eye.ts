/** What the forms of Eye in orbit (eye.tripolilabs.com) share. That site is only files, so its forms are answered here. */
export interface Env {
  RESEND_API_KEY?: string;
  /** Only for tests. */
  RESEND_API?: string;
}
export const SITE = 'https://eye.tripolilabs.com';

/** Ends the request. The code tells the page which words to show. */
export class Stop extends Error {
  code: string;
  status: number;
  constructor(code: 'address' | 'busy' | 'old' | 'failed', status: number) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

/** Runs `work` and says how it went. */
export async function answer(work: () => Promise<void>) {
  const headers = { 'Access-Control-Allow-Origin': SITE, 'Cache-Control': 'no-store' };
  try {
    await work();
    return Response.json({ ok: true }, { headers });
  } catch (e) {
    if (!(e instanceof Stop)) console.error(e);
    const stop = e instanceof Stop ? e : new Stop('failed', 502);
    return Response.json({ error: stop.code }, { status: stop.status, headers });
  }
}

/** What the form sent, if it came from our own page. */
export async function read(request: Request, env: Env, most: number): Promise<Record<string, unknown>> {
  if (request.headers.get('Origin') !== SITE || !env.RESEND_API_KEY) throw new Stop('failed', env.RESEND_API_KEY ? 403 : 503);
  const raw = await request.text();
  if (raw.length > most) throw new Stop('failed', 413);
  try {
    return Object(JSON.parse(raw));
  } catch {
    throw new Stop('failed', 400);
  }
}

export function address(given: unknown) {
  const email = typeof given === 'string' ? given.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@<>",;:\\()[\]]+@[^\s@<>",;:\\()[\]]+\.[a-z\d-]{2,}$/.test(email)) throw new Stop('address', 422);
  return email;
}

export const resend = (env: Env) => async (path: string, body?: unknown, method = body ? 'POST' : 'GET') => {
  const got = await fetch((env.RESEND_API || 'https://api.resend.com') + path, {
    method,
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'User-Agent': 'tripolilabs-website' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (got.status === 429) throw new Stop('busy', 429);
  if (!got.ok) throw new Error(`Resend ${got.status}: ${method} ${path.split('/')[1]} ${(await got.text()).slice(0, 200)}`);
  return got.json() as Promise<any>;
};

/** The emails we sent lately whose subject passes, by how many hours back to look. Resend remembers them, so we don't have to. */
export async function count(ask: ReturnType<typeof resend>, ours: (subject: string) => boolean) {
  const sent = ((await ask('/emails?limit=100')).data as { to: string[]; subject: string; created_at: string }[]).filter((m) => ours(m.subject));
  return (hours: number) => sent.filter((m) => Date.parse(m.created_at.replace(' ', 'T').replace(/\+00$/, 'Z')) > Date.now() - hours * 36e5);
}
