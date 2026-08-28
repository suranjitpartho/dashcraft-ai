# DashCraft AI

> Describe your dashboard. Watch it build itself.

Self-hosted, open-source alternative to PowerBI/Tableau — built for the AI era. Connect a database, describe what you want to see, and get a persistent dashboard you can evolve conversationally.

## The Problem

BI is gatekept three ways:

1. **Cost** — per-seat SaaS pricing (PowerBI, Tableau) doesn't fit small teams or internal tools.
2. **Privacy** — cloud BI means your data lives on someone else's infrastructure.
3. **Skill floor** — even OSS tools (Metabase, Superset) require manual chart-by-chart building and SQL knowledge for anything deep.

## How DashCraft AI Solves It

1. Plug in your database with read-only credentials.
2. Provide a business data dictionary for context.
3. Choose your LLM provider — Groq (default), a standard API, or Ollama for full local privacy.
4. Describe dashboards in plain language via the sidebar chat.

The agent generates SQL (with a self-healing validation loop), synthesizes charts, and lays them out on a persistent canvas — no pipeline setup, no BI specialist.

## The Key Differentiator

Unlike text-to-SQL chat boxes where charts vanish up a transient chat stream, DashCraft AI treats the dashboard as **permanent, mutable state**. The conversation happens in a sidebar while the main workspace is a living canvas: resize, restyle, reorder, and restructure charts with natural language over time.

## Who It's For

- Privacy-regulated teams (healthcare, finance) that must keep data on-prem.
- Internal ops teams wanting self-serve answers without SQL skills.
- Small companies without dedicated BI headcount.

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | FastAPI, SQLModel, PostgreSQL (app DB) |
| Target DBs | MySQL (Phase 1), read-only enforced |
| Agent Engine | LangGraph, LiteLLM |
| Frontend | React, TypeScript, TailwindCSS, Recharts |
| Infrastructure | Docker Compose |

## Getting Started

### Full stack (Docker)

```bash
cp backend/.env.example backend/.env   # fill in real values (no secrets in git)
docker compose up                      # app DB + backend + frontend
```

Open `http://localhost` for the app and `http://localhost:8000/docs` for the API.

### Native development

```bash
# Backend
cd backend && python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env                   # encrypt key + DB + LLM credentials
uvicorn app.main:app --reload

# Frontend
cd frontend && npm install && npm run dev
```

Configuration lives in environment variables — see [`backend/.env.example`](./backend/.env.example). Target-database passwords are AES-256 encrypted at rest and never stored or returned in plaintext.

## Status

Phase 1 MVP (MySQL + Dockerized foundation) is complete with the self-healing LangGraph agent and a persistent, draggable Recharts dashboard. See the [agent architecture spec](./docs/AGENT_ARCHITECTURE.md) for design details.
