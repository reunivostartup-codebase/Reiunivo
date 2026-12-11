// A white rounded panel. `as` picks the element (e.g. as="form"); other props pass straight through.
export default function Card({ as: Tag = 'div', className = '', ...props }) {
  return <Tag className={`card ${className}`.trim()} {...props} />;
}
