import { useEffect, useState } from 'react';
import { submitRating } from '../utils/api';
import ConfidenceMeter from './ConfidenceMeter';
import PoEForm from './PoEForm';

const INITIAL_POE = {
  visitDate: '',
  visitTimeSlot: '',
  recallAnswers: {
    crowdLevel: '',
    lightingCondition: '',
    businessesOpen: '',
    activityObserved: '',
    additionalDetail: ''
  }
};

const INITIAL_RATING = {
  locationId: '',
  timeSlot: 'evening',
  lighting: 5,
  crowdBehavior: 5,
  policeVisibility: 5,
  incidentWeight: 0,
  networkAvailability: '',
  comment: ''
};

const TIME_SLOTS = ['morning', 'afternoon', 'evening', 'night'];

const styles = {
  form: {
    display: 'grid',
    gap: '1.25rem'
  },
  section: {
    display: 'grid',
    gap: '1rem',
    padding: '1rem',
    border: '1px solid #CBD5E1',
    borderRadius: '0.75rem',
    background: '#FFFFFF'
  },
  title: {
    margin: 0,
    fontSize: '1.125rem',
    color: '#0F172A'
  },
  grid: {
    display: 'grid',
    gap: '1rem',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))'
  },
  field: {
    display: 'grid',
    gap: '0.45rem'
  },
  label: {
    fontWeight: 600,
    color: '#1E293B'
  },
  input: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '0.75rem',
    border: '1px solid #CBD5E1',
    borderRadius: '0.625rem',
    fontSize: '1rem'
  },
  textarea: {
    width: '100%',
    boxSizing: 'border-box',
    minHeight: '96px',
    padding: '0.75rem',
    border: '1px solid #CBD5E1',
    borderRadius: '0.625rem',
    fontSize: '1rem',
    resize: 'vertical'
  },
  button: {
    justifySelf: 'start',
    padding: '0.8rem 1rem',
    border: '1px solid #93C5FD',
    borderRadius: '0.625rem',
    background: '#DBEAFE',
    color: '#0F172A',
    fontWeight: 700,
    cursor: 'pointer'
  },
  message: {
    margin: 0,
    color: '#334155'
  },
  error: {
    margin: 0,
    color: '#B91C1C'
  }
};

function normalizePoEPayload(poe) {
  return {
    visitDate: poe.visitDate || undefined,
    visitTimeSlot: poe.visitTimeSlot || undefined,
    recallAnswers: {
      crowdLevel: poe.recallAnswers?.crowdLevel || undefined,
      lightingCondition: poe.recallAnswers?.lightingCondition || undefined,
      businessesOpen: poe.recallAnswers?.businessesOpen || undefined,
      activityObserved: poe.recallAnswers?.activityObserved || undefined,
      additionalDetail: poe.recallAnswers?.additionalDetail || undefined
    }
  };
}

export default function ContributionForm({
  initialLocationId = '',
  onSubmitted
}) {
  const [poeData, setPoeData] = useState(INITIAL_POE);
  const [ratingData, setRatingData] = useState({
    ...INITIAL_RATING,
    locationId: initialLocationId
  });
  const [submission, setSubmission] = useState(null);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!initialLocationId) {
      return;
    }

    setRatingData(current =>
      current.locationId === initialLocationId
        ? current
        : {
            ...current,
            locationId: initialLocationId
          }
    );
  }, [initialLocationId]);

  function updateRating(field, value) {
    setRatingData(current => ({
      ...current,
      [field]: value
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      const payload = {
        ...ratingData,
        lighting: Number(ratingData.lighting),
        crowdBehavior: Number(ratingData.crowdBehavior),
        policeVisibility: Number(ratingData.policeVisibility),
        incidentWeight: Number(ratingData.incidentWeight),
        ...(ratingData.networkAvailability !== ''
          ? { networkAvailability: Number(ratingData.networkAvailability) }
          : {}),
        ...normalizePoEPayload(poeData)
      };
      const response = await submitRating(payload);
      const result = response?.data || response;
      setSubmission(result);
      onSubmitted?.(result);
    } catch (submitError) {
      setError(submitError.message || 'Unable to submit contribution');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={styles.form}>
      <PoEForm value={poeData} onChange={setPoeData} />

      <section style={styles.section} aria-labelledby="rating-details-title">
        <h2 id="rating-details-title" style={styles.title}>
          Rating Details
        </h2>

        <div style={styles.grid}>
          <label style={styles.field}>
            <span style={styles.label}>Location ID</span>
            <input
              type="text"
              value={ratingData.locationId}
              onChange={event => updateRating('locationId', event.target.value)}
              required
              style={styles.input}
            />
          </label>

          <label style={styles.field}>
            <span style={styles.label}>Rating time</span>
            <select
              value={ratingData.timeSlot}
              onChange={event => updateRating('timeSlot', event.target.value)}
              required
              style={styles.input}
            >
              {TIME_SLOTS.map(slot => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </label>

          <label style={styles.field}>
            <span style={styles.label}>Lighting</span>
            <input
              type="number"
              min="1"
              max="10"
              value={ratingData.lighting}
              onChange={event => updateRating('lighting', event.target.value)}
              required
              style={styles.input}
            />
          </label>

          <label style={styles.field}>
            <span style={styles.label}>Crowd behavior</span>
            <input
              type="number"
              min="1"
              max="10"
              value={ratingData.crowdBehavior}
              onChange={event => updateRating('crowdBehavior', event.target.value)}
              required
              style={styles.input}
            />
          </label>

          <label style={styles.field}>
            <span style={styles.label}>Police visibility</span>
            <input
              type="number"
              min="1"
              max="10"
              value={ratingData.policeVisibility}
              onChange={event => updateRating('policeVisibility', event.target.value)}
              required
              style={styles.input}
            />
          </label>

          <label style={styles.field}>
            <span style={styles.label}>Incident level</span>
            <input
              type="number"
              min="0"
              max="10"
              value={ratingData.incidentWeight}
              onChange={event => updateRating('incidentWeight', event.target.value)}
              required
              style={styles.input}
            />
          </label>

          <label style={styles.field}>
            <span style={styles.label}>Network availability</span>
            <input
              type="number"
              min="0"
              max="10"
              value={ratingData.networkAvailability}
              onChange={event => updateRating('networkAvailability', event.target.value)}
              style={styles.input}
            />
          </label>
        </div>

        <label style={styles.field}>
          <span style={styles.label}>Comment</span>
          <textarea
            value={ratingData.comment}
            onChange={event => updateRating('comment', event.target.value)}
            maxLength={500}
            style={styles.textarea}
          />
        </label>
      </section>

      {error ? <p style={styles.error}>{error}</p> : null}

      {submission?.ecs !== undefined ? (
        <section style={styles.section} aria-label="Contribution confirmation">
          <p style={styles.message}>Thank you for contributing to SheTrust.</p>
          <ConfidenceMeter ecs={submission.ecs} />
        </section>
      ) : null}

      <button type="submit" disabled={isSubmitting} style={styles.button}>
        {isSubmitting ? 'Submitting...' : 'Submit Rating'}
      </button>
    </form>
  );
}
