import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useApp } from '../../context/AppContext';
import { useError, useToast } from '../../components/common';
import StudioHeader from '../../components/studio/StudioHeader';
import { PRODUCTS } from '../../constants/products';
import BatchBar from './products/BatchBar';
import ProductPanel from './products/ProductPanel';
import useBatch, { MAX_BATCH } from './products/useBatch';

// What each product card starts with.
const START = { sticker: { shape: 'square', size: 2, qty: 100 }, bagtag: { shape: 'card', size: 'card', qty: 50 }, keychain: { shape: 'disc', size: 3, qty: 25 } };

// Choose products, sizes and quantities, review the mixed batch, then generate its QR codes.
export default function ProductsTab({ go, onGenerated }) {
  const { t } = useTranslation();
  const { generate, user } = useApp();
  const allowed = user.canGenerate !== false; // the super admin can switch QR generation off per admin
  const toast = useToast();
  const showError = useError();
  const [choices, setChoices] = useState(START);
  const [busy, setBusy] = useState(false);
  const batch = useBatch();

  const choose = (product, patch) => setChoices((c) => ({ ...c, [product]: { ...c[product], ...patch } }));

  const run = async () => {
    if (batch.total > MAX_BATCH) return batch.setError(t('studio.products.batchLimit', { max: MAX_BATCH }));
    setBusy(true);
    try {
      const tags = await generate(batch.lines);
      toast(t('studio.products.generated', { n: tags.length }));
      batch.clear();
      onGenerated(tags);
    } catch (err) {
      if (err.status === 401) return; // the login ended: the app is already taking them to the login page
      showError(err, { onRetry: run });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <StudioHeader icon="products" tone="lavender" title={t('studio.products.header.title')} accent={t('studio.products.header.accent')} step="products" go={go}
        sub={t('studio.products.header.sub')} />

      <div className="product-grid">
        {Object.keys(PRODUCTS).map((product) => (
          <ProductPanel key={product} product={product} choice={choices[product]}
            onChange={(patch) => choose(product, patch)} onAdd={() => batch.add(product, choices[product])} />
        ))}
      </div>
      {batch.error && <p className="field-error" role="alert">{batch.error}</p>}

      <BatchBar batch={batch} allowed={allowed} busy={busy} onGenerate={run} />
    </div>
  );
}
