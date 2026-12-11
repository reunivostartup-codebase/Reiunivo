import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useApp } from '../../context/AppContext';
import { Button, Card, Field, useToast } from '../../components/common';
import useSendLocation from '../../hooks/useSendLocation';
import { fillTemplate } from '../../constants/studioDefaults';
import OwnerStarters from './OwnerStarters';
import WhereFound from './WhereFound';

// The finder's ready-made report to the owner: send it with one tap, edit it, copy or share it.
// onSent(text, name) runs after the message is handed to the API.
export default function ReportForm({ tag, lf, onSent }) {
  const { t } = useTranslation();
  const { addEvent } = useApp();
  const toast = useToast();
  const location = useSendLocation(tag.code);
  const [form, setForm] = useState(() => ({ name: '', text: fillTemplate(lf.finderTemplate, tag.item.name), where: '' }));
  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));

  // Settings can arrive after the page opens: refresh the ready-made text until the finder edits it.
  const edited = useRef(false);
  useEffect(() => { if (!edited.current) set('text')(fillTemplate(lf.finderTemplate, tag.item.name)); }, [lf.finderTemplate, tag.item.name]);

  const send = (e) => {
    e.preventDefault();
    const text = form.text.trim();
    if (!text) return;
    const place = location.status === 'shared' ? location.place : form.where.trim();
    const full = place && !text.includes(place) ? `${text}\n📍 ${place}` : text;
    addEvent(tag.code, { type: 'message', finder: form.name.trim() || 'A finder', text: full, place });
    onSent(full, form.name.trim());
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(form.text); toast(t('finder.report.copied')); } catch { toast(t('finder.report.copyFailed')); }
  };
  const share = async () => {
    try { await navigator.share({ title: t('finder.report.shareTitle', { item: tag.item.name }), text: form.text }); } catch { /* the finder closed the share sheet */ }
  };

  return (
    <Card as="form" className="stack" onSubmit={send}>
      <h2>{t('finder.report.title')}</h2>
      <OwnerStarters starters={lf.starters.filter((s) => s.trim())} delaySec={lf.starterDelaySec} />
      <Field as="textarea" rows={4} label={t('finder.report.messageLabel')} required maxLength={900} value={form.text}
        onChange={(e) => { edited.current = true; set('text')(e.target.value); }} hint={t('finder.report.messageHint')} />
      <Field label={t('finder.report.nameLabel')} value={form.name} onChange={(e) => set('name')(e.target.value)} />
      <WhereFound location={location} where={form.where} onWhere={set('where')} />
      <Button type="submit" variant="gold" block disabled={!form.text.trim()}>{t('finder.report.sendToOwner')}</Button>
      <div className="row-btns">
        <Button variant="ghost" onClick={copy}>{t('finder.report.copy')}</Button>
        {typeof navigator.share === 'function' && <Button variant="ghost" onClick={share}>{t('finder.report.share')}</Button>}
      </div>
      <p className="muted small">{t('finder.report.privacy')}</p>
    </Card>
  );
}
