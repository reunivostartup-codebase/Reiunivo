import TagArt from '../studio/TagArt';
import useSettings from '../../hooks/useSettings';
import { PRODUCTS, designKey, parseSize, sizeLabel } from '../../constants/products';

// The tag's QR face as it is printed: black-and-white QR with the 10-character code under it.
export default function QrTag({ tag, width = 180 }) {
  const { value: design } = useSettings('design');
  const faces = PRODUCTS[parseSize(tag.size).product].faces;
  const face = faces.includes('back') ? 'back' : 'front';
  return (
    <figure className="qr-tag-art">
      <TagArt tag={tag} sizeKey={tag.size} face={face} saved={design[designKey(tag.size)]?.[face]} width={width} />
      <figcaption className="muted small">{sizeLabel(tag.size)}</figcaption>
    </figure>
  );
}
