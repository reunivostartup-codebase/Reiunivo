import { Link } from 'react-router-dom';

// One button for links and actions. variant: primary | gold | ghost | danger
export default function Button({ to, variant = 'primary', block, className = '', ...props }) {
  const cls = `btn btn--${variant}${block ? ' btn--block' : ''} ${className}`.trim();
  return to ? <Link to={to} className={cls} {...props} /> : <button type="button" className={cls} {...props} />;
}
