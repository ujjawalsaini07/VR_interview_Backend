import { useEffect, useMemo, useState } from 'react';
import Card from './components/Card';
import { api } from './lib/api';

const defaultRole = {
  title: 'Senior Node.js Engineer',
  company: 'TechCorp',
  department: 'Backend Engineering',
  requirements: {
    minExperience: 3,
    requiredSkills: ['Node.js', 'PostgreSQL', 'System Design', 'REST APIs'],
    niceToHave: ['Redis', 'Kubernetes', 'TypeScript'],
  },
  interviewConfig: {
    totalDurationMinutes: 30,
    phaseDurations: {
      opening: 3,
      gathering: 9,
      technical: 11,
      candidateQuestions: 4,
      closing: 3,
    },
    difficulty: 'senior',
    codingTaskEnabled: true,
    systemDesignEnabled: true,
    behavioralQuestionsEnabled: true,
  },
  evaluationCriteria: {
    technicalWeight: 0.4,
    communicationWeight: 0.25,
    problemSolvingWeight: 0.25,
    engagementWeight: 0.1,
  },
  companyContext: {
    techStack: ['Node.js', 'React', 'PostgreSQL', 'AWS'],
    teamSize: 12,
    culture: 'Async-first, strong engineering culture',
    currentChallenges: 'Scaling from 100K to 1M users',
    growthOpportunities: 'Mentorship, conference budget, promotion track',
  },
};

const defaultCandidate = {
  name: 'Sample Candidate',
  email: 'candidate@example.com',
  githubUsername: 'example',
};

function JsonBlock({ value }) {
  return <pre className="json-block">{JSON.stringify(value, null, 2)}</pre>;
}

export default function App() {
  const [roles, setRoles] = useState([]);
  const [reports, setReports] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const counts = useMemo(
    () => ({
      roles: roles.length,
      reports: reports.length,
      activeSessions: sessions.length,
    }),
    [roles.length, reports.length, sessions.length]
  );

  const loadDashboard = async () => {
    setError('');
    try {
      const [fetchedRoles, fetchedReports, fetchedSessions] = await Promise.all([
        api.listRoles(),
        api.listReports(),
        api.listActiveSessions(),
      ]);
      setRoles(fetchedRoles);
      setReports(fetchedReports);
      setSessions(fetchedSessions);
    } catch (err) {
      setError(err.message);
    }
  };

  const seedRole = async () => {
    setBusy(true);
    setError('');
    try {
      await api.createRole(defaultRole);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const seedCandidate = async () => {
    setBusy(true);
    setError('');
    try {
      await api.createCandidate(defaultCandidate);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  return (
    <main className="app-shell">
      <header className="hero">
        <p className="eyebrow">VR Interview Simulation</p>
        <h1>Admin Control Surface</h1>
        <p className="subtitle">
          Bootstrap roles, candidates, and session monitoring from one place.
        </p>
        <div className="actions">
          <button onClick={seedRole} disabled={busy}>Create Sample Role</button>
          <button onClick={seedCandidate} disabled={busy}>Create Sample Candidate</button>
          <button onClick={loadDashboard} disabled={busy}>Refresh Data</button>
        </div>
        {error ? <p className="error">{error}</p> : null}
      </header>

      <section className="metrics">
        <div className="metric"><span>Roles</span><strong>{counts.roles}</strong></div>
        <div className="metric"><span>Reports</span><strong>{counts.reports}</strong></div>
        <div className="metric"><span>Active Sessions</span><strong>{counts.activeSessions}</strong></div>
      </section>

      <section className="grid">
        <Card title="Roles">
          <JsonBlock value={roles.slice(0, 5)} />
        </Card>
        <Card title="Reports">
          <JsonBlock value={reports.slice(0, 5)} />
        </Card>
        <Card title="Active Sessions">
          <JsonBlock value={sessions.slice(0, 5)} />
        </Card>
      </section>
    </main>
  );
}
