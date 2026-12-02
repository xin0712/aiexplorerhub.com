import {XMLParser} from 'fast-xml-parser';
export const shanghaiDate = (date = new Date()) => new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit'}).format(date);
const text = value => typeof value === 'string' ? value : String(value?.['#text'] || '');
export const clean = value => text(value).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
export function parseFeed(body, source) {
  if (source.kind === 'github') return JSON.parse(body).map(item => ({
    title: clean(item.name || item.tag_name || item.commit?.message),
    url: item.html_url,
    publishedAt: item.published_at || item.commit?.committer?.date,
    excerpt: clean(item.body || item.commit?.message).slice(0, 5000),
  }));
  const parsed = new XMLParser({ignoreAttributes:false}).parse(body);
  const entries = parsed.rss?.channel?.item || parsed.feed?.entry || [];
  return (Array.isArray(entries) ? entries : [entries]).map(item => ({
    title: clean(item.title),
    url: typeof item.link === 'string' ? item.link : (Array.isArray(item.link) ? item.link.find(link => !link['@_rel'] || link['@_rel'] === 'alternate') : item.link)?.['@_href'],
    publishedAt: item.pubDate || item.published || item.updated,
    excerpt: clean(item['content:encoded'] || item.description || item.summary || item.content).slice(0, 5000),
  }));
}
export function validateIssue(issue, candidates, date) {
  if (issue.date !== date || typeof issue.title !== 'string' || !issue.title.trim()) throw new Error('期刊日期或标题无效');
  if (!Array.isArray(issue.items) || issue.items.length < 1 || issue.items.length > 8) throw new Error('条目数量必须为 1–8');
  const seen = new Set();
  issue.items = issue.items.map(item => {
    const source = candidates.find(candidate => candidate.url === item.url);
    if (!source || seen.has(item.url)) throw new Error('来源不在采集结果内或重复');
    if (!['模型动态','Agent 与工具','实际应用'].includes(item.category)) throw new Error('分类无效');
    for (const field of ['title','summary','whyItMatters']) if (typeof item[field] !== 'string' || !item[field].trim() || item[field].length > 1200) throw new Error(`字段无效: ${field}`);
    seen.add(item.url);
    return {...item, source:source.source, publishedAt:source.publishedAt};
  });
  return issue;
}
