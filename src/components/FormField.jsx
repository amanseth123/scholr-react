export function FormField({
  label,
  name,
  value,
  onChange,
  placeholder,
  type = 'text',
  required = false,
  help,
}) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <input
        className="field__input"
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
      />
      {help ? <span className="field__help">{help}</span> : null}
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
}) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <textarea
        className="field__input field__input--textarea"
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        rows={rows}
      />
      {help ? <span className="field__help">{help}</span> : null}
    </label>
  );
}

export function SelectField({ label, name, value, onChange, options, required = false, help }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <select className="field__input" name={name} value={value} onChange={onChange} required={required}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {help ? <span className="field__help">{help}</span> : null}
    </label>
  );
}
