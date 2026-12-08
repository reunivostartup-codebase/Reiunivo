import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useToast } from '../common';
import { tagPath } from '../../constants/routes';
import { formatDate } from '../../utils/qr';

const POLL_MS = 20000;
const seenKey = (userId) => `rv-alerts-seen-${userId}`;
const describe = (a) => (a.type === 'message'
  ? `${a.finder || 'A finder'} found your ${a.item} and sent a message`
  : `Someone just scanned the tag on your ${a.item}`);

export const browserAlerts = () => ('Notification' in window ? Notification.permission : 'unsupported');

// Owner alerts: while logged in, new scans and found-item reports show here, as a toast, and as a browser notification
// when the owner allowed them. Without browser permission (or support) the in-app list still works.
export default function AlertsBell() {
  const { user, pollTags } = useApp();
  const toast = useToast();
  const [alerts, setAlerts] = useState([]);
  const [open, setOpen] = useState(false);
  const [permission, setPermission] = useState(browserAlerts);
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
      if (browserAlerts() === 'granted') {
        try { new Notification('Reunivo', { body: describe(fresh[0]), tag: fresh[0].id }); } catch { /* some browsers only allow it from a service worker */ }
      }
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
  const allow = useCallback(async () => {
    try { setPermission(await Notification.requestPermission()); } catch { setPermission(browserAlerts()); }
  }, []);

  return (
    <div className="bell" ref={wrap}>
      <button type="button" className="btn btn--ghost bell-btn" aria-expanded={open} onClick={toggle}
        aria-label={unread ? `Alerts, ${unread} new` : 'Alerts'}>
        🔔{unread > 0 && <span className="bell-count" aria-hidden="true">{unread}</span>}
      </button>
      {open && (
        <div className="bell-panel" role="dialog" aria-label="Alerts">
          <b>Alerts</b>
          {alerts.length === 0
            ? <p className="muted small">No new scans. We'll tell you here when someone scans or reports one of your items.</p>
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
          {permission === 'default' && (
            <div className="stack">
              <p className="muted small">Turn on browser alerts to hear about a scan even when this tab is in the background. We only use them for your tags.</p>
              <button type="button" className="btn btn--gold" onClick={allow}>Turn on browser alerts</button>
            </div>
          )}
          {permission === 'denied' && <p className="muted small">Browser alerts are blocked in your browser settings. Alerts still appear here while Reunivo is open.</p>}
          {permission === 'unsupported' && <p className="muted small">This browser can't show alerts outside the page. They still appear here while Reunivo is open.</p>}
        </div>
      )}
    </div>
  );
}
