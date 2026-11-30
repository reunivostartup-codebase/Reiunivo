import { useId } from 'react';

// Labelled input, textarea or select. Pass `as="textarea"` or `as="select"`.
export default function Field({ label, hint, error, as: Tag = 'input', children, ...props }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-invalid={!!error} aria-describedby={hint || error ? `${id}-note` : undefined} {...props}>
        {children}
      </Tag>
      {(error || hint) && <small id={`${id}-note`} className={error ? 'field-error' : ''}>{error || hint}</small>}
    </div>
  );
}
