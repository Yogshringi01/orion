import RecallQuestion from './RecallQuestion';
import {
  TIME_SLOTS,
  formatVisitDate,
  getTimeSlotLabel,
  isValidVisitDate
} from '../utils/poeHelpers';

const CROWD_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' }
];

const LIGHTING_OPTIONS = [
  { value: 'well_lit', label: 'Well-lit' },
  { value: 'dim', label: 'Dim' },
  { value: 'dark', label: 'Dark' }
];

const BUSINESS_OPTIONS = [
  { value: 'yes', label: 'Yes' },
  { value: 'some', label: 'Some' },
  { value: 'no', label: 'No' }
];

const ACTIVITY_OPTIONS = [
  { value: 'normal', label: 'Normal' },
  { value: 'unusual_crowd', label: 'Unusual crowd' },
  { value: 'deserted', label: 'Deserted' },
  { value: 'other', label: 'Other' }
];

const styles = {
  form: {
    display: 'grid',
    gap: '1.5rem'
  },
  section: {
    padding: '1rem',
    border: '1px solid #CBD5E1',
    borderRadius: '0.75rem',
    background: '#FFFFFF',
    display: 'grid',
    gap: '1rem'
  },
  sectionHeader: {
    display: 'grid',
    gap: '0.35rem'
  },
  sectionTitle: {
    margin: 0,
    fontSize: '1.125rem',
    fontWeight: 700,
    color: '#0F172A'
  },
  sectionDescription: {
    margin: 0,
    color: '#475569',
    fontSize: '0.95rem'
  },
  visitGrid: {
    display: 'grid',
    gap: '1rem',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))'
  },
  field: {
    display: 'grid',
    gap: '0.5rem'
  },
  label: {
    fontWeight: 600,
    color: '#1E293B'
  },
  input: {
    width: '100%',
    padding: '0.75rem 0.875rem',
    border: '1px solid #CBD5E1',
    borderRadius: '0.625rem',
    fontSize: '1rem',
    color: '#0F172A',
    background: '#FFFFFF',
    boxSizing: 'border-box'
  },
  helperText: {
    margin: 0,
    fontSize: '0.875rem',
    color: '#64748B'
  },
  errorText: {
    margin: 0,
    fontSize: '0.875rem',
    color: '#B91C1C'
  },
  timeSlotGrid: {
    display: 'grid',
    gap: '0.75rem',
    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))'
  },
  timeSlotLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.625rem',
    padding: '0.875rem',
    border: '1px solid #CBD5E1',
    borderRadius: '0.625rem',
    color: '#1E293B',
    cursor: 'pointer'
  },
  textarea: {
    width: '100%',
    minHeight: '120px',
    padding: '0.75rem 0.875rem',
    border: '1px solid #CBD5E1',
    borderRadius: '0.625rem',
    fontSize: '1rem',
    color: '#0F172A',
    background: '#FFFFFF',
    boxSizing: 'border-box',
    resize: 'vertical'
  },
  actions: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '0.75rem',
    flexWrap: 'wrap'
  },
  button: {
    padding: '0.75rem 1rem',
    borderRadius: '0.625rem',
    border: '1px solid #CBD5E1',
    background: '#F8FAFC',
    color: '#0F172A',
    fontWeight: 600,
    cursor: 'pointer'
  },
  primaryButton: {
    background: '#DBEAFE',
    borderColor: '#93C5FD'
  }
};

function normalizeValue(value) {
  return {
    visitDate: value?.visitDate || '',
    visitTimeSlot: value?.visitTimeSlot || '',
    recallAnswers: {
      crowdLevel: value?.recallAnswers?.crowdLevel || '',
      lightingCondition: value?.recallAnswers?.lightingCondition || '',
      businessesOpen: value?.recallAnswers?.businessesOpen || '',
      activityObserved: value?.recallAnswers?.activityObserved || '',
      additionalDetail: value?.recallAnswers?.additionalDetail || ''
    }
  };
}

function getEarliestVisitDate() {
  const earliest = new Date();
  earliest.setDate(earliest.getDate() - 365);
  return formatVisitDate(earliest);
}

function getTodayDate() {
  return formatVisitDate(new Date());
}

export default function PoEForm({ value, onChange, onNext, onBack }) {
  const formValue = normalizeValue(value);
  const visitDateIsValid =
    !formValue.visitDate || isValidVisitDate(formValue.visitDate);
  const canContinue =
    Boolean(formValue.visitDate) &&
    visitDateIsValid &&
    Boolean(formValue.visitTimeSlot);

  function updateValue(nextValue) {
    onChange(nextValue);
  }

  function updateField(field, nextFieldValue) {
    updateValue({
      ...formValue,
      [field]: nextFieldValue
    });
  }

  function updateRecallAnswer(field, nextFieldValue) {
    updateValue({
      ...formValue,
      recallAnswers: {
        ...formValue.recallAnswers,
        [field]: nextFieldValue
      }
    });
  }

  return (
    <div style={styles.form}>
      <section style={styles.section} aria-labelledby="poe-visit-context-heading">
        <div style={styles.sectionHeader}>
          <h2 id="poe-visit-context-heading" style={styles.sectionTitle}>
            Visit Context
          </h2>
          <p style={styles.sectionDescription}>
            Tell us when you visited so this experience can be described clearly.
          </p>
        </div>

        <div style={styles.visitGrid}>
          <div style={styles.field}>
            <label htmlFor="poe-visit-date" style={styles.label}>
              Visit date
            </label>
            <input
              id="poe-visit-date"
              type="date"
              value={formValue.visitDate}
              min={getEarliestVisitDate()}
              max={getTodayDate()}
              onChange={event => updateField('visitDate', event.target.value)}
              style={styles.input}
            />
            <p style={visitDateIsValid ? styles.helperText : styles.errorText}>
              {visitDateIsValid
                ? 'Choose a date within the last year.'
                : 'Visit date must be today or within the last year.'}
            </p>
          </div>
        </div>

        <div style={styles.field}>
          <span style={styles.label}>Visit time</span>
          <div style={styles.timeSlotGrid}>
            {TIME_SLOTS.map(slot => {
              const inputId = `poe-visit-time-${slot}`;

              return (
                <label key={slot} htmlFor={inputId} style={styles.timeSlotLabel}>
                  <input
                    id={inputId}
                    type="radio"
                    name="visitTimeSlot"
                    value={slot}
                    checked={formValue.visitTimeSlot === slot}
                    onChange={() => updateField('visitTimeSlot', slot)}
                  />
                  <span>{getTimeSlotLabel(slot)}</span>
                </label>
              );
            })}
          </div>
        </div>
      </section>

      <section
        style={styles.section}
        aria-labelledby="poe-recall-questions-heading"
      >
        <div style={styles.sectionHeader}>
          <h2 id="poe-recall-questions-heading" style={styles.sectionTitle}>
            Recall Questions
          </h2>
          <p style={styles.sectionDescription}>
            Share what you remember. These answers are optional, but they add context
            to your experience.
          </p>
        </div>

        <RecallQuestion
          id="poe-crowd-level"
          question="What was the crowd level?"
          options={CROWD_OPTIONS}
          value={formValue.recallAnswers.crowdLevel}
          onChange={nextValue => updateRecallAnswer('crowdLevel', nextValue)}
        />

        <RecallQuestion
          id="poe-lighting-condition"
          question="How was the lighting?"
          options={LIGHTING_OPTIONS}
          value={formValue.recallAnswers.lightingCondition}
          onChange={nextValue => updateRecallAnswer('lightingCondition', nextValue)}
        />

        <RecallQuestion
          id="poe-businesses-open"
          question="Were businesses open nearby?"
          options={BUSINESS_OPTIONS}
          value={formValue.recallAnswers.businessesOpen}
          onChange={nextValue => updateRecallAnswer('businessesOpen', nextValue)}
        />

        <RecallQuestion
          id="poe-activity-observed"
          question="How would you describe the activity?"
          options={ACTIVITY_OPTIONS}
          value={formValue.recallAnswers.activityObserved}
          onChange={nextValue => updateRecallAnswer('activityObserved', nextValue)}
        />
      </section>

      <section style={styles.section} aria-labelledby="poe-additional-detail-heading">
        <div style={styles.sectionHeader}>
          <h2 id="poe-additional-detail-heading" style={styles.sectionTitle}>
            Additional Observations
          </h2>
          <p style={styles.sectionDescription}>
            Add any specific details you remember. This field is optional.
          </p>
        </div>

        <div style={styles.field}>
          <label htmlFor="poe-additional-detail" style={styles.label}>
            Additional observations
          </label>
          <textarea
            id="poe-additional-detail"
            value={formValue.recallAnswers.additionalDetail}
            onChange={event =>
              updateRecallAnswer('additionalDetail', event.target.value.slice(0, 200))
            }
            maxLength={200}
            style={styles.textarea}
          />
          <p style={styles.helperText}>
            {formValue.recallAnswers.additionalDetail.length}/200 characters
          </p>
        </div>
      </section>

      {(onBack || onNext) && (
        <div style={styles.actions}>
          {onBack ? (
            <button type="button" onClick={onBack} style={styles.button}>
              Back
            </button>
          ) : (
            <span />
          )}

          {onNext ? (
            <button
              type="button"
              onClick={() => onNext(formValue)}
              disabled={!canContinue}
              style={{ ...styles.button, ...styles.primaryButton }}
            >
              Next
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
