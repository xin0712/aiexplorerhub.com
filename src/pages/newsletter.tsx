import React from 'react';
import Layout from '@theme/Layout';
import issuesData from '@site/src/data/newsletter/issues.json';
import styles from './newsletter.module.css';

type Item = {title:string; category:string; summary:string; whyItMatters:string; url:string; source:string; publishedAt:string};
type Issue = {date:string; title:string; items:Item[]};
const issues = issuesData as Issue[];

export default function NewsletterPage() {
  const [selected, setSelected] = React.useState(issues[0]?.date || '');
  React.useEffect(() => {
    const date = new URLSearchParams(window.location.search).get('date');
    if (issues.some(issue => issue.date === date)) setSelected(date!);
  }, []);
  const issue = issues.find(entry => entry.date === selected);
  return (
    <Layout title="AI 每日简报" description="精选模型动态、Agent 工具与实际应用，每条消息附原始来源。">
      <main className={`container margin-vert--xl ${styles.page}`}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>AIEXPLORERHUB · NEWSLETTER</p>
          <h1>AI 每日简报</h1>
          <p>关注模型、Agent 与实际应用。读懂今天的变化，找到值得尝试的东西。</p>
          <p className={styles.muted}>每日精选，审核后更新 · 每条消息均附原始来源</p>
        </header>
        {!issue ? (
          <section className={styles.empty}>
            <h2>第一期简报正在准备中</h2>
            <p>我们会从官方公告与项目更新中精选有用的消息，整理好后在这里发布。</p>
          </section>
        ) : (
          <div className={styles.layout}>
            <section aria-label="当期简报">
              <p className={styles.muted}>{issue.date} · {issue.items.length} 条精选</p>
              <h2>{issue.title}</h2>
              {issue.items.map((item,index) => (
                <article className={`${styles.card} ${index === 0 ? styles.featured : ''}`} key={item.url}>
                  <p className={styles.tag}>{index === 0 ? '今日重点 · ' : ''}{item.category}</p>
                  <h3>{item.title}</h3>
                  <p>{item.summary}</p>
                  <p><strong>有什么用：</strong>{item.whyItMatters}</p>
                  <p className={styles.muted}>
                    <a href={item.url} target="_blank" rel="noopener noreferrer">{item.source} ↗</a>
                    {' · '}来源日期 {item.publishedAt.slice(0,10)}
                  </p>
                </article>
              ))}
              <p className={styles.muted}>摘要由 AI 辅助整理并经人工审核，完整信息请阅读原始来源。</p>
            </section>
            <aside className={styles.archive} aria-label="历史归档">
              <h2>历史归档</h2>
              {issues.map(entry => <a key={entry.date} href={`?date=${entry.date}`} aria-current={entry.date === selected ? 'page' : undefined}>{entry.date}<span>{entry.title}</span></a>)}
            </aside>
          </div>
        )}
      </main>
    </Layout>
  );
}
