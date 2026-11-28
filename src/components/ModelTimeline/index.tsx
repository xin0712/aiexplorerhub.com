import React from 'react';
import {releasedModels, undatedModels, MODALITY_LABEL} from '@site/src/data/models.mjs';
import styles from './styles.module.css';

type Item = {
  id: string;
  vendor: string;
  modality: 'text' | 'image' | 'video';
  desc: string;
  releasedAt: string;
  dateNote?: string;
  sourceUrl?: string;
  tier: string;
};

/** YYYY-MM-DD → MM-DD；YYYY-MM 保持原样（官方只公布到月的情况） */
function fmt(date: string): string {
  const parts = date.split('-');
  return parts.length >= 3 ? `${parts[1]}-${parts[2]}` : date;
}

export default function ModelTimeline() {
  const items = releasedModels() as Item[];
  const undated = undatedModels() as Item[];

  // 按 YYYY-MM 分组
  const groups = new Map<string, Item[]>();
  for (const m of items) {
    const key = m.releasedAt.slice(0, 7);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(m);
  }

  return (
    <div className={styles.timeline}>
      {items.length === 0 && (
        <div className={styles.emptyBox}>
          <p>
            <strong>时间线暂时是空的。</strong>数据来自{' '}
            <code>src/data/models.mjs</code> 里每条记录的 <code>releasedAt</code> 字段。
          </p>
        </div>
      )}

      {[...groups.entries()].map(([month, list]) => (
        <section key={month} className={styles.monthBlock}>
          <h3 className={styles.month}>{month}</h3>
          <ul className={styles.list}>
            {list.map((m) => (
              <li key={m.id}>
                <span className={styles.date}>{fmt(m.releasedAt)}</span>
                <code className={styles.modelId}>{m.id}</code>
                <span className={styles.tag}>{MODALITY_LABEL[m.modality]}</span>
                <span className={styles.vendor}>{m.vendor}</span>
                <span className={styles.note}>{m.desc}</span>
                {m.dateNote && <span className={styles.dateNote}>· {m.dateNote}</span>}
                {m.sourceUrl && (
                  <a
                    className={styles.source}
                    href={m.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer">
                    出处
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}

      {undated.length > 0 && (
        <section className={styles.undatedBlock}>
          <h3 className={styles.undatedTitle}>待确认发布日期（{undated.length} 个）</h3>
          <p className={styles.undatedHint}>
            以下是「在对比表里、但查不到可靠发布日期」的模型。
            <strong>不是漏了，是查不到</strong>——宁可留空，也不拿一个猜的日期充数。
          </p>
          <ul className={styles.list}>
            {undated.map((m) => (
              <li key={m.id}>
                <span className={styles.date}>待确认</span>
                <code className={styles.modelId}>{m.id}</code>
                <span className={styles.tag}>{MODALITY_LABEL[m.modality]}</span>
                <span className={styles.vendor}>{m.vendor}</span>
                {m.dateNote && <span className={styles.dateNote}>· {m.dateNote}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
