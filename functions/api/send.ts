import forms, { LIMIT, OPEN, type Kind } from '../../src/i18n/forms';
import { COMMUNITY, github, INBOX, ORG, type Env } from '../lib/github';

const LABEL: Record<Kind, string> = { propose: 'proposal', ask: 'question', report: 'problem', offer: 'spot', help: 'volunteer' };
/** More than this in an hour is not people. */
const MOST = 30;

/** Other people's words must not notify anyone, load a picture, or act as HTML. */
const plain = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/@/g, '@\u200b').replace(/!\[/g, '!\\[');
/** Titles are never read as HTML or Markdown. */
const heading = (s: string) => s.replace(/@/g, '@\u200b').replace(/\s+/g, ' ');
const line = (s: string) => plain(s).replace(/\s+/g, ' ').replace(/([*_`[\]#~|\\])/g, '\\$1');

export async function onRequestPost({ request, env, waitUntil }: { request: Request; env: Env; waitUntil(p: Promise<unknown>): void }) {
  const here = new URL(request.url).origin;
  const script = request.headers.get('Accept')?.includes('application/json');
  let lang: 'en' | 'ar' = 'en';

  const go = (path: string) => {
    const to = `${lang === 'ar' ? '/ar' : ''}/${path}`;
    return script ? Response.json({ to }) : new Response(null, { status: 303, headers: { Location: to } });
  };
  const stop = (error: keyof typeof forms.en.errors, status: number) => {
    if (script) return Response.json({ error }, { status });
    // without JavaScript the browser's own back button brings the text back
    const text = forms[lang].errors[error];
    return new Response(`<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>TripoliLabs</title><body style="font:1.25rem/1.5 system-ui;max-width:30em;margin:20vh auto;padding:0 1.5rem"><p>${text}</p>`, {
      status,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  };

  const origin = request.headers.get('Origin');
  if (origin && origin !== here) return stop('failed', 403);
  if (Number(request.headers.get('Content-Length')) > 100_000) return stop('long', 413);
  const data = await request.formData().catch(() => null);
  if (!data) return stop('failed', 400);
  const value = (name: string) => {
    const v = data.get(name);
    return typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim() : '';
  };

  if (value('lang') === 'ar') lang = 'ar';
  const kind = value('kind') as Kind;
  if (!Object.hasOwn(LABEL, kind)) return stop('failed', 400);
  const open = OPEN.includes(kind);
  const { fields } = forms[lang][kind];
  const name = value('name');
  const contact = value('contact');
  const task = value('task');

  if (fields.some((f) => f.needed && !value(f.name)) || (!open && !(name && contact))) return stop('missing', 422);
  if ([...fields.map((f) => [value(f.name), f.rows ? LIMIT.text : LIMIT.line] as const), [name, LIMIT.line] as const, [contact, LIMIT.line] as const].some(([v, most]) => v.length > most)) return stop('long', 422);
  if (kind === 'help' && !/^[\w.-]{1,100}\/\d{1,7}$/.test(task)) return stop('failed', 400);
  // a field that people don't see: whoever fills it in is a machine, and is told that all went well
  if (value('website')) return go('sent/');

  try {
    const { get, issue, board } = github(env);
    const hour = Date.now() - 3_600_000;
    const recent = await Promise.all([COMMUNITY, INBOX].map((repo) => get(`/repos/${ORG}/${repo}/issues?state=all&sort=created&per_page=${MOST}`)));
    if (recent.some((list) => list.filter((i: any) => i.user?.type === 'Bot' && Date.parse(i.created_at) > hour).length >= MOST)) return stop('busy', 429);

    const answers = fields
      .filter((f) => value(f.name) && !(open && f.name === 'title'))
      .map((f) => `**${f.label}**\n\n${plain(value(f.name))}`);
    const reach = `**Name:** ${line(name) || 'not given'}\n**Contact:** ${line(contact)}`;

    if (open) {
      const from = `<sub>${name ? `**${line(name)}** · ` : ''}${forms[lang].through} [tripolilabs.com](https://tripolilabs.com)</sub>`;
      const made = await issue(COMMUNITY, heading(value('title')), [...answers, from].join('\n\n'), [LABEL[kind]]);
      if (contact) {
        // the message itself has arrived, so a problem here must not make anyone send it twice
        const keep = () => issue(INBOX, `Contact for ${COMMUNITY}#${made.number}`, `${ORG}/${COMMUNITY}#${made.number}\n\n${reach}`, ['contact']);
        await keep().catch(keep).catch((e) => console.error('contact lost', made.number, e));
      }
      waitUntil(board([made]));
      return go(`thread/?at=${COMMUNITY}/${made.number}&new=1`);
    }

    const title = kind === 'offer' ? `A spot in ${value('area')}` : `Wants to help with ${task.replace('/', '#')}`;
    const about = kind === 'help' ? [`https://github.com/${ORG}/${task.replace('/', '/issues/')}`] : [];
    const made = await issue(INBOX, heading(title), [...about, ...answers, reach].join('\n\n'), [LABEL[kind]]);
    waitUntil(board([made]));
    return go('sent/');
  } catch (e) {
    console.error(e);
    return stop('failed', 502);
  }
}
