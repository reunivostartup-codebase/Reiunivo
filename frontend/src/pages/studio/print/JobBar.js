import { useTranslation } from 'react-i18next';
import { Button } from '../../../components/common';
import Icon from '../../../components/studio/Icon';
import { PRODUCTS, parseSize } from '../../../constants/products';

// The strip above Print Setup: which products, how many items, how many sheets, and the paper size.
export default function JobBar({ job, sheet, onChangeSelection }) {
  const { t } = useTranslation();
  const { lines, items, layout, page, twoSided } = job;
  const sheets = layout ? layout.pages.length : 0;
  const products = [...new Set(lines.map((l) => PRODUCTS[parseSize(l.size).product].label))].join(' + ');
  return (
    <div className="job-bar no-print">
      <span className="job-cell"><Icon name="layers" size={26} /><span><b>{lines.length > 1 ? t('studio.print.mixedJob') : t('studio.print.job')}</b><small className="muted">{products}</small></span></span>
      <span className="job-cell"><Icon name="inventory" size={24} /><span><b>{items.length}</b><small className="muted">{t('studio.print.totalItems')}</small></span></span>
      <span className="job-cell"><Icon name="print" size={24} /><span><b>{layout ? sheets : '—'}</b><small className="muted">{t(twoSided ? 'studio.print.sheetsDuplex' : 'studio.print.sheets', { count: sheets })}</small></span></span>
      <span className="job-cell"><Icon name="guide" size={24} /><span><b>{sheet}</b><small className="muted">{t('studio.print.pageSize', { w: Math.round(page.w), h: Math.round(page.h) })}</small></span></span>
      <Button variant="ghost" onClick={onChangeSelection}>{t('studio.print.changeSelection')}</Button>
    </div>
  );
}
