import { useEffect, useState } from 'react';

import { getResume, uploadResume } from '../api';

export default function UploadResume() {
  const [file, setFile] = useState<File | null>(null);
  const [jd, setJd] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);

  useEffect(() => {
    getResume()
      .then((r) => setResult({ ats: { score: r.atsScore, feedback: r.atsFeedback }, skills: r.skills, fileName: r.fileName }))
      .catch(() => undefined);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const r = await uploadResume(file, jd || undefined);
      setResult(r);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const score = result?.ats?.score;
  const scoreClass = score == null ? '' : score >= 70 ? 'high' : score >= 45 ? 'mid' : 'low';

  return (
    <div className="page">
      <h1>Upload your resume</h1>
      <p className="muted">
        We parse your resume, extract skills, and compute an ATS score. Add a job
        description to score against a specific role.
      </p>
      <div className="two-col">
        <form className="card" onSubmit={submit}>
          <label>Resume file (PDF, DOCX, or TXT)</label>
          <input
            type="file"
            accept=".pdf,.docx,.txt"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
          <label>Optional: paste a job description</label>
          <textarea
            rows={6}
            value={jd}
            onChange={(e) => setJd(e.target.value)}
            placeholder="Paste a JD to get a targeted match score..."
          />
          {error && <div className="alert">{error}</div>}
          <button className="btn-primary" disabled={!file || busy}>
            {busy ? 'Analyzing...' : 'Analyze resume'}
          </button>
        </form>

        <div className="card">
          {!result && <div className="muted">No analysis yet.</div>}
          {result && (
            <>
              <div className="ats-head">
                <div className={`ats-score ${scoreClass}`}>
                  {score != null ? Math.round(score) : '—'}
                  <span className="ats-of">/100</span>
                </div>
                <div>
                  <div className="ats-label">ATS Score</div>
                  {result.fileName && <div className="muted small">{result.fileName}</div>}
                </div>
              </div>
              {result.ats?.feedback && (
                <p className="feedback">{result.ats.feedback}</p>
              )}
              {result.skills && result.skills.length > 0 && (
                <>
                  <div className="section-label">Detected skills</div>
                  <div className="tags">
                    {result.skills.map((s: string) => (
                      <span className="tag" key={s}>
                        {s}
                      </span>
                    ))}
                  </div>
                </>
              )}
              {result.ats?.missing_skills && result.ats.missing_skills.length > 0 && (
                <>
                  <div className="section-label">Suggested keywords to add</div>
                  <div className="tags">
                    {result.ats.missing_skills.map((s: string) => (
                      <span className="tag warn" key={s}>
                        {s}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
