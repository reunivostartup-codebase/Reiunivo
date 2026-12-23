import { useCallback, useEffect, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { Button, Card, CodeField, Field, QrScanner, QrTag, StepIndicator, useError, useToast } from '../components/common';
import { ITEM_CATEGORIES } from '../constants/products';
import { ROUTES } from '../constants/routes';
import { NOTE_MAX, anyCode, cleanCodeInput, isShortCode, isValidCode, normalize, normalizeAny, printedCode } from '../utils/qr';
import { getTagApi, resolveShortApi, shortCodeForApi } from '../services/apiCalls';
import { MOCKS_ON } from '../services/mockMode';
import AlertsSetup from '../push/AlertsSetup';

// Labels of the three steps (owner.scanQr.steps in the JSON).
const STEPS = ['scan', 'describe', 'done'];
// A scanned tag goes in the address bar: ?s=K7M2QXP (its short link), or ?code=RV-000000001 for a tag the backend
// has no short code for. Opening that address (or coming back to it after logging in) goes straight to activation.
const SHORT_PARAM = 's';
const CODE_PARAM = 'code';

// Diagram: /scanQR → scan a new tag → registration successful (closes this view).
export default function ScanQR() {
  const { t } = useTranslation();
  const { activate } = useApp();
  const toast = useToast();
  const showError = useError();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [step, setStep] = useState(0);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [tag, setTag] = useState(null); // the tag returned by the API
  const [item, setItem] = useState({ name: '', category: 'Keys', note: '' });
  // Scan alerts are mandatory: the Activate button stays off until this phone has allowed notifications ("on").
  // Only the local mock API (no push server, so always "unsupported") is let through, so the flow can be tried locally.
  const [alerts, setAlerts] = useState('checking');
  const alertsMissing = alerts !== 'on' && !(MOCKS_ON && alerts === 'unsupported');

  // Look the code up through the API. A missing or already-used tag, or a failed call, opens the error popup.
  const lookUp = useCallback(async (value) => {
    const known = isShortCode(value) || isValidCode(value);
    // Local mock runs accept any code (the mock always answers 200), so every input can be tested.
    if (!known && !(MOCKS_ON && value)) return setError(t('owner.scanQr.invalidCode'));
    try {
      const recordCode = !known ? anyCode(value) : isShortCode(value) ? (await resolveShortApi(normalizeAny(value))).code : normalize(value);
      const { tag: found } = await getTagApi(recordCode);
      if (found.status === 'inactive') return showError('TAG_INACTIVE');
      if (found.status !== 'unassigned') return showError('TAG_ALREADY_LINKED');
      // An admin may have set the item already: start from it, the owner can rename it.
      if (found.assignment && ITEM_CATEGORIES[found.assignment.item]) setItem((it) => ({ ...it, category: found.assignment.item }));
      setTag(found);
      setStep(1);
    } catch (err) {
      showError(err);
    }
  }, [showError, t]);

  const check = (e) => {
    e.preventDefault();
    lookUp(code);
  };

  // A scan follows the QR's link: an old QR (RV-000000001) is swapped for its short code first, then the short link
  // goes in the address bar. The effect below does the lookup.
  const onScan = async (scanned) => {
    setError('');
    let next = isShortCode(scanned) ? { [SHORT_PARAM]: cleanCodeInput(scanned) } : null;
    if (!next) {
      try {
        const { shortCode } = await shortCodeForApi(normalize(scanned));
        if (isShortCode(shortCode)) next = { [SHORT_PARAM]: cleanCodeInput(shortCode) };
      } catch { /* no short code for it (or an older backend): use the tag code itself */ }
    }
    next ??= { [CODE_PARAM]: normalize(scanned) };
    const value = Object.values(next)[0];
    // The same tag scanned again (e.g. after an error popup): the address doesn't change, so look it up here.
    if (value === fromUrl) {
      setCode(cleanCodeInput(value));
      return lookUp(value);
    }
    setParams(next, { replace: true });
  };

  // The tag in the address bar (from a scan, or a link opened directly) is looked up at once, so the owner lands on
  // the activation step without pressing Continue. Each address is looked up once.
  const fromUrl = params.get(SHORT_PARAM) ?? params.get(CODE_PARAM) ?? '';
  const lookedUp = useRef('');
  useEffect(() => {
    if (!fromUrl || lookedUp.current === fromUrl) return;
    lookedUp.current = fromUrl;
    setCode(cleanCodeInput(fromUrl));
    setError('');
    lookUp(fromUrl);
  }, [fromUrl, lookUp]);

  const save = async (e) => {
    e.preventDefault();
    try {
      await activate(tag.code, item);
      setStep(2);
    } catch (err) {
      showError(err);
    }
  };

  return (
    <section className="narrow">
      <p className="eyebrow">{t('owner.scanQr.eyebrow')}</p>
      <h1>{t('owner.scanQr.title')}</h1>
      <StepIndicator steps={STEPS.map((s) => t(`owner.scanQr.steps.${s}`))} current={step} />

      {step === 0 && (
        <Card as="form" className="stack" onSubmit={check} noValidate>
          <QrScanner onCode={onScan} />
          <CodeField value={code} error={error} hint={t('owner.scanQr.codeHint')}
            onChange={(v) => { setCode(v); setError(''); }} />
          <Button type="submit" block>{t('owner.scanQr.continue')}</Button>
        </Card>
      )}

      {step === 1 && (
        <Card as="form" className="stack" onSubmit={save}>
          <div className="split">
            <QrTag tag={tag} width={110} />
            <p className="muted"><Trans i18nKey="owner.scanQr.found" values={{ code: printedCode(tag) }} components={{ b: <b /> }} /></p>
          </div>
          <Field label={t('owner.scanQr.nameLabel')} placeholder={t('owner.scanQr.namePlaceholder')} value={item.name} onChange={(e) => setItem({ ...item, name: e.target.value })} required />
          <Field as="select" label={t('owner.scanQr.categoryLabel')} value={item.category} onChange={(e) => setItem({ ...item, category: e.target.value })}>
            {Object.entries(ITEM_CATEGORIES).map(([k, icon]) => <option key={k} value={k}>{icon} {k}</option>)}
          </Field>
          <Field as="textarea" rows={6} maxLength={NOTE_MAX} label={t('owner.scanQr.noteLabel')} placeholder={t('owner.scanQr.notePlaceholder')}
            value={item.note} onChange={(e) => setItem({ ...item, note: e.target.value })} hint={t('owner.scanQr.noteHint', { length: item.note.length, max: NOTE_MAX })} />
          <AlertsSetup onState={setAlerts} required />
          <div className="row-btns">
            <Button variant="ghost" onClick={() => setStep(0)}>{t('owner.scanQr.back')}</Button>
            <Button type="submit" disabled={alertsMissing} title={alertsMissing ? t('owner.scanQr.alertsFirst') : undefined}>{t('owner.scanQr.activate')}</Button>
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card className="stack center">
          <span className="big-check" aria-hidden="true">✓</span>
          <h2>{t('owner.scanQr.successTitle')}</h2>
          <p className="muted"><Trans i18nKey="owner.scanQr.success" values={{ name: item.name, code: printedCode(tag) }} components={{ b: <b /> }} /></p>
          <div className="row-btns">
            <Button variant="ghost" onClick={() => { setStep(0); setCode(''); setItem({ name: '', category: 'Keys', note: '' }); lookedUp.current = ''; setParams({}, { replace: true }); }}>{t('owner.scanQr.activateAnother')}</Button>
            <Button onClick={() => { toast(t('owner.scanQr.activated')); navigate(ROUTES.MY_TAGS); }}>{t('owner.scanQr.goToMyTags')}</Button>
          </div>
        </Card>
      )}
    </section>
  );
}
