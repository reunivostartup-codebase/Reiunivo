import i18n from '../../i18n';

// Time labels for chat. All local time, Indian English formats. Words: app.chat.today / app.chat.yesterday.
const DAY_MS = 86400000;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** 12:45 pm */
export const chatTime = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

/** Today | Yesterday | 3 Dec | 3 Dec 2025 */
export function dayLabel(iso, now = new Date()) {
  const d = new Date(iso);
  const days = Math.round((startOfDay(now) - startOfDay(d)) / DAY_MS);
  if (days === 0) return i18n.t('app.chat.today');
  if (days === 1) return i18n.t('app.chat.yesterday');
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(d.getFullYear() !== now.getFullYear() && { year: 'numeric' }) });
}

/** For a conversation list: the time today, "Yesterday", or the date. */
export const shortWhen = (iso, now = new Date()) => (dayLabel(iso, now) === i18n.t('app.chat.today') ? chatTime(iso) : dayLabel(iso, now));
