import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import SZCIBadge from '../components/SZCIBadge';
import { api, getCompositeScore, getSZCI } from '../utils/api';

const TIME_SLOTS = ['morning', 'afternoon', 'evening', 'night'];

const styles = {
  page: {
    display: 'grid',
    gap: '1rem',
    maxWidth: '760px',
    margin: '0 auto',
    padding: '1rem'
  },
  header: {
    display: 'grid',
    gap: '0.5rem'
  },
  title: {
    margin: 0,
    fontSize: '1.75rem',
    color: '#0F172A'
  },
  subtitle: {
    margin: 0,
    color: '#475569'
  },
  metaRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.5rem'
  },
  pill: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '0.35rem 0.65rem',
    borderRadius: '999px',
    background: '#EFF6FF',
    color: '#1D4ED8',
    fontSize: '0.875rem',
    fontWeight: 600
  },
  linkRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.75rem'
  },
  linkButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0.7rem 1rem',
    borderRadius: '0.625rem',
    background: '#DBEAFE',
    color: '#0F172A',
    textDecoration: 'none',
    fontWeight: 700,
    border: '1px solid #93C5FD'
  },
  state: {
    padding: '1rem',
    border: '1px solid #CBD5E1',
    borderRadius: '0.75rem',
    background: '#F8FAFC',
    color: '#334155'
  },
  section: {
    display: 'grid',
    gap: '0.875rem',
    padding: '1rem',
    border: '1px solid #CBD5E1',
    borderRadius: '0.875rem',
    background: '#FFFFFF'
  },
  sectionTitle: {
    margin: 0,
    fontSize: '1.125rem',
    color: '#0F172A'
  },
  slotTabs: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.5rem'
  },
  slotTab: {
    border: '1px solid #CBD5E1',
    borderRadius: '999px',
    padding: '0.45rem 0.75rem',
    background: '#F8FAFC',
    color: '#334155',
    cursor: 'pointer',
    fontWeight: 600
  },
  slotTabActive: {
    background: '#DBEAFE',
    borderColor: '#93C5FD',
    color: '#0F172A'
  },
  scoreCard: {
    padding: '1rem',
    borderRadius: '0.875rem',
    border: '1px solid #DBEAFE',
    background: 'linear-gradient(180deg, #F8FAFC 0%, #EFF6FF 100%)'
  },
  scoreLabel: {
    margin: 0,
    fontSize: '0.8rem',
    fontWeight: 700,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: '#64748B'
  },
  scoreValue: {
    margin: '0.35rem 0 0',
    fontSize: '2rem',
    fontWeight: 800,
    color: '#1D4ED8'
  },
  scoreMessage: {
    margin: '0.35rem 0 0',
    color: '#475569'
  },
  scoreSplit: {
    display: 'grid',
    gap: '0.5rem',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))'
  },
  splitCard: {
    padding: '0.875rem',
    borderRadius: '0.75rem',
    background: '#FFFFFF',
    border: '1px solid #E2E8F0'
  },
  splitLabel: {
    margin: 0,
    fontSize: '0.8rem',
    fontWeight: 700,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: '#64748B'
  },
  splitValue: {
    margin: '0.35rem 0 0',
    color: '#0F172A',
    fontWeight: 600
  },
  confidenceCard: {
    display: 'grid',
    gap: '0.35rem',
    padding: '1rem',
    borderRadius: '0.875rem',
    border: '1px solid #E2E8F0',
    background: '#F8FAFC'
  },
  confidenceValue: {
    margin: 0,
    fontSize: '1.4rem',
    fontWeight: 800,
    color: '#0F172A'
  },
  confidenceText: {
    margin: 0,
    color: '#475569',
    lineHeight: 1.55
  },
  factorGrid: {
    display: 'grid',
    gap: '0.75rem',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))'
  },
  factorCard: {
    padding: '0.875rem',
    borderRadius: '0.75rem',
    background: '#F8FAFC',
    border: '1px solid #E2E8F0'
  },
  factorTrack: {
    marginTop: '0.5rem',
    width: '100%',
    height: '0.5rem',
    borderRadius: '999px',
    overflow: 'hidden',
    background: '#E2E8F0'
  },
  factorFill: {
    height: '100%',
    borderRadius: '999px',
    background: 'linear-gradient(90deg, #BFDBFE 0%, #60A5FA 100%)'
  },
  infrastructureDetails: {
    display: 'grid',
    gap: '0.9rem',
    padding: '1rem',
    border: '1px solid #CBD5E1',
    borderRadius: '0.875rem',
    background: '#FFFFFF'
  },
  infrastructureSummary: {
    cursor: 'pointer',
    fontWeight: 800,
    color: '#0F172A',
    listStyle: 'none'
  },
  infrastructureContent: {
    display: 'grid',
    gap: '0.9rem',
    paddingTop: '0.5rem'
  },
  metadataGrid: {
    display: 'grid',
    gap: '0.75rem',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))'
  },
  metadataCard: {
    padding: '0.875rem',
    borderRadius: '0.75rem',
    background: '#F8FAFC',
    border: '1px solid #E2E8F0'
  },
  metadataLabel: {
    margin: 0,
    fontSize: '0.8rem',
    fontWeight: 700,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: '#64748B'
  },
  metadataValue: {
    margin: '0.35rem 0 0',
    color: '#0F172A',
    fontWeight: 600
  },
  metadataNote: {
    margin: 0,
    color: '#475569',
    lineHeight: 1.55
  }
};

function getCurrentTimeSlot(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

function formatLocationType(type) {
  if (!type) return 'Other';
  return type
    .split('_')
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatScore(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return 'Unavailable';
  }

  return numericValue.toFixed(1);
}

function getLocationSlot(location, slotName) {
  return location?.timeSlots?.find(slot => slot.slot === slotName) || null;
}

function getCompositeSlot(composite, slotName) {
  return composite?.timeSlots?.find(slot => slot.slot === slotName) || null;
}

function renderFactor(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return null;
  }

  return (
    <div style={styles.factorTrack} aria-hidden="true">
      <div
        style={{
          ...styles.factorFill,
          width: `${Math.max(0, Math.min(10, numericValue)) * 10}%`
        }}
      />
    </div>
  );
}

function formatLastUpdated(lastUpdated) {
  if (!lastUpdated) {
    return 'Unavailable';
  }

  const parsed = new Date(lastUpdated);
  if (Number.isNaN(parsed.getTime())) {
    return 'Unavailable';
  }

  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  }).format(parsed);
}

function getConfidenceLabel(dataSource) {
  if (dataSource === 'blended') {
    return 'Blended Data';
  }

  if (dataSource === 'community_only') {
    return 'Community Data';
  }

  if (dataSource === 'szci_only') {
    return 'Infrastructure Data';
  }

  return 'No Data Yet';
}

function getConfidenceMessage(dataSource, selectedMessage) {
  if (dataSource === 'blended') {
    return selectedMessage || 'Community Data and Infrastructure Data are blended for this view.';
  }

  if (dataSource === 'community_only') {
    return selectedMessage || 'Community Data is available for this view.';
  }

  if (dataSource === 'szci_only') {
    return selectedMessage || 'Infrastructure Data is available for this view.';
  }

  return selectedMessage || 'No data yet for this view.';
}

function getCompletenessLabel(dataCompleteness) {
  const numericValue = Number(dataCompleteness);
  if (!Number.isFinite(numericValue)) {
    return 'Unavailable';
  }

  return `${numericValue}/5 data sources`;
}

function buildInfrastructureMetadata(infrastructure) {
  return [
    {
      label: 'Data source',
      value: infrastructure?.dataSource || 'Unavailable'
    },
    {
      label: 'Data completeness',
      value: getCompletenessLabel(infrastructure?.dataCompleteness)
    },
    {
      label: 'Last updated',
      value: formatLastUpdated(infrastructure?.lastRefreshed || infrastructure?.lastUpdated)
    },
    {
      label: 'Refresh attempts',
      value: Number.isFinite(Number(infrastructure?.refreshAttempts))
        ? String(infrastructure.refreshAttempts)
        : 'Unavailable'
    }
  ];
}

export default function Location() {
  const { id } = useParams();
  const [location, setLocation] = useState(null);
  const [composite, setComposite] = useState(null);
  const [infrastructure, setInfrastructure] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(getCurrentTimeSlot());
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    let isCurrent = true;

    async function loadLocation() {
      if (!id) {
        setStatus('empty');
        return;
      }

      setStatus('loading');
      setError('');

      try {
        const [locationResponse, compositeResponse, szciResponse] = await Promise.all([
          api.get(`/locations/${id}`),
          getCompositeScore(id),
          getSZCI(id).catch(() => null)
        ]);

        const nextLocation = locationResponse?.data || null;
        const nextComposite = compositeResponse?.data || null;
        const nextInfrastructure = nextLocation?.szci || szciResponse?.data || null;

        if (!isCurrent) return;

        setLocation(nextLocation);
        setComposite(nextComposite);
        setInfrastructure(nextInfrastructure);

        const availableSlots = nextComposite?.timeSlots || nextLocation?.timeSlots || [];
        const defaultSlot =
          availableSlots.find(slot => slot.slot === getCurrentTimeSlot())?.slot ||
          availableSlots.find(slot => slot.compositeScore !== null || slot.sti !== null)?.slot ||
          TIME_SLOTS[0];

        setSelectedSlot(defaultSlot);
        setStatus(nextLocation ? 'ready' : 'empty');
      } catch (loadError) {
        if (!isCurrent) return;

        setError(loadError.message || 'Infrastructure details unavailable');
        setStatus('error');
      }
    }

    loadLocation();

    return () => {
      isCurrent = false;
    };
  }, [id]);

  const selectedCompositeSlot =
    getCompositeSlot(composite, selectedSlot) ||
    getCompositeSlot({ timeSlots: location?.timeSlots || [] }, selectedSlot);
  const selectedLocationSlot = getLocationSlot(location, selectedSlot);
  const communityCount = Number(
    selectedCompositeSlot?.communityCount ?? selectedLocationSlot?.ratingCount ?? 0
  );
  const avgLighting = selectedLocationSlot?.avgLighting ?? null;
  const avgCrowd = selectedLocationSlot?.avgCrowd ?? null;
  const avgPolice = selectedLocationSlot?.avgPolice ?? null;
  const avgIncident = selectedLocationSlot?.avgIncident ?? null;
  const hasCommunityData = communityCount >= 3 && Number.isFinite(Number(selectedLocationSlot?.sti));
  const selectedScore =
    selectedCompositeSlot?.compositeScore ?? selectedLocationSlot?.sti ?? infrastructure?.szcScore;
  const selectedScoreLabel =
    selectedCompositeSlot?.dataSource === 'blended'
      ? 'Composite Score'
      : selectedCompositeSlot?.dataSource === 'community_only'
        ? 'Community STI'
        : 'Infrastructure Readiness';
  const confidenceLabel = getConfidenceLabel(selectedCompositeSlot?.dataSource);
  const confidenceMessage = getConfidenceMessage(
    selectedCompositeSlot?.dataSource,
    selectedCompositeSlot?.message ||
      (selectedLocationSlot?.category === 'unrated'
        ? 'No community data yet for this time slot.'
        : null)
  );
  const infrastructureMetadata = buildInfrastructureMetadata(infrastructure);

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <h1 style={styles.title}>{location?.name || 'Location Infrastructure'}</h1>
        {location ? <p style={styles.subtitle}>{[location.area, location.city].filter(Boolean).join(' | ')}</p> : null}
        {location ? (
          <div style={styles.metaRow}>
            <span style={styles.pill}>{formatLocationType(location.type)}</span>
            <span style={styles.pill}>Infrastructure Readiness view</span>
          </div>
        ) : null}
        {location ? (
          <div style={styles.linkRow}>
            <Link to={`/contribute?locationId=${id}`} style={styles.linkButton}>
              Rate this location
            </Link>
          </div>
        ) : null}
      </header>

      {status === 'loading' ? (
        <p style={styles.state}>Loading Infrastructure Readiness details...</p>
      ) : null}

      {status === 'error' ? <p style={styles.state}>{error}</p> : null}

      {status === 'empty' ? (
        <p style={styles.state}>Infrastructure Support details are unavailable.</p>
      ) : null}

      {status === 'ready' ? (
        <>
          <section style={styles.section} aria-labelledby="location-score-title">
            <div>
              <h2 id="location-score-title" style={styles.sectionTitle}>
                Current Slot
              </h2>
            </div>

            <div style={styles.slotTabs} role="tablist" aria-label="Time slots">
              {TIME_SLOTS.map(slot => (
                <button
                  key={slot}
                  type="button"
                  role="tab"
                  aria-selected={selectedSlot === slot}
                  onClick={() => setSelectedSlot(slot)}
                  style={{
                    ...styles.slotTab,
                    ...(selectedSlot === slot ? styles.slotTabActive : null)
                  }}
                >
                  {slot}
                </button>
              ))}
            </div>

            <div style={styles.scoreCard}>
              <p style={styles.scoreLabel}>{selectedScoreLabel}</p>
              <p style={styles.scoreValue}>
                {formatScore(selectedScore)}
                <span style={{ fontSize: '1rem', fontWeight: 600, color: '#475569' }}> / 10</span>
              </p>
              {selectedCompositeSlot?.message ? (
                <p style={styles.scoreMessage}>{selectedCompositeSlot.message}</p>
              ) : null}
              {selectedCompositeSlot?.dataSource === 'blended' ? (
                <div style={styles.scoreSplit}>
                  <div style={styles.splitCard}>
                    <p style={styles.splitLabel}>Community</p>
                    <p style={styles.splitValue}>{formatScore(selectedCompositeSlot.communitySTI)}</p>
                  </div>
                  <div style={styles.splitCard}>
                    <p style={styles.splitLabel}>Infrastructure</p>
                    <p style={styles.splitValue}>{formatScore(selectedCompositeSlot.szcScore)}</p>
                  </div>
                </div>
              ) : null}
            </div>
          </section>

          <section style={styles.confidenceCard} aria-labelledby="confidence-indicator-title">
            <h2 id="confidence-indicator-title" style={styles.sectionTitle}>
              Confidence Indicator
            </h2>
            <p style={styles.confidenceValue}>{confidenceLabel}</p>
            <p style={styles.confidenceText}>{confidenceMessage}</p>
          </section>

          {hasCommunityData ? (
            <section style={styles.section} aria-labelledby="factor-breakdown-title">
              <h2 id="factor-breakdown-title" style={styles.sectionTitle}>
                Community Factor Breakdown
              </h2>

              <div style={styles.factorGrid}>
                <div style={styles.factorCard}>
                  <p style={styles.scoreLabel}>Lighting</p>
                  <p style={styles.splitValue}>{formatScore(avgLighting)}</p>
                  {renderFactor(avgLighting)}
                </div>
                <div style={styles.factorCard}>
                  <p style={styles.scoreLabel}>Crowd</p>
                  <p style={styles.splitValue}>{formatScore(avgCrowd)}</p>
                  {renderFactor(avgCrowd)}
                </div>
                <div style={styles.factorCard}>
                  <p style={styles.scoreLabel}>Police</p>
                  <p style={styles.splitValue}>{formatScore(avgPolice)}</p>
                  {renderFactor(avgPolice)}
                </div>
                <div style={styles.factorCard}>
                  <p style={styles.scoreLabel}>Incidents</p>
                  <p style={styles.splitValue}>{formatScore(avgIncident)}</p>
                  {renderFactor(avgIncident)}
                </div>
              </div>
            </section>
          ) : null}

          <details open style={styles.infrastructureDetails}>
            <summary style={styles.infrastructureSummary}>Infrastructure Support Details</summary>
            <div style={styles.infrastructureContent}>
              <div style={styles.metadataGrid}>
                {infrastructureMetadata.map(item => (
                  <div key={item.label} style={styles.metadataCard}>
                    <p style={styles.metadataLabel}>{item.label}</p>
                    <p style={styles.metadataValue}>{item.value}</p>
                  </div>
                ))}
              </div>

              <p style={styles.metadataNote}>
                Infrastructure metadata and data completeness are shown below for the
                selected time slot.
              </p>

              <SZCIBadge
                score={infrastructure?.szcScore}
                dataSource={infrastructure?.dataSource}
                communityCount={communityCount}
                dataCompleteness={infrastructure?.dataCompleteness}
                lastUpdated={infrastructure?.lastRefreshed || infrastructure?.lastUpdated}
              />
            </div>
          </details>
        </>
      ) : null}
    </main>
  );
}
