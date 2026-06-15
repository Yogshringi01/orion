const styles = {
  fieldset: {
    margin: 0,
    padding: '1rem',
    border: '1px solid #CBD5E1',
    borderRadius: '0.75rem',
    display: 'grid',
    gap: '0.75rem'
  },
  legend: {
    padding: '0 0.25rem',
    fontSize: '1rem',
    fontWeight: 600,
    color: '#0F172A'
  },
  required: {
    marginLeft: '0.35rem',
    fontSize: '0.875rem',
    color: '#475569'
  },
  optionList: {
    display: 'grid',
    gap: '0.625rem'
  },
  optionLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.625rem',
    color: '#1E293B',
    cursor: 'pointer'
  },
  radio: {
    margin: 0
  }
};

export default function RecallQuestion({
  id,
  question,
  options,
  value,
  onChange,
  required = false
}) {
  return (
    <fieldset style={styles.fieldset}>
      <legend style={styles.legend}>
        {question}
        {required ? <span style={styles.required}>(Required)</span> : null}
      </legend>

      <div style={styles.optionList}>
        {options.map(option => {
          const optionId = `${id}-${option.value}`;

          return (
            <label key={option.value} htmlFor={optionId} style={styles.optionLabel}>
              <input
                id={optionId}
                type="radio"
                name={id}
                value={option.value}
                checked={value === option.value}
                onChange={() => onChange(option.value)}
                required={required}
                style={styles.radio}
              />
              <span>{option.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
