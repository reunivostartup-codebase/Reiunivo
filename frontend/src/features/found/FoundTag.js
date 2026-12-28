import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Field, Modal } from '../../components/common';
import { MessageComposer, MessageList } from '../../components/chat';
import { useApp } from '../../context/AppContext';
import { useChat } from '../../chat/useChat';
import { getFinderId } from '../../chat/chatClient';
import { formatDate } from '../../utils/qr';
import useSettings from '../../hooks/useSettings';
import useFoundTag from './useFoundTag';
import useReportFound from './useReportFound';
import useViewportHeight from './useViewportHeight';
import { loadThread, saveThread } from './savedThread';
import FoundUnavailable from './FoundUnavailable';
import ItemReturned from './ItemReturned';
import ItemArt, { visualOf } from './ItemArt';
import ScanIntro from './ScanIntro';
import ScanHeader from './ScanHeader';
import QuickMessages from './QuickMessages';
import CallSheet from './CallSheet';
import PlaceSheet from './PlaceSheet';
import Brand from './Brand';

// The page a scanned QR opens. Loading, or a code that can't be used, gets a small page of its own.
export default function FoundTag({ code }) {
  const { t } = useTranslation();
  const found = useFoundTag(code);
  if (found === undefined) {
    return <div className="scan scan--plain"><header className="scan-top"><Brand /></header><p className="center muted" role="status">{t('finder.found.loading')}</p></div>;
  }
  if (found?.tag?.status !== 'active') {
    return <div className="scan scan--plain"><header className="scan-top"><Brand /></header><FoundUnavailable inactive={found?.tag?.status === 'inactive'} /></div>;
  }
  return <FinderChatPage {...found} />;
}

const SendIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z" /></svg>
);

// Chat-first finder page: the chat starts loading at once, under the short thank-you intro.
// Top: Call (Masked) and Report Found. Then a compact item strip, the conversation (the owner's automatic messages
// first), one-tap Quick Messages, the composer and a one-line privacy note.
function FinderChatPage({ tag, visual: apiVisual, canCall }) {
  const { t } = useTranslation();
  const { user } = useApp();
  const { value: lf } = useSettings('lostfound');
  const finderId = useMemo(() => getFinderId(), []);
  const visual = visualOf(apiVisual, tag.item.category);
  const { messages, mode, send, add } = useChat({ code: tag.code, role: 'finder', finderId });
  useViewportHeight();

  const [intro, setIntro] = useState(true);
  const endIntro = useCallback(() => setIntro(false), []);
  const [returned, setReturned] = useState(false);
  const [name, setName] = useState(() => loadThread(tag.code)?.name ?? '');
  const [sheet, setSheet] = useState(null); // 'call' | 'name' | null
  const closeSheet = useCallback(() => setSheet(null), []);

  const sendText = useCallback((text) => send({ text, name }), [send, name]);
  const report = useReportFound({ code: tag.code, finderId, name, onSent: add });

  // The owner's automatic messages (Lost & Found settings) appear one by one once the intro has gone.
  const starters = useMemo(() => lf.starters.filter((s) => s.trim()), [lf.starters]);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (intro || shown >= starters.length) return undefined;
    const timer = setTimeout(() => setShown((n) => n + 1), (shown === 0 ? 0.3 : lf.starterDelaySec) * 1000);
    return () => clearTimeout(timer);
  }, [intro, shown, starters.length, lf.starterDelaySec]);
  const openedAt = useMemo(() => new Date().toISOString(), []);
  const all = useMemo(() => {
    const at = messages[0]?.at ?? openedAt; // greetings come before the real conversation
    return [...starters.slice(0, shown).map((text, i) => ({ id: `starter-${i}`, from: 'owner', auto: true, text, at })), ...messages];
  }, [starters, shown, messages, openedAt]);

  if (returned) return <ItemReturned />;

  return (
    <div className="scan" aria-busy={intro}>
      <ScanHeader onCall={() => setSheet('call')} report={report} name={name} onName={() => setSheet('name')} loggedIn={!!user} />

      <div className="scan-item">
        <div className="scan-item-thanks"><span aria-hidden="true">🙏</span><span><strong>{t('finder.scan.thanks')}</strong><small>{t('finder.scan.youFound')}</small></span></div>
        <div className="scan-item-what"><ItemArt visual={visual} className="scan-item-art" /><span><h1 className="scan-item-name">{tag.item.name}</h1><small>{t('finder.found.registered')}</small></span></div>
      </div>
      {tag.lostSince && <p className="scan-alert" role="status">{t('finder.scan.lost', { date: formatDate(tag.lostSince) })}</p>}
      {tag.item.note && (
        <details className="scan-note">
          <summary>{t('finder.scan.ownerNote')}</summary>
          <p>{t('finder.found.ownerNote', { note: tag.item.note })}</p>
        </details>
      )}

      <MessageList className="scan-log" messages={all} me="finder" sentMark empty={t('app.chatPanel.empty')}
        whoOf={(m) => (m.auto ? t('finder.report.starterWho') : t('app.chatPanel.owner'))} />

      {mode !== 'live' && <p className="scan-conn muted small" role="status">{t(`app.chat.${mode}`)}</p>}
      <QuickMessages onSend={sendText} />
      <MessageComposer className="scan-composer" onSend={sendText} placeholder={t('finder.scan.placeholder')} sendContent={<SendIcon />} />
      <p className="scan-privacy"><strong>🔒 {t('finder.scan.privateTitle')}</strong><span>{t('finder.scan.privateText')}</span></p>
      {report.status === 'sent' && (
        <button type="button" className="scan-markreturned" onClick={() => setReturned(true)}>
          {t('finder.scan.markReturned')}
        </button>
      )}

      {intro && <ScanIntro title={lf.thankTitle} itemName={tag.item.name} visual={visual} onDone={endIntro} />}

      <CallSheet open={sheet === 'call'} onClose={closeSheet} code={tag.code} finderId={finderId} canCall={canCall} />
      <PlaceSheet open={report.placeOpen}
        sending={report.status === 'sending'} onSend={report.reportPlace} onClose={report.cancelPlace} />
      <NameSheet open={sheet === 'name'} name={name} onClose={closeSheet}
        onSave={(next) => { setName(next); saveThread(tag.code, next); closeSheet(); }} />
    </div>
  );
}

// "Your first name (optional)": sent with the finder's messages so the owner knows who is writing. Never required.
function NameSheet({ open, name, onSave, onClose }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(name);
  useEffect(() => { if (open) setDraft(name); }, [open, name]);
  return (
    <Modal open={open} title={t('finder.scan.nameTitle')} onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); onSave(draft.trim()); }}>
        <Field label={t('finder.report.nameLabel')} maxLength={40} value={draft} autoComplete="given-name" onChange={(e) => setDraft(e.target.value)} />
        <div className="row-btns">
          <Button variant="ghost" onClick={onClose}>{t('finder.call.cancel')}</Button>
          <Button type="submit">{t('finder.scan.saveName')}</Button>
        </div>
      </form>
    </Modal>
  );
}
