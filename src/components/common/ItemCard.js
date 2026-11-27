import { Link } from 'react-router-dom';
import { tagPath } from '../../constants/routes';
import { categories } from '../../data/mock';
import Badge from './Badge';

export default function ItemCard({ tag }) {
  const last = tag.events[0];
  return (
    <Link to={tagPath(tag.code)} className="card item-card">
      <span className="item-icon" aria-hidden="true">{categories[tag.item.category] ?? '📦'}</span>
      <span className="item-body">
        <strong>{tag.item.name}</strong>
        <small>{tag.code} · {tag.item.category}</small>
      </span>
      {last ? <span className="pulse-dot" title="Recently scanned">Scanned</span> : <Badge value={tag.size} />}
    </Link>
  );
}
