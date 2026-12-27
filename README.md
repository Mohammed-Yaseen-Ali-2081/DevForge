# DevForge

> AI-Powered Software Engineering Workspace for managing the complete Software Development Life Cycle (SDLC) — from idea to deployment and maintenance.

DevForge unites **ForgePath** (configurable guided SDLC workflows), project & task management, engineering documentation & ADRs, release tracking, sprint meetings, real-time team chat (Socket.IO), **Engineering Score & Maturity** analytics, and a **Retrieval-Augmented Generation (RAG) AI Assistant** inside one role-based platform.

---

## Architecture

```text
DevForge/
├── frontend/                  # React 19 + Vite 8 + Tailwind CSS v4 + Router v7 + Axios + Socket.IO client
├── backend/                   # Node.js + Express + Prisma ORM + PostgreSQL + JWT RBAC + Socket.IO server
├── ai-service/                # Python 3.12 + FastAPI + TF-IDF Cosine RAG (+ optional Groq Llama & ChromaDB)
├── docs/
│   ├── requirements/          # Product overview and original requirements
│   ├── architecture/          # System architecture & Mermaid diagrams
│   ├── api/                   # REST API, RBAC matrix & Socket.IO reference
│   ├── adr/                   # Architecture Decision Records (ADRs)
│   └── testing/               # Test strategy & verified test results
├── .github/workflows/ci.yml   # GitHub Actions CI pipeline
└── docker-compose.yml         # Full-stack Docker orchestration
```

---

## Key Features

- **ForgePath Workflow Engine**: Predefined **Student**, **Startup**, and **Enterprise** SDLC templates plus custom workflow creation (restricted to `ORG_OWNER`, `MANAGER`, and `PROJECT_MANAGER`).
- **Role-Based Access Control (RBAC)**: Strictly enforced server-side across 7 roles (`ORG_OWNER`, `MANAGER`, `PROJECT_MANAGER`, `TEAM_LEAD`, `DEVELOPER`, `INTERN`, `STUDENT`) with tenant isolation per organization.
- **Project & Task Workspace**: Interactive ForgePath stage checklists, auto-advancing stages, task management linked to stages/deadlines/blockers, requirements & ADR documents with file uploads, release lifecycle, and sprint meetings.
- **Ideas Pipeline**: Submit → Review → Approve / Reject → **One-click convert to ForgePath project** (automatically seeds initial requirements doc).
- **Engineering Score & Maturity**: Live 0–100 score combining Workflow Adherence (35%), Task Delivery (25%), Deadline Performance (20%), and Docs/ADRs (20%) with maturity tiers (`Initial`, `Developing`, `Defined`, `Managed`, `Optimizing`).
- **Real-Time Collaboration**: JWT-authenticated Socket.IO rooms per organization and project for live chat, task/stage updates, and activity streams.
- **AI Engineering Assistant (RAG)**: Python FastAPI microservice providing semantic retrieval with source citations scoped strictly to the user's authorized org/project. Runs locally out-of-the-box and upgrades automatically to **Groq Llama** when `GROQ_API_KEY` is provided.
- **Deadline Alerts & Blockers**: Surfaces overdue tasks, blocked tasks/stages, and deadlines within 72 hours.

---

## Quick Start (Docker Compose)

```bash
docker compose up --build
```

Services:
- **Frontend**: `http://localhost:5173`
- **Backend API**: `http://localhost:5000` (health: `/health`)
- **AI / RAG Service**: `http://localhost:8000` (health: `/health`, docs: `/docs`)
- **PostgreSQL 16**: `localhost:5432`

---

## Local Development Setup

### 1. Database (PostgreSQL)
Start PostgreSQL locally or via Docker:
```bash
docker run -d --name devforge-postgres \
  -e POSTGRES_USER=devforge \
  -e POSTGRES_PASSWORD=devforge_dev \
  -e POSTGRES_DB=devforge \
  -p 5432:5432 postgres:16-alpine
```

### 2. Backend (`backend/`)
```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma db push
npm run prisma:seed
npm run dev
```

### 3. AI / RAG Service (`ai-service/`)
```bash
cd ai-service
cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
# Optional: pip install -r requirements-ai.txt for LangChain/ChromaDB/Groq extras
uvicorn app.main:app --reload --port 8000
```

### 4. Frontend (`frontend/`)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

---

## Demo Accounts (Seeded)

All seeded accounts in **Acme Engineering** share password: `DevForge123!`

| Role | Email | Key Permissions |
|---|---|---|
| `ORG_OWNER` | `owner@devforge.dev` | Full workspace, member roles, teams, workflows, projects |
| `PROJECT_MANAGER` | `manager@devforge.dev` | Teams, workflows, projects, approve/convert ideas |
| `TEAM_LEAD` | `lead@devforge.dev` | ForgePath stage gates, tasks, releases, meetings |
| `DEVELOPER` | `dev@devforge.dev` | Tasks, docs/ADRs, ideas, meetings, chat, AI assistant |
| `STUDENT` | `student@devforge.dev` | View workspace, submit ideas, update own tasks, chat, AI |

The `/auth/login` page includes quick-fill buttons for each demo role.

---

## Running Tests & Verification

```bash
# Backend (ESLint + Jest + Supertest against PostgreSQL)
cd backend && npm run lint && npm test

# AI Service (pytest)
cd ai-service && .venv/bin/pytest -v

# Frontend (ESLint + Vitest + production Vite build)
cd frontend && npm run lint && npm test && npm run build
```

See [docs/testing/test-plan-and-results.md](docs/testing/test-plan-and-results.md) for the full verification report.

---

## Documentation Index

- [Product Overview & Requirements](docs/requirements/product-overview.md)
- [System Architecture](docs/architecture/system-architecture.md)
- [API & Socket.IO Reference](docs/api/api-reference.md)
- [ADR-0001: Tech Stack & Modular Monorepo Architecture](docs/adr/0001-tech-stack-and-architecture.md)
- [ADR-0002: Dual-Mode RAG Pipeline & Engineering Score Model](docs/adr/0002-rag-fallback-and-scoring.md)
- [Test Plan & Verification Results](docs/testing/test-plan-and-results.md)