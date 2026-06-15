import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import PublicProfile from '../components/PublicProfile';
import { getProfile } from '../utils/api';

const styles = {
  page: {
    display: 'grid',
    gap: '1rem',
    maxWidth: '720px',
    margin: '0 auto',
    padding: '1rem'
  },
  state: {
    padding: '1rem',
    border: '1px solid #CBD5E1',
    borderRadius: '0.75rem',
    background: '#F8FAFC',
    color: '#334155'
  }
};

export default function Profile() {
  const { username } = useParams();
  const [profile, setProfile] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    let isCurrent = true;

    async function loadProfile() {
      if (!username) {
        setStatus('empty');
        return;
      }

      setStatus('loading');
      setError('');

      try {
        const response = await getProfile(username);
        const nextProfile = response?.data || null;

        if (!isCurrent) return;

        setProfile(nextProfile);
        setStatus(nextProfile ? 'ready' : 'empty');
      } catch (profileError) {
        if (!isCurrent) return;

        setError(profileError.message || 'Contributor not found');
        setStatus('error');
      }
    }

    loadProfile();

    return () => {
      isCurrent = false;
    };
  }, [username]);

  return (
    <main style={styles.page}>
      {status === 'loading' ? (
        <p style={styles.state}>Loading contributor profile...</p>
      ) : null}

      {status === 'error' ? <p style={styles.state}>{error}</p> : null}

      {status === 'empty' ? (
        <p style={styles.state}>Contributor profile unavailable.</p>
      ) : null}

      {status === 'ready' ? (
        <PublicProfile
          pseudonym={profile.pseudonym}
          reputationLevel={profile.reputationLevel}
          contributionCount={profile.contributionCount}
          memberSince={profile.memberSince}
        />
      ) : null}
    </main>
  );
}
