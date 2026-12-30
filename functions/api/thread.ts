import { Failed, github, ORG, shared, type Env } from '../lib/github';

const person = (user: any) => (user?.type === 'Bot' ? null : user?.login ?? null);

/** One public issue and its answers: /api/thread?at=community/12. GitHub has already made the HTML safe. */
export const onRequestGet = (context: { request: Request; env: Env; waitUntil(p: Promise<unknown>): void }) =>
{
  const at = new URL(context.request.url).searchParams.get('at') || '';
  return shared(context, `thread/${encodeURIComponent(at.slice(0, 120))}`, 30, async () => {
    const [, repo, number] = at.match(/^([\w.-]{1,100})\/(\d{1,7})$/) || [];
    if (!repo || /^\.+$/.test(repo)) throw new Failed(404, at);
    const { get } = github(context.env);
    // the app can also read the team's private inbox, which must never be shown here
    if ((await get(`/repos/${ORG}/${repo}`)).private !== false) throw new Failed(404, at);
    const path = `/repos/${ORG}/${repo}/issues/${number}`;
    const [issue, comments] = await Promise.all([get(path), get(`${path}/comments?per_page=100`)]);
    if (issue.pull_request) throw new Failed(404, at);
    return {
      title: issue.title,
      html: issue.body_html || '',
      by: person(issue.user),
      date: issue.created_at,
      closed: issue.state === 'closed',
      labels: issue.labels.map((l: any) => l.name),
      url: issue.html_url,
      comments: comments.map((c: any) => ({ html: c.body_html || '', by: person(c.user), date: c.created_at })),
    };
  });
};
