# Agentic Job Search Copilot

A microservices-based AI platform that analyzes resumes, matches candidates with relevant jobs, calculates ATS scores, and finds jobs through a LangGraph agent. Users bring their own LLM API keys (OpenAI / Anthropic / Gemini).

## Architecture

| Service             | Stack                         | Port  | Responsibility                                                   |
| ------------------- | ----------------------------- | ----- | --------------------------------------------------------------- |
| `auth-service`      | FastAPI (Python)              | 8001  | Signup/login, JWT, encrypted BYO model config                   |
| `job-service`       | NestJS (TypeScript)           | 3001  | Aggregate free job APIs, search from cache, saved/applied jobs  |
| `agent-service`     | FastAPI + LangGraph (Python)  | 8002  | Job-search agent, resume parsing, ATS + hybrid match scoring    |
| `ingestion-worker`  | Python (RabbitMQ consumer)    | -     | Scheduled job ingestion, embeddings, resume processing          |
| `frontend`          | React + Vite + TS             | 5173  | Auth + 4 product pages                                          |

Shared infra: **MongoDB** (store), **Redis** (cache / rate-limit / JWT denylist), **RabbitMQ** (durable async tasks).

## Job data sources (free, no-auth public APIs)

- [Remotive](https://remotive.com/api/remote-jobs) (24h delay, must attribute)
- [Arbeitnow](https://www.arbeitnow.com/api/job-board-api)
- [Jobicy](https://jobicy.com/api/v2/remote-jobs) (rate limited)
- [RemoteOK](https://remoteok.com/api) (must credit/link back)
- [Himalayas](https://himalayas.app/jobs/api) (rate limited)

## Quick start (Docker)

```bash
cp .env.example .env
# Generate an encryption key and paste into ENCRYPTION_KEY:
#   python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
docker compose up --build
```

- Frontend: http://localhost:5173
- Auth API docs: http://localhost:8001/docs
- Agent API docs: http://localhost:8002/docs
- Job API: http://localhost:3001
- RabbitMQ console: http://localhost:15672 (guest/guest)

## Local development (per service)

Each service has its own README / scripts:

- `services/auth-service` - `uvicorn app.main:app --reload --port 8001`
- `services/agent-service` - `uvicorn app.main:app --reload --port 8002`
- `services/ingestion-worker` - `python -m app.worker`
- `services/job-service` - `npm run start:dev`
- `frontend` - `npm run dev`

## Repository layout

```
.
├── docker-compose.yml
├── .env.example
├── services/
│   ├── auth-service/        # FastAPI
│   ├── job-service/         # NestJS
│   ├── agent-service/       # FastAPI + LangGraph (+ resume/ATS)
│   └── ingestion-worker/    # Python RabbitMQ worker
└── frontend/                # React + Vite
```
