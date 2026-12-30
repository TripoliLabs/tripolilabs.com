import { COMMUNITY, github, ORG, shared, type Env } from '../lib/github';

/** The open tasks of every public project, the ones that are good to start with first. */
export const onRequestGet = (context: { request: Request; env: Env; waitUntil(p: Promise<unknown>): void }) =>
  shared(context, 'tasks', 300, async () => {
    const { get } = github(context.env);
    const repos = (await get(`/orgs/${ORG}/repos?type=public&per_page=100`))
      .filter((r: any) => !r.private && !r.archived && r.has_issues && r.name !== COMMUNITY);
    const lists = await Promise.all(repos.map((r: any) => get(`/repos/${ORG}/${r.name}/issues?state=open&per_page=100`)));
    return lists
      .flatMap((list, i) => list.filter((t: any) => !t.pull_request).map((t: any) => ({
        repo: repos[i].name,
        number: t.number,
        title: t.title,
        labels: t.labels.map((l: any) => l.name),
        taken: t.assignees.length > 0,
        start: t.labels.some((l: any) => l.name === 'good first issue'),
      })))
      .sort((a, b) => Number(b.start) - Number(a.start) || Number(a.taken) - Number(b.taken));
  });
