const labels = { active: 'Active', unassigned: 'Not activated', small: 'Small', large: 'Large' };

export default function Badge({ value, children }) {
  return <span className={`badge badge--${value}`}>{children ?? labels[value] ?? value}</span>;
}
