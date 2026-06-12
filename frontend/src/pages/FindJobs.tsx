import { useRef, useState } from 'react';

import { agentSearch } from '../api';
import JobCard, { Job } from '../components/JobCard';

const EXAMPLES = [
  'Remote senior Python backend roles with FastAPI',
  'Frontend React jobs that mention TypeScript and remote',
  'Machine learning engineer positions, remote friendly',
];

export default function FindJobs() {
  const [prompt, setPrompt] = useState('');
  const [status, setStatus] = useState('');
  const [summary, setSummary] = useState('');
  const [jobs, setJobs] = useState<Job[]>([]);
  const [running, setRunning] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  async function run(p: string) {
    if (!p.trim() || running) return;
    setRunning(true);
    setSummary('');
    setJobs([]);
    setStatus('Starting...');
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      await agentSearch(
        p,
        {
          onStatus: (m) => setStatus(m),
          onResults: (j) => setJobs(j as Job[]),
          onSummary: (d) => setSummary((s) => s + d),
          onError: (m) => setStatus(`Error: ${m}`),
          onDone: () => setStatus(''),
        },
        controller.signal,
      );
    } catch (err) {
      setStatus(`Error: ${(err as Error).message}`);
    } finally {
      setRunning(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    run(prompt);
  }

  return (
    <div className="find-layout">
      <aside className="find-left">
        <h2>Find jobs</h2>
        <p className="muted">
          Describe the role you want. The agent searches live job boards and ranks
          results against your resume.
        </p>
        <form onSubmit={submit}>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. Remote senior backend engineer, Python + AWS"
            rows={5}
          />
          <button className="btn-primary full" disabled={running}>
            {running ? 'Searching...' : 'Search jobs'}
          </button>
        </form>
        <div className="examples">
          <div className="muted small">Try:</div>
          {EXAMPLES.map((ex) => (
            <button key={ex} className="example" onClick={() => { setPrompt(ex); run(ex); }}>
              {ex}
            </button>
          ))}
        </div>
        {status && <div className="status-pill">{status}</div>}
        {summary && (
          <div className="summary-box">
            <div className="summary-title">Copilot summary</div>
            <div className="summary-text">{summary}</div>
          </div>
        )}
      </aside>
      <section className="find-right">
        {jobs.length === 0 && !running && (
          <div className="empty">
            <div className="empty-icon">🔍</div>
            <p>Your matched jobs will appear here.</p>
          </div>
        )}
        <div className="job-grid">
          {jobs.map((job) => (
            <JobCard key={job.id} job={job} />
          ))}
        </div>
      </section>
    </div>
  );
}
