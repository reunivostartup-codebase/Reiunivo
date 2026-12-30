import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../../context/AppContext';
import { faceGeometry, facesOf } from '../../../constants/products';
import { SHEETS } from '../../../constants/studioDefaults';
import { autoArrange } from '../../../utils/artwork';

export const MAX_COPIES = 20; // most copies of each code per job

// The print job for the chosen codes and sheet settings `cfg`:
// - lines: one per product size, { size, tags }, with copiesOf(size) copies of each tag;
// - items: every face to cut out ({ id, w, h, tag }), and byId to look them up;
// - page: the sheet in mm, turned for landscape; layout: where items go once Auto Arrange is pressed (else null);
// - twoSided: whether any product needs a back side.
// It also sets the browser's print page size to the sheet.
export default function usePrintJob(codes, cfg) {
  const { codes: all } = useApp();
  const [copies, setCopies] = useState({}); // copies per code, per line (size key)
  const [arranged, setArranged] = useState(false);
  const copiesOf = (size) => copies[size] ?? 1;
  const setCopiesOf = (size, value) => setCopies({ ...copies, [size]: Math.max(1, Math.min(MAX_COPIES, Math.floor(Number(value) || 1))) });

  const tags = all.filter((t) => codes.includes(t.code));
  const lines = useMemo(() => {
    const map = new Map();
    for (const t of tags) map.set(t.size, [...(map.get(t.size) ?? []), t]);
    return [...map.entries()].map(([size, list]) => ({ size, tags: list }));
  }, [tags]);

  const sheet = cfg.sheet === 'Custom' ? { w: cfg.customW || 210, h: cfg.customH || 297 } : (SHEETS[cfg.sheet] ?? SHEETS.A4);
  const page = cfg.orientation === 'landscape' ? { w: sheet.h, h: sheet.w } : { w: sheet.w, h: sheet.h };

  const items = useMemo(() => lines.flatMap((l) => {
    const g = faceGeometry(l.size);
    const n = copies[l.size] ?? 1;
    return l.tags.flatMap((t) => Array.from({ length: n }, (_, i) => ({ id: `${t.code}#${i}`, w: g.w, h: g.h, tag: t })));
  }), [lines, copies]);
  const byId = Object.fromEntries(items.map((it) => [it.id, it]));
  const layout = useMemo(() => (arranged ? autoArrange(items, page, cfg) : null), [arranged, items, page.w, page.h, cfg]); // eslint-disable-line react-hooks/exhaustive-deps
  const twoSided = lines.some((l) => facesOf(l.size).length === 2);

  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `@page { size: ${page.w}mm ${page.h}mm; margin: 0; }`;
    document.head.appendChild(style);
    return () => style.remove();
  }, [page.w, page.h]);

  return { lines, items, byId, page, layout, twoSided, copiesOf, setCopiesOf, arrange: () => setArranged(true) };
}
