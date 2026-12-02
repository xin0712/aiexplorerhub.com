import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFeed, shanghaiDate, validateIssue} from './lib.mjs';
test('北京时间跨日', () => assert.equal(shanghaiDate(new Date('2026-12-01T23:17:00Z')), '2026-12-02'));
test('RSS 提取原始链接并清理 HTML', () => {
  const items = parseFeed('<rss><channel><item><title>更新</title><link>https://example.com/news</link><pubDate>Wed, 02 Dec 2026 00:00:00 GMT</pubDate><description><![CDATA[<p>新功能</p>]]></description></item></channel></rss>', {kind:'rss'});
  assert.equal(items[0].excerpt, '新功能');
  assert.equal(items[0].url,'https://example.com/news');
});
test('拒绝模型编造的链接与重复事件', () => {
  const item = {title:'更新', summary:'摘要', whyItMatters:'用途', category:'模型动态', url:'https://example.com/news'};
  const issue = {date:'2026-12-02', title:'今日消息', items:[item]};
  assert.throws(()=>validateIssue(issue, [], issue.date));
  const sources = [{...item, source:'官方', publishedAt:'2026-12-02T00:00:00Z'}];
  assert.throws(()=>validateIssue({...issue,items:[item,item]},sources,issue.date));
  assert.equal(validateIssue(issue,sources,issue.date).items[0].source,'官方');
});
