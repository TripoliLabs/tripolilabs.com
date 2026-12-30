/** The open tasks, one conversation, and sending a form without losing what was typed. */
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s);
const lang = document.documentElement.lang;
const make = (tag: string, text = '', kind = '') => {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = kind;
  return el;
};
const load = async (path: string) => {
  const answer = await fetch(path);
  const data = await answer.json();
  if (!answer.ok) throw data.error;
  return data;
};

const list = $('#tasks');
if (list) {
  const words = JSON.parse(list.dataset.words!);
  const say = (text: string) => list.replaceChildren(make('li', text, 'state'));
  load('/api/tasks').then((tasks) => {
    if (!tasks.length) return say(words.none);
    list.replaceChildren(...tasks.map((t: any) => {
      const item = make('li');
      item.dir = 'ltr'; // the titles are in English
      const link = make('a') as HTMLAnchorElement;
      link.href = `${list.dataset.thread}?at=${t.repo}/${t.number}`;
      link.lang = 'en';
      link.append(make('strong', t.title), make('span', [t.repo === 'atrigrid' ? 'Atrigrid' : t.repo, ...t.labels.filter((l: string) => l !== 'good first issue' && l !== 'enhancement')].join(' · ')));
      item.append(link);
      if (t.start || t.taken) item.append(make('em', t.taken ? words.taken : words.start));
      return item;
    }));
  }).catch(() => say(words.failed));
}

const thread = $('#thread');
if (thread) {
  const words = JSON.parse(thread.dataset.words!);
  const query = new URLSearchParams(location.search);
  const at = query.get('at') || '';
  const ours = at.startsWith('community/');
  const swap = $<HTMLAnchorElement>('#swap')!;
  swap.search = `?at=${at}`;
  if (query.has('new')) {
    $('#received')!.hidden = false;
    // the link to keep doesn't say thank you every time
    history.replaceState(null, '', `?at=${at}`);
  }
  const when = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-LB-u-nu-latn' : 'en-GB', { dateStyle: 'long' });
  const entry = (e: any) => {
    const box = make('article');
    const text = make('div', '', 'words');
    text.dir = 'auto';
    text.innerHTML = e.html; // GitHub has cleaned it
    text.querySelectorAll<HTMLElement>('p, li, h1, h2, h3, h4').forEach((el) => (el.dir = 'auto'));
    box.append(make('p', `${e.by || words.site} · ${when.format(new Date(e.date))}`, 'by'), text);
    return box;
  };
  load(`/api/thread?at=${encodeURIComponent(at)}`).then((t) => {
    $('#title')!.textContent = t.title;
    document.title = `${t.title} · TripoliLabs`;
    const github = make('a', words.github, 'link') as HTMLAnchorElement;
    github.href = t.url;
    const foot = make('p', '', 'state');
    if (t.closed) foot.append(`${words.closed} · `);
    else if (ours && !t.comments.length) foot.append(`${words.quiet} `);
    foot.append(github);
    thread.replaceChildren(...[t, ...t.comments].map(entry), foot);
    if (!ours && !t.closed) {
      $('#help')!.hidden = false;
      $<HTMLInputElement>('[name=task]')!.value = at;
    }
  }).catch((e) => thread.replaceChildren(make('p', e === 'missing' ? words.missing : words.failed, 'state')));
}

for (const form of document.querySelectorAll<HTMLFormElement>('.form')) {
  const button = form.querySelector('button')!;
  const wrong = form.querySelector('.wrong')!;
  const label = button.textContent;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = form.dataset.sending!;
    wrong.textContent = '';
    try {
      const answer = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      const { to, error } = await answer.json();
      if (!to) throw error;
      location.href = to;
    } catch (error) {
      const words = JSON.parse(form.dataset.errors!);
      wrong.textContent = words[String(error)] || words.failed;
      button.disabled = false;
      button.textContent = label;
    }
  });
  // coming back to this page with the back button
  addEventListener('pageshow', () => {
    button.disabled = false;
    button.textContent = label;
  });
}
