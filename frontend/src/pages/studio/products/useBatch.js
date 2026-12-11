import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PRODUCTS, sizeKey } from '../../../constants/products';

export const MAX_BATCH = 500; // most codes one batch may generate

// The batch being put together on the Products tab: one line { size, qty } per product size.
// add() checks the quantity and the batch limit; a problem goes to `error` instead.
export default function useBatch() {
  const { t } = useTranslation();
  const [lines, setLines] = useState([]);
  const [error, setError] = useState('');
  const total = lines.reduce((n, l) => n + l.qty, 0);

  const add = (product, { size, shape, qty }) => {
    const n = Number(qty);
    if (!Number.isInteger(n) || n < 1) return setError(t('studio.products.wholeNumber', { product: PRODUCTS[product].label }));
    if (total + n > MAX_BATCH) return setError(t('studio.products.batchLimitLeft', { max: MAX_BATCH, left: MAX_BATCH - total }));
    setError('');
    const key = sizeKey(product, size, shape);
    setLines((all) => (all.some((l) => l.size === key)
      ? all.map((l) => (l.size === key ? { ...l, qty: l.qty + n } : l))
      : [...all, { size: key, qty: n }]));
  };

  // Typed quantities are kept between 1 and MAX_BATCH.
  const setQty = (key, value) => {
    const n = Math.max(1, Math.min(MAX_BATCH, Math.floor(Number(value) || 1)));
    setLines((all) => all.map((l) => (l.size === key ? { ...l, qty: n } : l)));
  };

  const remove = (key) => setLines((all) => all.filter((l) => l.size !== key));
  const clear = () => setLines([]);

  return { lines, total, error, setError, add, setQty, remove, clear };
}
