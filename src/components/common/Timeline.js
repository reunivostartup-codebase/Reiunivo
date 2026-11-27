import { formatDate } from '../../utils/qr';

export default function Timeline({ events }) {
  return (
    <ol className="timeline">
      {events.map((e, i) => (
        <li key={i} className={`timeline-${e.type}`}>
          <strong>{e.type === 'message' ? `${e.finder || 'A finder'} sent a message` : 'Tag scanned'}</strong>
          <small>{formatDate(e.at, true)}{e.place && ` · ${e.place}`}</small>
          {e.text && <blockquote>“{e.text}”</blockquote>}
        </li>
      ))}
    </ol>
  );
}
