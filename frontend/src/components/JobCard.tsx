import { useState } from 'react';

import { applyJob, saveJob } from '../api';

export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  url: string;
  description: string;
  tags?: string[];
  salary?: string | null;
  source: string;
  attribution?: string;
  matchScore?: number | null;
  matchedSkills?: string[];
  missingSkills?: string[];
}

export default function JobCard({ job }: { job: Job }) {
  const [state, setState] = useState<'idle' | 'saved' | 'applied'>('idle');
  const [busy, setBusy] = useState(false);

  async function doSave() {
    setBusy(true);
    try {
      await saveJob(job.id);
      setState('saved');
    } finally {
      setBusy(false);
    }
  }

  async function doApply() {
    setBusy(true);
    try {
      await applyJob(job.id);
      setState('applied');
    } finally {
      setBusy(false);
    }
  }

  const score = job.matchScore;
  const scoreClass =
    score == null ? '' : score >= 70 ? 'high' : score >= 45 ? 'mid' : 'low';

  return (
    <div className="job-card">
      <div className="job-head">
        <div>
          <h3 className="job-title">{job.title}</h3>
          <div className="job-company">
            {job.company} · {job.location}
          </div>
        </div>
        {score != null && (
          <div className={`match-badge ${scoreClass}`}>{Math.round(score)}%</div>
        )}
      </div>
      {job.salary && <div className="job-salary">{job.salary}</div>}
      {job.tags && job.tags.length > 0 && (
        <div className="tags">
          {job.tags.slice(0, 6).map((t) => (
            <span className="tag" key={t}>
              {t}
            </span>
          ))}
        </div>
      )}
      <p className="job-desc">{job.description?.slice(0, 220)}...</p>
      {job.missingSkills && job.missingSkills.length > 0 && (
        <div className="missing">
          Missing: {job.missingSkills.slice(0, 5).join(', ')}
        </div>
      )}
      <div className="job-actions">
        <a className="btn-ghost" href={job.url} target="_blank" rel="noreferrer">
          View
        </a>
        <button className="btn-ghost" onClick={doSave} disabled={busy || state !== 'idle'}>
          {state === 'saved' ? 'Saved ✓' : 'Save'}
        </button>
        <button className="btn-primary sm" onClick={doApply} disabled={busy || state === 'applied'}>
          {state === 'applied' ? 'Applied ✓' : 'Apply'}
        </button>
      </div>
      {job.attribution && <div className="attribution">{job.attribution}</div>}
    </div>
  );
}
