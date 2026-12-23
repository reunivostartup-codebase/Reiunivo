import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Card, CodeField, QrScanner } from '../../components/common';
import { ROUTES, foundPath } from '../../constants/routes';
import { anyCode, isShortCode, isValidCode, normalize, normalizeAny, scanPath } from '../../utils/qr';
import { MOCKS_ON } from '../../services/mockMode';

// Where a typed code leads: short codes go through /s/ so the backend can resolve them.
const pathFor = (code) => (isShortCode(code) ? `${ROUTES.SHORT}/${normalizeAny(code).slice(3)}` : foundPath(normalize(code)));

// The finder's "scan or type the code" page, shown when the URL has no code.
export default function EnterCode() {
  const { t } = useTranslation();
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const lookUp = (e) => {
    e.preventDefault();
    const known = isShortCode(value) || isValidCode(value);
    // Local mock runs accept any code (the mock always answers 200), so every input can be tested.
    if (!known && !(MOCKS_ON && value)) return setError(t('finder.enterCode.invalidCode'));
    navigate(known ? pathFor(value) : foundPath(anyCode(value)));
  };
  return (
    <section className="narrow">
      <p className="eyebrow">{t('finder.enterCode.eyebrow')}</p>
      <h1>{t('finder.enterCode.title')}</h1>
      <p className="lede">{t('finder.enterCode.lede')}</p>
      <Card as="form" className="stack" onSubmit={lookUp} noValidate>
        {/* A scan follows the QR's own link (through the short URL) and lands straight in that tag's chat. */}
        <QrScanner onCode={(code) => navigate(scanPath(code))} />
        <p className="center muted small">{t('finder.enterCode.orType')}</p>
        <CodeField value={value} error={error} onChange={(v) => { setValue(v); setError(''); }} />
        <Button type="submit" block>{t('finder.enterCode.lookUp')}</Button>
      </Card>
    </section>
  );
}
