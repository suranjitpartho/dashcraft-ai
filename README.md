# DashCraft AI

> Describe your dashboard. Watch it build itself.

Self-hosted, open-source alternative to PowerBI/Tableau — built for the AI era. Connect a database, describe what you want to see, and get a persistent dashboard you can evolve conversationally.

## The Problem

BI is gatekept three ways:

1. **Cost** — per-seat SaaS pricing (PowerBI, Tableau) doesn't fit small teams or internal tools.
2. **Privacy** — cloud BI means your data lives on someone else's infrastructure.
3. **Skill floor** — even OSS tools (Metabase, Superset) require manual chart-by-chart building and SQL knowledge for anything deep.

## How DashCraft AI Solves It

1. Plug in your database URL (read-only credentials).
2. Upload a business data dictionary for context.
3. Choose your LLM provider — Ollama for full local privacy, or any standard API.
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

## Status

Phase 1 MVP in progress — see [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) for milestones. Agent behavior rules live in [AGENTS.md](./AGENTS.md); LangGraph design in [docs/AGENT_ARCHITECTURE.md](./docs/AGENT_ARCHITECTURE.md).
