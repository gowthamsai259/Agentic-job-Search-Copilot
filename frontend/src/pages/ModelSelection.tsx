import { useEffect, useState } from 'react';

import { getModelConfig, saveModelConfig } from '../api';

const PROVIDERS: Record<string, { label: string; models: string[] }> = {
  openai: {
    label: 'OpenAI',
    models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'gpt-4.1-mini'],
  },
  anthropic: {
    label: 'Anthropic',
    models: ['claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest'],
  },
  gemini: {
    label: 'Google Gemini',
    models: ['gemini-1.5-pro', 'gemini-1.5-flash', 'gemini-2.0-flash'],
  },
};

export default function ModelSelection() {
  const [provider, setProvider] = useState('openai');
  const [model, setModel] = useState(PROVIDERS.openai.models[0]);
  const [apiKey, setApiKey] = useState('');
  const [current, setCurrent] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getModelConfig()
      .then((c) => {
        setCurrent(c);
        setProvider(c.provider);
        setModel(c.model);
      })
      .catch(() => undefined);
  }, []);

  function onProviderChange(p: string) {
    setProvider(p);
    setModel(PROVIDERS[p].models[0]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    setError('');
    try {
      const c = await saveModelConfig(provider, model, apiKey);
      setCurrent(c);
      setApiKey('');
      setMsg('Saved. Your key is encrypted at rest and never shown again.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page narrow">
      <h1>Model selection</h1>
      <p className="muted">
        Bring your own API key. We never charge you for inference - your key is
        encrypted at rest and used only to run your searches and resume analysis.
      </p>

      {current && (
        <div className="current-config">
          Active: <strong>{PROVIDERS[current.provider]?.label || current.provider}</strong> ·{' '}
          {current.model} · key {current.api_key_masked}
        </div>
      )}

      <form className="card" onSubmit={submit}>
        <label>Provider</label>
        <select value={provider} onChange={(e) => onProviderChange(e.target.value)}>
          {Object.entries(PROVIDERS).map(([key, p]) => (
            <option key={key} value={key}>
              {p.label}
            </option>
          ))}
        </select>

        <label>Model</label>
        <select value={model} onChange={(e) => setModel(e.target.value)}>
          {PROVIDERS[provider].models.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <label>API key</label>
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder={current ? 'Enter a new key to replace the current one' : 'sk-...'}
          required
        />

        {msg && <div className="alert success">{msg}</div>}
        {error && <div className="alert">{error}</div>}
        <button className="btn-primary" disabled={busy}>
          {busy ? 'Saving...' : 'Save model config'}
        </button>
      </form>
    </div>
  );
}
