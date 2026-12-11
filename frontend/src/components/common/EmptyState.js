// A friendly "nothing here" block: big icon, title, short text and an optional button.
export default function EmptyState({ icon = '🏷️', title, children, action }) {
  return (
    <div className="empty">
      <span className="empty-icon" aria-hidden="true">{icon}</span>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
