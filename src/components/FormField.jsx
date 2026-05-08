export function FormField({
  label,
  name,
  value,
  onChange,
  placeholder,
  type = 'text',
  required = false,
  help,
  error,
}) {
  const describedBy = error ? `${name}-error` : undefined;

  return (
    <label className={error ? 'field field--invalid' : 'field'}>
      <span className="field__label">{label}</span>
      <input
        className="field__input"
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
      />
      {help ? <span className="field__help">{help}</span> : null}
      {error ? (
        <span id={`${name}-error`} className="field__error" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export function TextAreaField({
  label,
  name,
  value,
  onChange,
  placeholder,
  rows = 4,
  help,
  error,
}) {
  const describedBy = error ? `${name}-error` : undefined;

  return (
    <label className={error ? 'field field--invalid' : 'field'}>
      <span className="field__label">{label}</span>
      <textarea
        className="field__input field__input--textarea"
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        rows={rows}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
      />
      {help ? <span className="field__help">{help}</span> : null}
      {error ? (
        <span id={`${name}-error`} className="field__error" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export function SelectField({ label, name, value, onChange, options, required = false, help, error }) {
  const describedBy = error ? `${name}-error` : undefined;

  return (
    <label className={error ? 'field field--invalid' : 'field'}>
      <span className="field__label">{label}</span>
      <select
        className="field__input"
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {help ? <span className="field__help">{help}</span> : null}
      {error ? (
        <span id={`${name}-error`} className="field__error" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export function CheckboxField({ label, name, checked, onChange, help }) {
  return (
    <label className="checkbox-field">
      <span className="checkbox-field__control">
        <input type="checkbox" name={name} checked={checked} onChange={onChange} />
        <span>{label}</span>
      </span>
      {help ? <span className="field__help">{help}</span> : null}
    </label>
  );
}
