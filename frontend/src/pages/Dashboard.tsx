import { useEffect, useState } from 'react';

import { getList, getStats } from '../api';

export default function Dashboard() {
  const [stats, setStats] = useState({ saved: 0, applied: 0, total: 0 });
  const [saved, setSaved] = useState<any[]>([]);
  const [applied, setApplied] = useState<any[]>([]);

  useEffect(() => {
    getStats().then(setStats).catch(() => undefined);
    getList('saved').then(setSaved).catch(() => undefined);
    getList('applied').then(setApplied).catch(() => undefined);
  }, []);

  return (
    <div className="page">
      <h1>Dashboard</h1>
      <div className="stat-row">
        <div className="stat-card">
          <div className="stat-num">{stats.saved}</div>
          <div className="stat-label">Saved jobs</div>
        </div>
        <div className="stat-card">
          <div className="stat-num">{stats.applied}</div>
          <div className="stat-label">Applied</div>
        </div>
        <div className="stat-card">
          <div className="stat-num">{stats.total}</div>
          <div className="stat-label">Total tracked</div>
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <h2>Saved</h2>
          {saved.length === 0 && <div className="muted">Nothing saved yet.</div>}
          {saved.map((uj) => (
            <ListRow key={uj.jobId} uj={uj} />
          ))}
        </div>
        <div className="card">
          <h2>Applied</h2>
          {applied.length === 0 && <div className="muted">No applications yet.</div>}
          {applied.map((uj) => (
            <ListRow key={uj.jobId} uj={uj} />
          ))}
        </div>
      </div>
    </div>
  );
}

function ListRow({ uj }: { uj: any }) {
  const job = uj.jobSnapshot || {};
  return (
    <div className="list-row">
      <div>
        <div className="list-title">{job.title}</div>
        <div className="muted small">
          {job.company} · {job.location}
        </div>
      </div>
      {job.url && (
        <a className="btn-ghost sm" href={job.url} target="_blank" rel="noreferrer">
          View
        </a>
      )}
    </div>
  );
}
