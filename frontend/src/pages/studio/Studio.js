import { useCallback, useEffect, useRef, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useApp } from '../../context/AppContext';
import { LogoMark } from '../../components/common/Logo';
import Icon from '../../components/studio/Icon';
import ViewSwitch from '../../components/layout/ViewSwitch';
import SetupGuide, { GUIDE_SEEN_KEY } from './SetupGuide';
import ProductsTab from './ProductsTab';
import LostFoundTab from './LostFoundTab';
import DesignStudioTab from './DesignStudioTab';
import PrintSetupTab from './PrintSetupTab';
import InventoryTab from './InventoryTab';
import TeamTab from './team/TeamTab';

// The studio's sections. Each key is the ?tab= value, the studio.tabs text and the icon name.
// Team is the super admin's own section.
const TABS = ['guide', 'products', 'lostfound', 'design', 'print', 'inventory'];
const tabsFor = (user) => (user.superAdmin ? [...TABS, 'team'] : TABS);

// Whether this browser has finished or skipped the setup guide.
const guideSeen = () => { try { return localStorage.getItem(GUIDE_SEEN_KEY) === '1'; } catch { return false; } };
// "Asha Rao" -> "AR", for the avatar.
const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

// Admin QR Print Studio. The section is part of the URL (?tab=design), so every section can be linked and Back works.
export default function Studio() {
  const { t } = useTranslation();
  const { user, refreshTags, refreshUser } = useApp();
  const { askLogout } = useOutletContext() ?? {};
  const [params, setParams] = useSearchParams();
  const tabs = tabsFor(user);
  const asked = params.get('tab');
  const tab = tabs.includes(asked) ? asked : guideSeen() ? 'inventory' : 'guide';
  const [selected, setSelected] = useState([]); // QR Inventory selection (record codes)
  const [printCodes, setPrintCodes] = useState([]); // codes sent to Print Setup
  const [lastBatch, setLastBatch] = useState(null); // the batch just generated, for the confirmation banner

  // Fresh tags, and fresh access (the super admin may have switched QR generation on or off).
  useEffect(() => { refreshTags(); refreshUser(); }, [refreshTags, refreshUser]);
  // On phones and tablets the tabs are one scrolling row: bring the open one into view.
  const navRef = useRef(null);
  useEffect(() => {
    navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }, [tab]);
  const go = useCallback((key) => setParams({ tab: key }), [setParams]);

  return (
    <div className="studio">
      <aside className="studio-side no-print">
        <div className="studio-brand">
          <LogoMark className="studio-brand-mark" />
          <span><b>{t('studio.brand')}</b><small>{t('studio.shell.brandSub')}</small></span>
        </div>
        <nav ref={navRef} className="studio-nav" aria-label={t('studio.shell.nav')}>
          {tabs.map((key) => (
            <button key={key} type="button" className="studio-tab" aria-current={tab === key ? 'page' : undefined} onClick={() => go(key)}>
              <Icon name={key} /> {t(`studio.tabs.${key}`)}
            </button>
          ))}
        </nav>
      </aside>

      <div className="studio-body">
        <div className="studio-top no-print">
          <ViewSwitch on />
          <span className="user-chip">
            <span className="avatar" aria-hidden="true">{initials(user.name)}</span>
            <span className="user-chip-text"><b>{user.name}</b><small>{user.superAdmin ? t('studio.shell.superAdmin') : t('studio.shell.administrator')}</small></span>
          </span>
          <button type="button" className="btn btn--ghost nav-logout" onClick={askLogout} aria-label={t('studio.shell.logOut')}>
            <Icon name="logout" size={18} /><span className="nav-logout-label">{t('studio.shell.logOut')}</span>
          </button>
        </div>
        <section key={tab} className="studio-main" aria-label={t(`studio.tabs.${tab}`)}>  {/* key: each section plays its entrance */}
          {tab === 'guide' && <SetupGuide go={go} />}
          {tab === 'products' && <ProductsTab go={go} onGenerated={(tags) => { setSelected(tags.map((t) => t.code)); setLastBatch(tags); go('inventory'); }} />}
          {tab === 'lostfound' && <LostFoundTab go={go} />}
          {tab === 'design' && <DesignStudioTab go={go} />}
          {tab === 'print' && <PrintSetupTab codes={printCodes} setCodes={setPrintCodes} go={go} />}
          {tab === 'inventory' && (
            <InventoryTab go={go} lastBatch={lastBatch} clearBatch={() => setLastBatch(null)} selected={selected} setSelected={setSelected} onPrint={(codes) => { setPrintCodes(codes); go('print'); }} />
          )}
          {tab === 'team' && <TeamTab />}
        </section>
      </div>
    </div>
  );
}
