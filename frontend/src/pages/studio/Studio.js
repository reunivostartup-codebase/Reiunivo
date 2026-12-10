import { useCallback, useEffect, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { LogoMark } from '../../components/common/Logo';
import Icon from '../../components/studio/Icon';
import SetupGuide, { GUIDE_SEEN_KEY } from './SetupGuide';
import ProductsTab from './ProductsTab';
import LostFoundTab from './LostFoundTab';
import DesignStudioTab from './DesignStudioTab';
import PrintSetupTab from './PrintSetupTab';
import InventoryTab from './InventoryTab';

export const TABS = [
  ['guide', 'Setup Guide', 'guide'],
  ['products', 'Products', 'products'],
  ['lostfound', 'Lost & Found', 'lostfound'],
  ['design', 'Design Studio', 'design'],
  ['print', 'Print Setup', 'print'],
  ['inventory', 'QR Inventory', 'inventory'],
];

const guideSeen = () => { try { return localStorage.getItem(GUIDE_SEEN_KEY) === '1'; } catch { return false; } };
const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

// Admin QR Print Studio. The tab is part of the URL (?tab=design), so every section can be linked and the Back button works.
export default function Studio() {
  const { user, refreshTags } = useApp();
  const { askLogout } = useOutletContext() ?? {};
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab');
  const tab = TABS.some(([key]) => key === asked) ? asked : guideSeen() ? 'inventory' : 'guide';
  const [selected, setSelected] = useState([]); // QR Inventory selection (record codes)
  const [printCodes, setPrintCodes] = useState([]); // codes sent to Print Setup
  const [lastBatch, setLastBatch] = useState(null); // the batch just generated, for the confirmation banner

  useEffect(() => { refreshTags(); }, [refreshTags]);
  const go = useCallback((key) => setParams({ tab: key }), [setParams]);

  return (
    <div className="studio">
      <aside className="studio-side no-print">
        <div className="studio-brand">
          <LogoMark className="studio-brand-mark" />
          <span><b>reunivo</b><small>Admin · Print Studio</small></span>
        </div>
        <nav className="studio-nav" aria-label="Print Studio">
          {TABS.map(([key, label, icon]) => (
            <button key={key} type="button" className="studio-tab" aria-current={tab === key ? 'page' : undefined} onClick={() => go(key)}>
              <Icon name={icon} /> {label}
            </button>
          ))}
        </nav>
        <button type="button" className="side-help" onClick={() => go('guide')}>
          <span className="side-help-play"><Icon name="play" size={16} /></span>
          <span><b>Need help?</b><small>Watch the setup guide →</small></span>
        </button>
        <span className="side-blobs" aria-hidden="true" />
      </aside>

      <div className="studio-body">
        <div className="studio-top no-print">
          <span className="user-chip">
            <span className="avatar" aria-hidden="true">{initials(user.name)}</span>
            <span><b>{user.name}</b><small>Administrator</small></span>
          </span>
          <button type="button" className="btn btn--ghost" onClick={askLogout}><Icon name="logout" size={18} /> Log out</button>
        </div>
        <section className="studio-main" aria-label={TABS.find(([key]) => key === tab)[1]}>
          {tab === 'guide' && <SetupGuide go={go} />}
          {tab === 'products' && <ProductsTab go={go} onGenerated={(tags) => { setSelected(tags.map((t) => t.code)); setLastBatch(tags); go('inventory'); }} />}
          {tab === 'lostfound' && <LostFoundTab go={go} />}
          {tab === 'design' && <DesignStudioTab go={go} />}
          {tab === 'print' && <PrintSetupTab codes={printCodes} setCodes={setPrintCodes} go={go} />}
          {tab === 'inventory' && (
            <InventoryTab go={go} lastBatch={lastBatch} clearBatch={() => setLastBatch(null)} selected={selected} setSelected={setSelected} onPrint={(codes) => { setPrintCodes(codes); go('print'); }} />
          )}
        </section>
      </div>
    </div>
  );
}
