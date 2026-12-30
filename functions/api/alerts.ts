/**
 * Signs people up for the alerts of Eye in orbit (eye.tripolilabs.com).
 *
 * { email, lang }  sends one email with a link, to see that the address is theirs
 * { token }        the link was opened and its button pressed: now they are on the list
 *
 * Nothing is stored here. The link itself holds the address, signed. Resend keeps the list
 * and takes people off it when they leave. The key is the secret RESEND_API_KEY.
 */
interface Env {
  RESEND_API_KEY?: string;
  /** Only for tests. */
  RESEND_API?: string;
}
const SITE = 'https://eye.tripolilabs.com';
const LIST = { en: 'Eye alerts, English', ar: 'Eye alerts, Arabic' };
const DAYS = 2; // how long a link works
/** More than this in an hour is not people, and would use up the day's 100 emails. */
const MOST = 40;
type Lang = keyof typeof LIST;

const WORDS = {
  en: {
    from: 'Eye in orbit', subject: 'Confirm your alerts', title: 'Do you want alerts about Tripoli?',
    text: 'Press the button to confirm. We’ll write when there is brown water in the sea, when a satellite sees what may be a fire, and before heavy rain.',
    button: 'Confirm', other: 'If you didn’t ask for this, ignore this email. You won’t hear from us again.',
  },
  ar: {
    from: 'طرابلس من الفضاء', subject: 'أكّد اشتراكك في التنبيهات', title: 'هل تريد تنبيهات عن طرابلس؟',
    text: 'اضغط على الزر للتأكيد. سنراسلك حين تظهر مياه بنّية في البحر، أو حين يرصد قمر صناعي ما قد يكون حريقًا، وقبل الأمطار الغزيرة.',
    button: 'أؤكّد', other: 'إن لم تطلب هذا، فتجاهل الرسالة ولن نراسلك مجددًا.',
  },
};

class Stop extends Error {
  code: string;
  status: number;
  constructor(code: 'address' | 'busy' | 'old' | 'failed', status: number) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

const bytes = (s: string) => new TextEncoder().encode(s);
const pack = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpack = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const signer = (key: string) => crypto.subtle.importKey('raw', bytes(`alerts:${key}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

async function seal(key: string, email: string, lang: Lang) {
  const body = pack(bytes(JSON.stringify([email, lang, Date.now() + DAYS * 864e5])));
  return `${body}.${pack(new Uint8Array(await crypto.subtle.sign('HMAC', await signer(key), bytes(body))))}`;
}
async function open(key: string, token: string): Promise<[string, Lang]> {
  try {
    const [body, sign] = token.split('.');
    if (await crypto.subtle.verify('HMAC', await signer(key), unpack(sign), bytes(body))) {
      const [email, lang, until] = JSON.parse(new TextDecoder().decode(unpack(body)));
      if (until > Date.now()) return [email, lang];
    }
  } catch { /* not one of ours */ }
  throw new Stop('old', 410);
}

const letter = (lang: Lang, link: string) => {
  const w = WORDS[lang];
  const way = lang === 'ar' ? 'rtl' : 'ltr';
  return `<!doctype html><html lang="${lang}" dir="${way}"><body style="margin:0;background:#fff;color:#0c2231;font:17px/1.6 Arial,sans-serif"><div dir="${way}" style="max-width:600px;margin:0 auto;padding:24px 20px"><h1 style="font-size:26px;line-height:1.3;margin:0 0 12px">${w.title}</h1><p style="margin:0 0 24px">${w.text}</p><p style="margin:0 0 32px"><a href="${link}" style="display:inline-block;padding:12px 24px;border-radius:99px;background:#f08a2c;color:#0c2231;font-weight:bold;text-decoration:none">${w.button}</a></p><p style="font-size:14px;color:#405767;margin:0">${w.other}</p></div></body></html>`;
};

export async function onRequestPost({ request, env }: { request: Request; env: Env }) {
  const headers = { 'Access-Control-Allow-Origin': SITE, 'Cache-Control': 'no-store' };
  const key = env.RESEND_API_KEY;

  async function resend(path: string, body?: unknown, method = body ? 'POST' : 'GET') {
    const answer = await fetch((env.RESEND_API || 'https://api.resend.com') + path, {
      method,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'User-Agent': 'tripolilabs-website' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (answer.status === 429) throw new Stop('busy', 429);
    if (!answer.ok) throw new Error(`Resend ${answer.status}: ${method} ${path.split('/')[1]} ${(await answer.text()).slice(0, 200)}`);
    return answer.json() as Promise<any>;
  }

  try {
    if (request.headers.get('Origin') !== SITE || !key) throw new Stop('failed', key ? 403 : 503);
    const raw = await request.text();
    if (raw.length > 2000) throw new Stop('failed', 413);
    let data: Record<string, unknown>;
    try {
      data = Object(JSON.parse(raw));
    } catch {
      throw new Stop('failed', 400);
    }

    if (typeof data.token === 'string') {
      const [email, lang] = await open(key, data.token);
      const lists = (await resend('/segments?limit=100')).data;
      const { id } = lists.find((s: any) => s.name === LIST[lang]) ?? (await resend('/segments', { name: LIST[lang] }));
      const who = `/contacts/${encodeURIComponent(email)}`;
      // someone who left before may come back, and then the contact is already there
      await resend('/contacts', { email, unsubscribed: false }).catch((e) => {
        if (e instanceof Stop) throw e;
      });
      await resend(who, { unsubscribed: false }, 'PATCH');
      await resend(`${who}/segments/${id}`, {});
      return Response.json({ ok: true }, { headers });
    }

    const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
    const lang: Lang = data.lang === 'ar' ? 'ar' : 'en';
    if (email.length > 254 || !/^[^\s@<>",;:\\()[\]]+@[^\s@<>",;:\\()[\]]+\.[a-z\d-]{2,}$/.test(email)) throw new Stop('address', 422);
    // a field that people don't see: whoever fills it in is a machine, and is told that all went well
    if (data.website) return Response.json({ ok: true }, { headers });

    const sent = (await resend('/emails?limit=100')).data as { to: string[]; subject: string; created_at: string }[];
    // only these emails count, not the alerts themselves
    const ours = sent.filter((m) => Object.values(WORDS).some((w) => w.subject === m.subject));
    const since = (hours: number) => ours.filter((m) => Date.parse(m.created_at.replace(' ', 'T').replace(/\+00$/, 'Z')) > Date.now() - hours * 36e5);
    if (since(1).length >= MOST) throw new Stop('busy', 429);
    // nobody can fill someone else's inbox with these. The answer stays the same, so it tells nothing about who signed up.
    if (since(24).filter((m) => m.to.includes(email)).length < 2) {
      const w = WORDS[lang];
      const link = `${SITE}/${lang === 'ar' ? 'ar/' : ''}?alerts=${await seal(key, email, lang)}#alerts`;
      await resend('/emails', {
        from: `${w.from} <alerts@send.tripolilabs.com>`, to: [email], reply_to: 'hello@tripolilabs.com', subject: w.subject,
        html: letter(lang, link), text: `${w.title}\n\n${w.text}\n\n${link}\n\n${w.other}`,
      });
    }
    return Response.json({ ok: true }, { headers });
  } catch (e) {
    if (!(e instanceof Stop)) console.error(e);
    const stop = e instanceof Stop ? e : new Stop('failed', 502);
    return Response.json({ error: stop.code }, { status: stop.status, headers });
  }
}
