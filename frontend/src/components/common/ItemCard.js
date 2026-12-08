import { Link } from 'react-router-dom';
import { tagPath } from '../../constants/routes';
import { categoryIcon, shortSizeLabel } from '../../constants/products';
import { printedCode } from '../../utils/qr';

export default function ItemCard({ tag }) {
  const last = tag.events[0];
  return (
    <Link to={tagPath(tag.code)} className="card item-card">
      <span className="item-icon" aria-hidden="true">{categoryIcon(tag.item.category)}</span>
      <span className="item-body">
        <strong>{tag.item.name}</strong>
        <small>{printedCode(tag)} · {tag.item.category}</small>
      </span>
      {last ? <span className="pulse-dot" title="Recently scanned">Scanned</span> : <span className="badge">{shortSizeLabel(tag.size)}</span>}
    </Link>
  );
}
