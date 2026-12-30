/**
 * Someone wants to help pay for a sharper picture (eye.tripolilabs.com/#sharper).
 *
 * { email, text, lang }  goes to our inbox as an email. Pressing Reply there writes to them.
 *
 * Nothing is stored here.
 */
import { address, answer, count, read, resend, Stop, type Env } from '../lib/eye.ts';

const INBOX = 'hello@tripolilabs.com';
const SUBJECT = 'Help pay for a sharper picture';
/** In a day. More is not people, and the alerts need the rest of the day's 100 emails. */
const MOST = 20;

export const onRequestPost = ({ request, env }: { request: Request; env: Env }) =>
  answer(async () => {
    const data = await read(request, env, 9000);
    const email = address(data.email);
    const text = typeof data.text === 'string' ? data.text.trim().slice(0, 3000) : '';
    if (!text) throw new Stop('failed', 422);
    // a field that people don't see: whoever fills it in is a machine, and is told that all went well
    if (data.website) return;

    const ask = resend(env);
    const since = await count(ask, (subject) => subject === SUBJECT);
    if (since(24).length >= MOST) throw new Stop('busy', 429);
    await ask('/emails', {
      from: 'Eye in orbit <alerts@send.tripolilabs.com>', to: [INBOX], reply_to: email, subject: SUBJECT,
      text: `${text}\n\n--\nFrom ${email}, on the ${data.lang === 'ar' ? 'Arabic' : 'English'} page. Reply to this email to answer them.`,
    });
  });
