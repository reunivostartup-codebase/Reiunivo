// The top of a page: small eyebrow line, the h1, an intro (children) and an optional button on the right.
export default function PageHeader({ eyebrow, title, children, action }) {
  return (
    <header className="page-header">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {children && <p className="lede">{children}</p>}
      </div>
      {action}
    </header>
  );
}
