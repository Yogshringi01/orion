import { reputationLevelToLabel } from '../utils/poeHelpers';

const styles = {
  card: {
    display: 'grid',
    gap: '1rem',
    padding: '1.25rem',
    border: '1px solid #CBD5E1',
    borderRadius: '0.875rem',
    background: '#FFFFFF'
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
    color: '#64748B'
  },
  pseudonym: {
    margin: 0,
    fontSize: '1.875rem',
    lineHeight: 1.1,
    fontWeight: 800,
    color: '#0F172A',
    wordBreak: 'break-word'
  },
  grid: {
    display: 'grid',
    gap: '0.875rem',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))'
  },
  item: {
    padding: '0.95rem',
    borderRadius: '0.75rem',
    background: '#F8FAFC',
    border: '1px solid #E2E8F0'
  },
  label: {
    margin: 0,
    fontSize: '0.8rem',
    fontWeight: 700,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: '#64748B'
  },
  value: {
    margin: '0.35rem 0 0',
    fontSize: '1rem',
    fontWeight: 600,
    color: '#0F172A'
  }
};

function formatContributionCount(contributionCount) {
  const numericCount = Number(contributionCount);
  if (!Number.isFinite(numericCount) || numericCount < 0) {
    return 'Contribution count unavailable';
  }

  if (numericCount === 1) {
    return '1 contribution';
  }

  return `${numericCount} contributions`;
}

function formatMemberSince(memberSince) {
  if (!memberSince || !/^\d{4}-\d{2}$/.test(memberSince)) {
    return 'Member since unavailable';
  }

  const [year, month] = memberSince.split('-').map(Number);
  const parsed = new Date(year, month - 1, 1);

  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric'
  }).format(parsed);
}

export default function PublicProfile({
  pseudonym,
  reputationLevel,
  contributionCount,
  memberSince
}) {
  const displayName = pseudonym || 'Contributor';
  const contributorLevel = reputationLevelToLabel(reputationLevel);

  return (
    <section style={styles.card} aria-labelledby="public-profile-name">
      <header style={styles.header}>
        <p style={styles.eyebrow}>Public Contributor Profile</p>
        <h2 id="public-profile-name" style={styles.pseudonym}>
          {displayName}
        </h2>
      </header>

      <div style={styles.grid}>
        <div style={styles.item}>
          <p style={styles.label}>Contributor Level</p>
          <p style={styles.value}>{contributorLevel}</p>
        </div>

        <div style={styles.item}>
          <p style={styles.label}>Contribution Count</p>
          <p style={styles.value}>{formatContributionCount(contributionCount)}</p>
        </div>

        <div style={styles.item}>
          <p style={styles.label}>Member Since</p>
          <p style={styles.value}>{formatMemberSince(memberSince)}</p>
        </div>
      </div>
    </section>
  );
}
