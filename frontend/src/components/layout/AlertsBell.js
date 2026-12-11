import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useToast } from '../common';
import { tagPath } from '../../constants/routes';
import { formatDate } from '../../utils/qr';
import AlertsSetup from '../../push/AlertsSetup';
import i18n from '../../i18n';
import { useTranslation } from 'react-i18next';

const POLL_MS = 20000;
const seenKey = (userId) => `rv-alerts-seen-${userId}`;
// texts: app.alertsBell.*
const describe = (a) => (a.type === 'message'
  ? i18n.t('app.alertsBell.message', { finder: a.finder || i18n.t('app.alertsBell.aFinder'), item: a.item })
  : i18n.t('app.alertsBell.scan', { item: a.item }));

// Owner alerts in the app: new scans and found-item reports show here and as a toast while Reunivo is open.
// Alerts on the phone itself (even when closed) are Web Push, set up with AlertsSetup in the panel.
export default function AlertsBell() {
  const { user, pollTags } = useApp();
  const toast = useToast();
  const { t } = useTranslation();
  const [alerts, setAlerts] = useState([]);
  const [open, setOpen] = useState(false);
  const unread = alerts.filter((a) => !a.read).length;
  const wrap = useRef(null);

  useEffect(() => {
    let last;
    try { last = Number(localStorage.getItem(seenKey(user.id))) || Date.now(); localStorage.setItem(seenKey(user.id), String(last)); } catch { last = Date.now(); }
    const check = async () => {
      const tags = await pollTags();
      if (!tags) return;
      const fresh = tags.filter((t) => t.ownerId === user.id && t.item)
        .flatMap((t) => t.events.filter((e) => new Date(e.at).getTime() > last).map((e) => ({ ...e, code: t.code, item: t.item.name, id: `${t.code}-${e.at}-${e.type}` })))
        .sort((a, b) => new Date(b.at) - new Date(a.at));
      if (!fresh.length) return;
      last = new Date(fresh[0].at).getTime();
      try { localStorage.setItem(seenKey(user.id), String(last)); } catch { /* alerts may repeat after a reload */ }
      setAlerts((all) => [...fresh, ...all].slice(0, 20));
      toast(describe(fresh[0]));
    };
    const timer = setInterval(check, POLL_MS);
    return () => clearInterval(timer);
  }, [user.id, pollTags, toast]);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const toggle = () => { setOpen(!open); if (!open) setAlerts((all) => all.map((a) => ({ ...a, read: true }))); };

  return (
    <div className="bell" ref={wrap}>
      <button type="button" className="btn btn--ghost bell-btn" aria-expanded={open} onClick={toggle}
        aria-label={unread ? t('app.alertsBell.unread', { count: unread }) : t('app.alertsBell.title')}>
        🔔{unread > 0 && <span className="bell-count" aria-hidden="true">{unread}</span>}
      </button>
      {open && (
        <div className="bell-panel" role="dialog" aria-label={t('app.alertsBell.title')}>
          <b>{t('app.alertsBell.title')}</b>
          {alerts.length === 0
            ? <p className="muted small">{t('app.alertsBell.empty')}</p>
            : (
              <ul>
                {alerts.map((a) => (
                  <li key={a.id}>
                    <Link to={tagPath(a.code)} onClick={() => setOpen(false)}>{describe(a)}</Link>
                    <small className="muted">{formatDate(a.at, true)}{a.place ? ` · ${a.place}` : ''}</small>
                  </li>
                ))}
              </ul>
            )}
          <AlertsSetup />
        </div>
      )}
    </div>
  );
}
