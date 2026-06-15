const styles = {
  card: {
    display: 'grid',
    gap: '1rem',
    padding: '1rem',
    border: '1px solid #CBD5E1',
    borderRadius: '0.875rem',
    background: 'linear-gradient(180deg, #F8FAFC 0%, #EFF6FF 100%)'
  },
  header: {
    display: 'grid',
    gap: '0.35rem'
  },
  eyebrow: {
    margin: 0,
    fontSize: '0.8rem',
    fontWeight: 700,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: '#475569'
  },
  title: {
    margin: 0,
    fontSize: '1.125rem',
    fontWeight: 700,
    color: '#0F172A'
  },
  description: {
    margin: 0,
    fontSize: '0.95rem',
    color: '#475569'
  },
  scoreRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: '0.5rem'
  },
  score: {
    fontSize: '2rem',
    fontWeight: 800,
    color: '#1D4ED8'
  },
  scoreUnit: {
    fontSize: '1rem',
    fontWeight: 600,
    color: '#475569'
  },
  grid: {
    display: 'grid',
    gap: '0.75rem',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))'
  },
  metaCard: {
    padding: '0.875rem',
    borderRadius: '0.75rem',
    background: '#FFFFFF',
    border: '1px solid #DBEAFE'
  },
  metaLabel: {
    margin: 0,
    fontSize: '0.8rem',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    color: '#64748B'
  },
  metaValue: {
    margin: '0.35rem 0 0',
    fontSize: '1rem',
    fontWeight: 600,
    color: '#0F172A'
  },
  fallback: {
    padding: '0.95rem 1rem',
    borderRadius: '0.75rem',
    border: '1px dashed #94A3B8',
    background: '#F8FAFC',
    color: '#334155'
  }
};

function formatScore(score) {
  const numericScore = Number(score);
  if (!Number.isFinite(numericScore)) {
    return null;
  }

  return numericScore.toFixed(1);
}

function formatLastUpdated(lastUpdated) {
  if (!lastUpdated) {
    return 'Update time unavailable';
  }

  const parsed = new Date(lastUpdated);
  if (Number.isNaN(parsed.getTime())) {
    return 'Update time unavailable';
  }

  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  }).format(parsed);
}

function getDataCompletenessLabel(dataCompleteness) {
  const numericValue = Number(dataCompleteness);
  if (!Number.isFinite(numericValue)) {
    return 'Data source details unavailable';
  }

  return `${numericValue}/5 data sources`;
}

function getCommunityMessage(communityCount) {
  const numericCount = Number(communityCount);
  if (!Number.isFinite(numericCount)) {
    return null;
  }

  if (numericCount === 0) {
    return 'No community experiences available for this view yet.';
  }

  if (numericCount === 1) {
    return '1 community experience contributes context for this view.';
  }

  return `${numericCount} community experiences contribute context for this view.`;
}

export default function SZCIBadge({
  score,
  dataSource,
  communityCount,
  dataCompleteness,
  lastUpdated
}) {
  const formattedScore = formatScore(score);
  const communityMessage = getCommunityMessage(communityCount);

  return (
    <section style={styles.card} aria-labelledby="infrastructure-readiness-title">
      <header style={styles.header}>
        <p style={styles.eyebrow}>Infrastructure Support</p>
        <h2 id="infrastructure-readiness-title" style={styles.title}>
          Infrastructure Readiness
        </h2>
        <p style={styles.description}>
          Emergency Readiness details reflect nearby service access and coverage.
        </p>
      </header>

      {formattedScore ? (
        <div style={styles.scoreRow} aria-label={`Infrastructure readiness ${formattedScore} out of 10`}>
          <span style={styles.score}>{formattedScore}</span>
          <span style={styles.scoreUnit}>/ 10</span>
        </div>
      ) : (
        <div style={styles.fallback}>
          Infrastructure data is unavailable right now. Please check back after the
          next update.
        </div>
      )}

      <div style={styles.grid}>
        <div style={styles.metaCard}>
          <p style={styles.metaLabel}>Data Source</p>
          <p style={styles.metaValue}>{dataSource || 'Unavailable'}</p>
        </div>

        <div style={styles.metaCard}>
          <p style={styles.metaLabel}>Coverage</p>
          <p style={styles.metaValue}>{getDataCompletenessLabel(dataCompleteness)}</p>
        </div>

        <div style={styles.metaCard}>
          <p style={styles.metaLabel}>Last Updated</p>
          <p style={styles.metaValue}>{formatLastUpdated(lastUpdated)}</p>
        </div>
      </div>

      {communityMessage ? <p style={styles.description}>{communityMessage}</p> : null}
    </section>
  );
}
