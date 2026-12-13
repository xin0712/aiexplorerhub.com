const token = process.env.GH_TOKEN;
const repository = process.env.GITHUB_REPOSITORY;
const pullNumber = process.env.PR_NUMBER;
if (!token || !repository || !/^\d+$/.test(pullNumber || '')) throw new Error('缺少合并检查所需的 GitHub 环境变量');
const [owner, repo] = repository.split('/');
const api = `https://api.github.com/repos/${owner}/${repo}`;
async function request(path, options = {}) {
  const response = await fetch(`${api}${path}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.body ? {'Content-Type':'application/json'} : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`GitHub API ${response.status} at ${path}: ${data.message || 'request failed'}`);
  return data;
}
async function assertAllowedPull(sha) {
  const pull = await request(`/pulls/${pullNumber}`);
  if (pull.state !== 'open' || pull.draft || pull.base.ref !== 'main' || pull.head.sha !== sha || pull.changed_files !== 1) throw new Error('PR 状态或提交已变化，停止自动合并');
  const files = await request(`/pulls/${pullNumber}/files?per_page=100`);
  if (files.length !== 1 || files[0].filename !== 'src/data/newsletter/issues.json') throw new Error('PR 包含期刊数据以外的改动，停止自动合并');
  return pull;
}
const initial = await request(`/pulls/${pullNumber}`);
if (initial.state !== 'open' || initial.base.ref !== 'main') throw new Error('目标 PR 不是指向 main 的开放 PR');
const expectedSha = initial.head.sha;
const deadline = Date.now() + 20 * 60_000;
let previewReady = false;
while (Date.now() < deadline) {
  await assertAllowedPull(expectedSha);
  const [combined, runs] = await Promise.all([
    request(`/commits/${expectedSha}/status`),
    request(`/commits/${expectedSha}/check-runs?per_page=100`).catch(() => ({check_runs:[]})),
  ]);
  const vercelStatuses = (combined.statuses || []).filter(status => /vercel/i.test(status.context));
  const vercelChecks = (runs.check_runs || []).filter(check => /vercel/i.test(check.name));
  const allVercel = [...vercelStatuses.map(status => status.state), ...vercelChecks.map(check => check.conclusion || check.status)];
  if (allVercel.includes('failure') || allVercel.includes('error') || allVercel.includes('cancelled')) throw new Error('Vercel Preview 检查失败，PR 保持未合并');
  if (allVercel.length && allVercel.every(state => state === 'success')) { previewReady = true; break; }
  console.log('等待 Vercel Preview 成功状态…');
  await new Promise(resolve => setTimeout(resolve, 15_000));
}
if (!previewReady) throw new Error('等待 Vercel Preview 超时，PR 保持未合并');
await assertAllowedPull(expectedSha);
const merged = await request(`/pulls/${pullNumber}/merge`, {
  method:'PUT',
  body:JSON.stringify({merge_method:'squash', sha:expectedSha}),
});
if (!merged.merged) throw new Error(`GitHub 未确认合并：${merged.message || 'unknown error'}`);
console.log(`PR #${pullNumber} 已通过 Vercel Preview 检查并合并。`);
