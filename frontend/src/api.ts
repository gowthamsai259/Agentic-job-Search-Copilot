const AUTH_URL = import.meta.env.VITE_AUTH_URL || 'http://localhost:8001';
const AGENT_URL = import.meta.env.VITE_AGENT_URL || 'http://localhost:8002';
const JOB_URL = import.meta.env.VITE_JOB_URL || 'http://localhost:3001';

export const endpoints = { AUTH_URL, AGENT_URL, JOB_URL };

function authHeader(): Record<string, string> {
  const token = localStorage.getItem('access_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || body.message || detail;
    } catch {
      /* ignore */
    }
    throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

// --- Auth ---
export async function signup(email: string, password: string) {
  const res = await fetch(`${AUTH_URL}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return handle<{ access_token: string; refresh_token: string }>(res);
}

export async function login(email: string, password: string) {
  const res = await fetch(`${AUTH_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return handle<{ access_token: string; refresh_token: string }>(res);
}

export async function logout() {
  await fetch(`${AUTH_URL}/auth/logout`, {
    method: 'POST',
    headers: { ...authHeader() },
  }).catch(() => undefined);
}

export async function getMe() {
  const res = await fetch(`${AUTH_URL}/auth/me`, { headers: { ...authHeader() } });
  return handle<{ id: string; email: string }>(res);
}

// --- Model config ---
export interface ModelConfig {
  provider: string;
  model: string;
  api_key_masked: string;
}

export async function getModelConfig() {
  const res = await fetch(`${AUTH_URL}/model-config`, { headers: { ...authHeader() } });
  return handle<ModelConfig>(res);
}

export async function saveModelConfig(provider: string, model: string, apiKey: string) {
  const res = await fetch(`${AUTH_URL}/model-config`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify({ provider, model, api_key: apiKey }),
  });
  return handle<ModelConfig>(res);
}

// --- Resume ---
export async function uploadResume(file: File, jobDescription?: string) {
  const form = new FormData();
  form.append('file', file);
  if (jobDescription) form.append('job_description', jobDescription);
  const res = await fetch(`${AGENT_URL}/resume/upload`, {
    method: 'POST',
    headers: { ...authHeader() },
    body: form,
  });
  return handle<any>(res);
}

export async function getResume() {
  const res = await fetch(`${AGENT_URL}/resume`, { headers: { ...authHeader() } });
  return handle<any>(res);
}

// --- Jobs ---
export async function getStats() {
  const res = await fetch(`${JOB_URL}/jobs/stats`, { headers: { ...authHeader() } });
  return handle<{ saved: number; applied: number; total: number }>(res);
}

export async function getList(kind: 'saved' | 'applied') {
  const res = await fetch(`${JOB_URL}/jobs/${kind}`, { headers: { ...authHeader() } });
  return handle<any[]>(res);
}

export async function saveJob(jobId: string) {
  const res = await fetch(`${JOB_URL}/jobs/${encodeURIComponent(jobId)}/save`, {
    method: 'POST',
    headers: { ...authHeader() },
  });
  return handle<any>(res);
}

export async function applyJob(jobId: string) {
  const res = await fetch(`${JOB_URL}/jobs/${encodeURIComponent(jobId)}/apply`, {
    method: 'POST',
    headers: { ...authHeader() },
  });
  return handle<any>(res);
}

// --- Agent SSE (POST + auth header => fetch streaming) ---
export interface SSEHandlers {
  onStatus?: (msg: string) => void;
  onResults?: (jobs: any[]) => void;
  onSummary?: (delta: string) => void;
  onError?: (msg: string) => void;
  onDone?: () => void;
}

export async function agentSearch(prompt: string, handlers: SSEHandlers, signal?: AbortSignal) {
  const res = await fetch(`${AGENT_URL}/agent/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify({ prompt }),
    signal,
  });
  if (!res.ok || !res.body) {
    handlers.onError?.(`Request failed (${res.status})`);
    return;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() || '';
    for (const evt of events) {
      const lines = evt.split('\n');
      let event = 'message';
      let data = '';
      for (const line of lines) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        else if (line.startsWith('data:')) data += line.slice(5).trim();
      }
      if (!data) continue;
      let parsed: any;
      try {
        parsed = JSON.parse(data);
      } catch {
        parsed = { message: data };
      }
      if (event === 'status') handlers.onStatus?.(parsed.message);
      else if (event === 'results') handlers.onResults?.(parsed.jobs || []);
      else if (event === 'summary') handlers.onSummary?.(parsed.delta || '');
      else if (event === 'error') handlers.onError?.(parsed.message);
      else if (event === 'done') handlers.onDone?.();
    }
  }
}
