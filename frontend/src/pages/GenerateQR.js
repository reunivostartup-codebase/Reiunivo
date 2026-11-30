import { useEffect, useState } from 'react';
import { tagSizes } from '../data/mock';
import { useApp } from '../context/AppContext';
import { Badge, Button, Card, Field, PageHeader, QrTag, useError, useToast } from '../components/common';

// Admin only: create batches of unassigned codes and print them.
export default function GenerateQR() {
  const { codes, generate, refreshTags } = useApp();
  const toast = useToast();
  const showError = useError();
  const [size, setSize] = useState('small');
  const [count, setCount] = useState(6);
  const [batch, setBatch] = useState([]);
  const stats = { total: codes.length, active: codes.filter((c) => c.status === 'active').length };

  // The admin's list comes from the server, so load it whenever this page opens.
  useEffect(() => { refreshTags(); }, [refreshTags]);

  const submit = async (e) => {
    e.preventDefault();
    const n = Math.min(Math.max(Number(count) || 1, 1), 48);
    try {
      setBatch(await generate(size, n));
    } catch (err) {
      return showError(err, { onRetry: () => submit(e) });
    }
    toast(`${n} tags generated`);
  };

  return (
    <>
      <PageHeader eyebrow="Admin" title="Generate QR tags">
        {stats.total} tags in total · {stats.active} active · {stats.total - stats.active} waiting to be activated
      </PageHeader>
      <div className="detail detail--wide">
        <Card as="form" className="stack no-print" onSubmit={submit} noValidate>
          <h2 className="h3">New batch</h2>
          <fieldset className="sizes">
            <legend>Tag size</legend>
            {Object.entries(tagSizes).map(([key, s]) => (
              <label key={key} className={`size ${size === key ? 'on' : ''}`}>
                <input type="radio" name="size" value={key} checked={size === key} onChange={() => setSize(key)} />
                <b>{s.label}</b><small>{s.hint}</small>
              </label>
            ))}
          </fieldset>
          <Field label="How many?" type="number" min={1} max={48} value={count} onChange={(e) => setCount(e.target.value)} hint="Up to 48 per batch (one printed sheet)." />
          <Button type="submit" block>Generate</Button>
        </Card>
        <Card className="stack">
          <div className="split split--between no-print">
            <h2 className="h3">{batch.length ? `Batch ${batch[0].batch}` : 'Print preview'}</h2>
            {batch.length > 0 && <Button variant="gold" onClick={() => window.print()}>Print sheet</Button>}
          </div>
          {batch.length ? (
            <div className="sheet print-area">
              {batch.map((c) => <QrTag key={c.code} code={c.code} size={c.size} compact />)}
            </div>
          ) : (
            <p className="muted">Generated tags appear here, ready to print.</p>
          )}
        </Card>
      </div>
      <Card className="no-print">
        <h2 className="h3">All tags</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Code</th><th>Size</th><th>Batch</th><th>Status</th></tr></thead>
            <tbody>
              {codes.map((c) => (
                <tr key={c.code}><td className="mono">{c.code}</td><td><Badge value={c.size} /></td><td>{c.batch}</td><td><Badge value={c.status} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
