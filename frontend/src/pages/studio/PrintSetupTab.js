import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Button, EmptyState, Field, NumberSlider, useError, useToast } from '../../components/common';
import TagArt from '../../components/studio/TagArt';
import Icon from '../../components/studio/Icon';
import ProductIcon from '../../components/studio/ProductIcon';
import StudioHeader from '../../components/studio/StudioHeader';
import useSettings from '../../hooks/useSettings';
import { PRODUCTS, designKey, faceGeometry, parseSize, shortSizeLabel, sizeLabel } from '../../constants/products';
import { SHEETS } from '../../constants/studioDefaults';
import { autoArrange, checkFace, mirrorForBack, resolveElements } from '../../utils/artwork';

const PREVIEW_PX_PER_MM = 1.6;

// Mixed print jobs: lines per product size, sheet settings, Auto Arrange, and a front/back preview with cut lines.
export default function PrintSetupTab({ codes, setCodes, go }) {
  const { codes: all } = useApp();
  const toast = useToast();
  const showError = useError();
  const { value: savedPrint, save } = useSettings('print');
  const { value: design } = useSettings('design');
  const { value: lostFound } = useSettings('lostfound');
  const [cfg, setCfg] = useState(savedPrint);
  const [copies, setCopies] = useState({}); // copies per code, per line (size key)
  const [arranged, setArranged] = useState(false);
  const [showMargin, setShowMargin] = useState(true);
  useEffect(() => setCfg(savedPrint), [savedPrint]);

  const tags = all.filter((t) => codes.includes(t.code));
  const lines = useMemo(() => {
    const map = new Map();
    for (const t of tags) map.set(t.size, [...(map.get(t.size) ?? []), t]);
    return [...map.entries()].map(([size, list]) => ({ size, tags: list }));
  }, [tags]);

  const sheet = SHEETS[cfg.sheet] ?? SHEETS.A4;
  const page = cfg.orientation === 'landscape' ? { w: sheet.h, h: sheet.w } : { w: sheet.w, h: sheet.h };

  const items = useMemo(() => lines.flatMap((l) => {
    const g = faceGeometry(l.size);
    const n = copies[l.size] ?? 1;
    return l.tags.flatMap((t) => Array.from({ length: n }, (_, i) => ({ id: `${t.code}#${i}`, w: g.w, h: g.h, tag: t })));
  }), [lines, copies]);
  const byId = Object.fromEntries(items.map((it) => [it.id, it]));
  const layout = useMemo(() => (arranged ? autoArrange(items, page, cfg) : null), [arranged, items, page.w, page.h, cfg]); // eslint-disable-line react-hooks/exhaustive-deps
  const twoSided = lines.some((l) => PRODUCTS[parseSize(l.size).product].faces.length === 2);

  const artWarnings = [...new Set(lines.flatMap((l) => PRODUCTS[parseSize(l.size).product].faces.flatMap((face) =>
    checkFace(l.size, face, resolveElements(l.size, face, design[designKey(l.size)]?.[face]), lostFound.alertMessage)
      .map((w) => `${sizeLabel(l.size)}, ${face}: ${w}`))))];

  const setNum = (key) => (n) => setCfg({ ...cfg, [key]: n });
  const persist = async () => {
    try { await save(cfg); toast('Print settings saved as the default.'); } catch (err) { showError(err, { onRetry: persist }); }
  };

  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `@page { size: ${page.w}mm ${page.h}mm; margin: 0; }`;
    document.head.appendChild(style);
    return () => style.remove();
  }, [page.w, page.h]);

  if (!codes.length) {
    return (
      <div className="stack">
        <StudioHeader icon="print" tone="lavender" title="Print Setup" sub="Arrange, configure and prepare your mixed products for printing." step="print" go={go} />
        <EmptyState icon="🖨️" title="Nothing selected to print" action={<Button onClick={() => go('inventory')}>Open QR Inventory</Button>}>
          Select codes in QR Inventory and press Print. Stickers, bag tags and keychains can share one job.
        </EmptyState>
      </div>
    );
  }

  const sheets = layout ? layout.pages.length : 0;
  const pages = sheets * (twoSided ? 2 : 1);

  return (
    <div className="stack">
      <div className="no-print">
        <StudioHeader icon="print" tone="lavender" title="Print Setup" sub="Arrange, configure and prepare your mixed products for printing." step="print" go={go}>
          <Button variant="ghost" onClick={persist}>Save as default</Button>
          <Button variant="gold" onClick={() => setArranged(true)}>Auto Arrange Selected Items</Button>
        </StudioHeader>
      </div>

      <div className="job-bar no-print">
        <span className="job-cell"><Icon name="layers" size={26} /><span><b>{lines.length > 1 ? 'Mixed Print Job' : 'Print Job'}</b><small className="muted">{lines.map((l) => PRODUCTS[parseSize(l.size).product].label).filter((v, i, a) => a.indexOf(v) === i).join(' + ')}</small></span></span>
        <span className="job-cell"><Icon name="inventory" size={24} /><span><b>{items.length}</b><small className="muted">Total items</small></span></span>
        <span className="job-cell"><Icon name="print" size={24} /><span><b>{layout ? sheets : '—'}</b><small className="muted">{sheets === 1 ? 'Sheet' : 'Sheets'}{twoSided ? ' (double-sided)' : ''}</small></span></span>
        <span className="job-cell"><Icon name="guide" size={24} /><span><b>{cfg.sheet}</b><small className="muted">{Math.round(page.w)} x {Math.round(page.h)} mm</small></span></span>
        <Button variant="ghost" onClick={() => go('inventory')}>Change selection</Button>
      </div>

      <div className="print-grid">
        <div className="stack no-print">
          <section className="card stack" aria-label="Selected products">
            <h2 className="h3">Selected Products</h2>
            <ul className="job-lines">
              {lines.map((l) => {
                const lp = parseSize(l.size);
                return (
                  <li key={l.size}>
                    <ProductIcon product={lp.product} shape={lp.shape} size={34} />
                    <span className="job-line-name"><b>{sizeLabel(l.size)}</b><small className="muted">{l.tags.length} codes · {l.tags.length * (copies[l.size] ?? 1)} items</small></span>
                    <label className="copies">Copies
                      <input className="qty-input" type="number" min={1} max={20} value={copies[l.size] ?? 1} aria-label={`Copies of each ${sizeLabel(l.size)}`}
                        onChange={(e) => setCopies({ ...copies, [l.size]: Math.max(1, Math.min(20, Math.floor(Number(e.target.value) || 1))) })} />
                    </label>
                    <button type="button" className="link-btn" onClick={() => setCodes(codes.filter((c) => !l.tags.some((t) => t.code === c)))} aria-label={`Remove ${sizeLabel(l.size)}`}>✕</button>
                  </li>
                );
              })}
            </ul>
            <p className="small"><b>{items.length}</b> items in this job</p>
          </section>
          <section className="card stack" aria-label="Layout and spacing">
            <h2 className="h3">Layout &amp; Spacing</h2>
            <Field as="select" label="Sheet size" value={cfg.sheet} onChange={(e) => setCfg({ ...cfg, sheet: e.target.value })}>
              {Object.entries(SHEETS).map(([k, sh]) => <option key={k} value={k}>{sh.label}</option>)}
            </Field>
            <fieldset className="chips">
              <legend>Orientation</legend>
              {['portrait', 'landscape'].map((o) => (
                <label key={o} className={`chip ${cfg.orientation === o ? 'on' : ''}`}>
                  <input type="radio" name="orientation" value={o} checked={cfg.orientation === o} onChange={() => setCfg({ ...cfg, orientation: o })} /> {o[0].toUpperCase() + o.slice(1)}
                </label>
              ))}
            </fieldset>
            <NumberSlider label="Page margin" min={0} max={30} step={0.5} value={cfg.margin} onChange={setNum('margin')} hint="Most office printers can't print within 5 mm of the edge." />
            <NumberSlider label="Sticker gap" min={0} max={20} step={0.5} value={cfg.gap} onChange={setNum('gap')} />
            <NumberSlider label="Bleed" min={0} max={5} step={0.5} value={cfg.bleed} onChange={setNum('bleed')} hint="Extra room around each cut line, if your printer needs it." />
          </section>
        </div>

        <section className="card stack print-preview" aria-label="Print preview">
          <div className="split split--between no-print">
            <h2 className="h3">Print Preview</h2>
            {layout && layout.pages.length > 0 && (
              <Button variant="gold" onClick={() => window.print()}>Print {pages} {pages === 1 ? 'page' : 'pages'}</Button>
            )}
          </div>
          <div role="status" aria-live="polite" className="stack no-print">
            {!layout && <p className="muted">Press Auto Arrange Selected Items to place everything on sheets.</p>}
            {layout?.tooBig.length > 0 && <p className="warn">⚠️ {layout.tooBig.length} {layout.tooBig.length === 1 ? 'item is' : 'items are'} larger than the printable area of this sheet and can't be placed. Use a bigger sheet or smaller margins.</p>}
            {layout && layout.pages.length > 1 && <p className="warn">⚠️ Not all selected items fit on one sheet. This job needs {layout.pages.length} sheets{twoSided ? ', each printed on both sides' : ''}.</p>}
            {layout && layout.pages.length === 1 && !layout.tooBig.length && <p className="ok">✓ All {items.length} items fit on one sheet.</p>}
            {artWarnings.map((w) => <p key={w} className="warn">⚠️ {w}</p>)}
            {layout && twoSided && <p className="muted small">Print double-sided, flipping on the long edge, so each back lands behind its front.</p>}
          </div>
          {layout && layout.pages.length > 0 && (
            <div className="sheets print-area">
              {layout.pages.map((p, i) => (
                <div key={i} className="sheet-pair">
                  <Sheet page={page} cfg={cfg} showMargin={showMargin} placed={p} byId={byId} side="front" label={`Sheet ${i + 1} · front`} design={design} lostFound={lostFound} />
                  {twoSided && (
                    <Sheet page={page} cfg={cfg} showMargin={showMargin} placed={mirrorForBack(p, page.w)} byId={byId} side="back" label={`Sheet ${i + 1} · back`} design={design} lostFound={lostFound} />
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="stack no-print">
          <section className="card stack" aria-label="Print settings">
            <h2 className="h3">Print Settings</h2>
            <label className="switch-row">Show cut lines
              <span className="switch"><input type="checkbox" role="switch" checked={cfg.cutLines} onChange={(e) => setCfg({ ...cfg, cutLines: e.target.checked })} /><span aria-hidden="true" /></span>
            </label>
            <label className="switch-row">Show page margin
              <span className="switch"><input type="checkbox" role="switch" checked={showMargin} onChange={(e) => setShowMargin(e.target.checked)} /><span aria-hidden="true" /></span>
            </label>
          </section>
          <section className="card stack" aria-label="Layout summary">
            <h2 className="h3">Layout Summary</h2>
            <dl className="facts">
              {lines.map((l) => (
                <div key={l.size} className="fact-row"><dt>{shortSizeLabel(l.size)}</dt><dd>{l.tags.length * (copies[l.size] ?? 1)}</dd></div>
              ))}
              <div className="fact-row total"><dt>Total items</dt><dd>{items.length}</dd></div>
              <div className="fact-row total"><dt>Sheet pages</dt><dd>{layout ? pages : '—'}</dd></div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}

// One side of one sheet, at real size when printed.
function Sheet({ page, cfg, showMargin, placed, byId, side, label, design, lostFound }) {
  return (
    <figure className="sheet-fig">
      <svg className="print-sheet" viewBox={`0 0 ${page.w} ${page.h}`} width={page.w * PREVIEW_PX_PER_MM} role="img" aria-label={label}
        style={{ '--print-w': `${page.w}mm`, '--print-h': `${page.h}mm` }}>
        <rect width={page.w} height={page.h} fill="#fff" stroke="#E8DCE4" strokeWidth={0.5} />
        {showMargin && <rect className="no-print-svg" x={cfg.margin} y={cfg.margin} width={page.w - cfg.margin * 2} height={page.h - cfg.margin * 2}
          fill="none" stroke="#40C4C4" strokeWidth={0.3} strokeDasharray="2 1.5" />}
        {placed.map((p) => {
          const it = byId[p.id];
          const faces = PRODUCTS[parseSize(it.tag.size).product].faces;
          const face = side === 'front' ? faces[0] : faces[1];
          if (!face) return null;
          return (
            <g key={p.id}>
              {cfg.bleed > 0 && <rect x={p.x - cfg.bleed} y={p.y - cfg.bleed} width={p.w + cfg.bleed * 2} height={p.h + cfg.bleed * 2} fill="none" stroke="#FFE4E0" strokeWidth={0.3} />}
              <TagArt asGroup x={p.x} y={p.y} tag={it.tag} sizeKey={it.tag.size} face={face} showCut={cfg.cutLines}
                saved={design[designKey(it.tag.size)]?.[face]} lostFound={lostFound} />
            </g>
          );
        })}
      </svg>
      <figcaption className="muted small no-print">{label} · {placed.length} items{side === 'back' ? ' · mirrored for duplex' : ''}</figcaption>
    </figure>
  );
}
