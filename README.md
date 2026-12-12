# DashCraft AI

> Describe your dashboard. Watch it build itself.

Self-hosted, open-source BI for the AI era. Connect a read-only database, describe
what you want to see, and the agent writes the SQL, builds the charts, and keeps a
persistent dashboard you can evolve in plain language.

- **No per-seat pricing** — run it yourself.
- **No SQL required** — the agent handles grouping, aggregation, and self-healing queries.
- **Private by default** — accounts, encrypted credentials, and an optional fully local LLM.

---

## Features

- **Conversational dashboarding** — chat in the sidebar; the agent generates read-only
  SQL, validates it, and adds rendered widgets to the canvas.
- **Persistent canvas** — widgets, data, and positions live in the app database and
  survive refreshes. The dashboard is state, not a chat log.
- **`@` mention editing** — `@Risk Score Distribution convert to horizontal bar` produces a
  reviewable proposal (preview + change list) before it replaces the chart.
- **Slash commands** — `/edit`, `/remove`, `/rename`, `/refresh`, `/theme`, `/filter`,
  `/publish` handle common actions without the LLM.
- **Slicers** — column-bound filters (multi-select, date, numeric range) applied server-side
  with parameterized SQL.
- **Data dictionary** — describe tables and columns once; the agent uses those meanings.
- **Charts** — bar, stacked bar, horizontal bar, stacked horizontal, line, pie, table, stat.
- **Public links** — publish a read-only dashboard at `/p/{slug}`.
- **Accounts** — email/password with Argon2id, rotating refresh cookies, per-user isolation;
  optional Google sign-in.

---

## Architecture

```mermaid
flowchart LR
  UI[React SPA] -->|JWT + cookies| API[FastAPI]
  API --> AppDB[(PostgreSQL\napp data)]
  API --> Agent[LangGraph agent]
  Agent -->|read-only SQL| Target[(MySQL\ntarget data)]
  Agent --> LLM[Groq / Ollama]
```

| Layer | Technology |
|---|---|
| Backend | FastAPI, SQLModel, PostgreSQL |
| Agent | LangGraph, LiteLLM |
| Target databases | MySQL (read-only, bounded queries) |
| Frontend | React, TypeScript, Tailwind, shadcn/ui, Recharts |
| Deployment | Docker Compose |

---

## Quick start (Docker)

**Prerequisites:** Docker with Compose.

```bash
git clone https://github.com/suranjitpartho/dashcraft-ai.git
cd dashcraft-ai

cp backend/.env.example backend/.env
```

Edit `backend/.env` and set at least:

```env
ENCRYPTION_KEY=<generate below>
LLM_PROVIDER=groq
GROQ_API_KEY=<your key from console.groq.com>
```

Generate the encryption key (no extra dependencies needed):

```bash
python3 -c "import base64,os; print(base64.urlsafe_b64encode(os.urandom(32)).decode())"
```

Start everything:

```bash
docker compose up --build
```

- App: **http://localhost:3000**
- API docs: **http://localhost:8000/docs**

On first visit, **create an account**. It becomes the owner of any pre-existing data.
Set `ALLOW_REGISTRATION=false` in `backend/.env` afterwards to close sign-up.

---

## Native development

```bash
# Backend
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # set ENCRYPTION_KEY and LLM credentials
uvicorn app.main:app --reload # http://localhost:8000

# Frontend (new terminal)
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

The frontend calls `VITE_API_BASE_URL` (default `http://localhost:8000`).

---

## Environment variables

Set these in `backend/.env`. Secrets are read from the environment only.

| Variable | Default | Purpose |
|---|---|---|
| `DB_HOST` / `DB_PORT` | `localhost` / `5432` | App PostgreSQL (Compose overrides to `db`). |
| `DB_USER` / `DB_PASSWORD` / `DB_NAME` | `postgres` / — / `dashcraft` | App database credentials. |
| `ENCRYPTION_KEY` | — | **Required.** Fernet key for stored target-DB passwords. |
| `JWT_SECRET` | derived from `ENCRYPTION_KEY` | Set explicitly in production. |
| `LLM_PROVIDER` | `groq` | `groq` or `ollama`. |
| `LLM_MODEL` | `openai/gpt-oss-120b` | Model name for the provider. |
| `GROQ_API_KEY` | — | Required when `LLM_PROVIDER=groq`. |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Used when `LLM_PROVIDER=ollama`. |
| `CORS_ORIGINS` | `http://localhost:5173` | Allowed browser origin(s), comma-separated. |
| `ALLOW_REGISTRATION` | `true` | Set `false` to disable new sign-ups. |
| `COOKIE_SECURE` | `false` | Set `true` behind HTTPS. |
| `ACCESS_TOKEN_MINUTES` | `15` | Access token lifetime. |
| `REFRESH_TOKEN_DAYS` | `30` | Refresh cookie lifetime. |
| `FRONTEND_URL` | `http://localhost:5173` | Where OAuth returns the browser. |

### Optional: Google sign-in

1. Create an **OAuth client ID** (type *Web application*) in
   [Google Cloud Console](https://console.cloud.google.com/apis/credentials).
2. Add the authorized redirect URI: `http://localhost:8000/auth/google/callback`
   (use your public HTTPS URL in production).
3. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI`, then restart.

The "Continue with Google" button appears automatically when configured. No shared client ID
is bundled — every deployment uses its own.

---

## Using it

1. **Data** tab → add a database (read-only MySQL credentials recommended).
2. Load its schema and fill in the **data dictionary** (what tables and columns mean).
3. **Canvas** tab → create a dashboard bound to that connection.
4. Ask for charts, for example:
   - `Show total patients by year and gender as a stacked bar`
   - `Top 5 highest risk patients as a table`
5. Refine with `@`:
   - `@Patients by Year and Gender convert to horizontal stacked`
   - `@Total Patients retitle as "Active Patients"`

Every chart also has an edit drawer (title, caption, SQL) and can be dragged or resized.

---

## Project structure

```
backend/
  app/
    agents/        LangGraph flow, prompts, LLM wrapper
    api/routes/    auth, connections, dashboards, agent, public
    connectors/    MySQL connector, read-only guard, filter injection
    core/          config, database, encryption, auth, ownership
    models/        SQLModel tables
  tests/           pytest suite
frontend/
  src/
    api/           typed API client (token refresh)
    components/    canvas, chat, data, auth, widget editor, shadcn ui
    context/       app state + auth providers
    lib/           chart shaping, filters, dictionary, mentions
    state/         domain hooks (dashboards, connections, chat, filters)
    widgets/       chart renderers
docs/
  AGENT_ARCHITECTURE.md
```

---

## Testing

```bash
# Backend
cd backend && source .venv/bin/activate
python -m pytest tests -q

# Frontend
cd frontend
npm run build
npm run lint
```

---

## Status & roadmap

The core product is complete: agentic dashboarding, per-user accounts, slicers, data
dictionary, theming, public links, and Docker deployment.

Next up:

- Ollama activation for a fully local, private LLM path
- Cascading slicers, URL-synced filters, cross-filter on click
- Connection pooling and a background job queue for large refreshes

---

## License

MIT — see [LICENSE](./LICENSE).
