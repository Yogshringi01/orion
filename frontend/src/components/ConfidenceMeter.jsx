import { ecsToLabel, ecsToPercent } from '../utils/poeHelpers';

const styles = {
  wrapper: {
    display: 'grid',
    gap: '0.5rem'
  },
  label: {
    margin: 0,
    fontSize: '0.875rem',
    fontWeight: 600,
    color: '#334155'
  },
  text: {
    margin: 0,
    fontSize: '1rem',
    color: '#0f172a'
  },
  track: {
    width: '100%',
    height: '0.75rem',
    overflow: 'hidden',
    borderRadius: '999px',
    background: '#E2E8F0'
  },
  fill: {
    height: '100%',
    borderRadius: '999px',
    background: 'linear-gradient(90deg, #94A3B8 0%, #60A5FA 55%, #2563EB 100%)',
    transition: 'width 180ms ease-out'
  }
};

export default function ConfidenceMeter({ ecs, label }) {
  const confidenceLabel = ecsToLabel(ecs);
  const percent = ecsToPercent(ecs);

  return (
    <div style={styles.wrapper}>
      {label ? <p style={styles.label}>{label}</p> : null}
      <p style={styles.text}>
        Your experience confidence: <strong>{confidenceLabel}</strong>
      </p>
      <div
        role="progressbar"
        aria-label={label || 'Experience confidence'}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        style={styles.track}
      >
        <div style={{ ...styles.fill, width: `${percent}%` }} />
      </div>
    </div>
  );
}
