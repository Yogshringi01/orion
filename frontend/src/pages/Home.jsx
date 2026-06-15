import { Link } from 'react-router-dom';

const styles = {
  page: {
    display: 'grid',
    gap: '1.5rem',
    maxWidth: '1120px',
    margin: '0 auto',
    padding: '1.25rem'
  },
  hero: {
    display: 'grid',
    gap: '1rem',
    padding: '2rem',
    borderRadius: '1.25rem',
    border: '1px solid #D7E3F4',
    background: 'linear-gradient(180deg, #F8FAFC 0%, #EFF6FF 100%)'
  },
  eyebrow: {
    margin: 0,
    fontSize: '0.8rem',
    fontWeight: 800,
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    color: '#1D4ED8'
  },
  title: {
    margin: 0,
    fontSize: 'clamp(2.25rem, 5vw, 4.25rem)',
    lineHeight: 1,
    color: '#0F172A'
  },
  intro: {
    margin: 0,
    maxWidth: '64ch',
    fontSize: '1.05rem',
    lineHeight: 1.65,
    color: '#334155'
  },
  ctas: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.75rem'
  },
  primaryCta: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0.85rem 1.1rem',
    borderRadius: '0.75rem',
    border: '1px solid #1D4ED8',
    background: '#1D4ED8',
    color: '#FFFFFF',
    textDecoration: 'none',
    fontWeight: 700
  },
  secondaryCta: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0.85rem 1.1rem',
    borderRadius: '0.75rem',
    border: '1px solid #93C5FD',
    background: '#DBEAFE',
    color: '#0F172A',
    textDecoration: 'none',
    fontWeight: 700
  },
  stats: {
    display: 'grid',
    gap: '1rem',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))'
  },
  statCard: {
    padding: '1rem',
    borderRadius: '1rem',
    border: '1px solid #E2E8F0',
    background: '#FFFFFF'
  },
  statLabel: {
    margin: 0,
    fontSize: '0.8rem',
    fontWeight: 800,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: '#64748B'
  },
  statValue: {
    margin: '0.45rem 0 0',
    fontSize: '1.5rem',
    fontWeight: 800,
    color: '#0F172A'
  },
  section: {
    display: 'grid',
    gap: '1rem',
    padding: '1.25rem',
    borderRadius: '1rem',
    border: '1px solid #E2E8F0',
    background: '#FFFFFF'
  },
  sectionTitle: {
    margin: 0,
    fontSize: '1.5rem',
    color: '#0F172A'
  },
  sectionText: {
    margin: 0,
    maxWidth: '70ch',
    color: '#334155',
    lineHeight: 1.65
  },
  list: {
    display: 'grid',
    gap: '0.75rem',
    margin: 0,
    padding: 0,
    listStyle: 'none'
  },
  listItem: {
    padding: '0.9rem 1rem',
    borderRadius: '0.875rem',
    background: '#F8FAFC',
    border: '1px solid #E2E8F0',
    color: '#0F172A'
  },
  listHeading: {
    display: 'block',
    marginBottom: '0.2rem',
    fontWeight: 800
  }
};

const stats = [
  { label: 'Locations', value: '35+' },
  { label: 'Time Slots', value: '4' },
  { label: 'Community Contributions', value: 'Growing' },
  { label: 'Privacy-first design', value: 'Built in' }
];

const howItWorks = [
  {
    title: 'Community contributions',
    text: 'People share firsthand ratings so the platform can reflect what is actually happening in a place.'
  },
  {
    title: 'Experience Confidence',
    text: 'Each submission can include visit context and recall details to express how grounded the contribution is.'
  },
  {
    title: 'Reputation system',
    text: 'Trusted contributors build reputation over time, helping the community weight consistent voices more fairly.'
  },
  {
    title: 'Infrastructure Readiness',
    text: 'Infrastructure Readiness and Emergency Readiness surface nearby service access when community data is still sparse.'
  }
];

export default function Home() {
  return (
    <main style={styles.page}>
      <section style={styles.hero} aria-labelledby="home-title">
        <p style={styles.eyebrow}>SheTrust</p>
        <h1 id="home-title" style={styles.title}>
          Community context for clearer everyday movement.
        </h1>
        <p style={styles.intro}>
          SheTrust helps people understand locations through community contributions,
          experience confidence, and Infrastructure Readiness signals that fill the
          gaps when a place does not yet have enough community coverage.
        </p>

        <div style={styles.ctas}>
          <Link to="/map" style={styles.primaryCta}>
            Browse Map
          </Link>
          <Link to="/contribute" style={styles.secondaryCta}>
            Contribute
          </Link>
        </div>
      </section>

      <section style={styles.stats} aria-label="Platform statistics">
        {stats.map(stat => (
          <article key={stat.label} style={styles.statCard}>
            <p style={styles.statLabel}>{stat.label}</p>
            <p style={styles.statValue}>{stat.value}</p>
          </article>
        ))}
      </section>

      <section style={styles.section} aria-labelledby="how-it-works-title">
        <h2 id="how-it-works-title" style={styles.sectionTitle}>
          How It Works
        </h2>
        <p style={styles.sectionText}>
          The platform combines contributor experience with public infrastructure
          signals so users can make more informed decisions without exposing personal
          information.
        </p>

        <ul style={styles.list}>
          {howItWorks.map(item => (
            <li key={item.title} style={styles.listItem}>
              <span style={styles.listHeading}>{item.title}</span>
              {item.text}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
