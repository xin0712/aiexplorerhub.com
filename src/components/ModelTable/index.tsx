import React, {useMemo, useState} from 'react';
import {MODELS, VENDORS} from '@site/src/data/models.mjs';
import styles from './styles.module.css';

type Modality = 'text' | 'image' | 'video';
type Region = 'cn' | 'global';
type SortKey = 'tier' | 'price' | 'vendor' | 'id';

type Model = {
  id: string;
  name: string;
  vendor: string;
  modality: Modality;
  tier: string;
  tierRank: number;
  priceText: string;
  priceRank: number;
  desc: string;
  releasedAt: string;
  status: string;
};

type VendorInfo = {region: Region; platform: string};

type Props = {
  /** 只显示这个模态的模型 */
  modality: Modality;
  /** 可选：只看国内(cn) 或 海外(global) */
  region?: Region;
};

const REGION_LABEL: Record<Region, string> = {cn: '国内', global: '海外'};

/** 表头：点一下切换排序 */
function Th({
  label,
  active,
  asc,
  onClick,
  align,
}: {
  label: string;
  active: boolean;
  asc: boolean;
  onClick: () => void;
  align?: 'left' | 'right';
}) {
  return (
    <th style={{textAlign: align ?? 'left', whiteSpace: 'nowrap'}}>
      <button
        type="button"
        className={styles.sortBtn}
        onClick={onClick}
        title="点击排序"
        aria-label={`按${label}排序`}>
        {label}
        <span className={styles.arrow} style={{opacity: active ? 1 : 0.25}}>
          {active ? (asc ? '↑' : '↓') : '↕'}
        </span>
      </button>
    </th>
  );
}

export default function ModelTable({modality, region}: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('tier');
  const [asc, setAsc] = useState(true);

  const rows = useMemo(() => {
    const all = MODELS as Model[];
    const list = all.filter(
      (m) => m.modality === modality && (!region || (VENDORS as Record<string, VendorInfo>)[m.vendor]?.region === region),
    );

    const cmp = (a: Model, b: Model): number => {
      switch (sortKey) {
        case 'tier':
          return a.tierRank - b.tierRank; // 1 = 最好，升序即从好到差
        case 'price':
          return a.priceRank - b.priceRank; // 1 = 最便宜
        case 'vendor':
          return a.vendor.localeCompare(b.vendor, 'zh');
        case 'id':
        default:
          return a.id.localeCompare(b.id);
      }
    };

    // asc ? cmp(a,b) : cmp(b,a) —— 降序是 cmp(b,a)，不是 -cmp(b,a)：
    // 比较函数反对称时 -cmp(b,a) 恰好等于 cmp(a,b)，写错就永远排不出降序。
    return [...list].sort((a, b) => (asc ? cmp(a, b) : cmp(b, a)));
  }, [modality, region, sortKey, asc]);

  const toggle = (key: SortKey) => {
    if (key === sortKey) {
      setAsc((v) => !v);
    } else {
      setSortKey(key);
      // 质量/价格都是「1 最好/最便宜」，所以切换过来默认升序；厂商和 ID 用字母序也升序
      setAsc(true);
    }
  };

  if (rows.length === 0) {
    return <p className={styles.empty}>暂无数据。</p>;
  }

  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <Th label="模型 ID" active={sortKey === 'id'} asc={asc} onClick={() => toggle('id')} />
            <Th label="厂商" active={sortKey === 'vendor'} asc={asc} onClick={() => toggle('vendor')} />
            <th>地区</th>
            <Th label="质量档" active={sortKey === 'tier'} asc={asc} onClick={() => toggle('tier')} />
            <Th label="价格" active={sortKey === 'price'} asc={asc} onClick={() => toggle('price')} />
            <th>说明</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => {
            const v = (VENDORS as Record<string, VendorInfo>)[m.vendor];
            return (
              <tr key={m.id}>
                <td>
                  <code>{m.id}</code>
                </td>
                <td>{m.vendor}</td>
                <td className={styles.region}>{v ? REGION_LABEL[v.region] : '—'}</td>
                <td>{m.tier}</td>
                <td className={styles.price}>{m.priceText}</td>
                <td className={styles.desc}>{m.desc}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className={styles.hint}>
        共 {rows.length} 个模型 · 点表头可切换排序（<strong>质量档</strong>从高到低、
        <strong>价格</strong>从低到高）
      </p>
    </div>
  );
}
