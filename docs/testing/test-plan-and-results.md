# DevForge — Test Plan & Verification Results

**Date**: 2026-12-27  
**Environment**: Linux (Ubuntu 24.04), Node.js v22.23.5, Python 3.12.16, PostgreSQL 16 (`postgres:16-alpine`)

---

## Automated Test Results

### 1. Backend (`backend/`)
- **Lint (`npm run lint`)**: Passed — 0 errors, 0 warnings
- **Unit & Integration Tests (`npm test` — Jest + Supertest against live PostgreSQL)**:
  - `PASS tests/scoring.test.js` (3 tests)
    - Optimal score (100 / `Optimizing`) calculation
    - Penalty calculation for overdue tasks, blocked stages/tasks, and missing docs (`Initial` + recommendations)
    - Organization maturity aggregation and empty-state handling
  - `PASS tests/api.test.js` (10 tests)
    - `GET /health`
    - `POST /api/auth/register` (org + `ORG_OWNER` + default team)
    - `POST /api/auth/login` (invalid password → `401`, valid → `200` + JWT)
    - Missing/invalid JWT rejection (`401`)
    - Backend RBAC enforcement (`STUDENT` denied `403` on custom workflows & project creation)
    - System ForgePath templates listing & custom workflow creation
    - Project creation, stage completion auto-advancing next stage, Engineering Score computation
    - Task lifecycle (including student updating own assigned task), ADR documents, releases, meetings, chat messages
    - Ideas pipeline (`SUBMITTED` → student review denied `403` → owner `APPROVED` → `CONVERTED` into project)
    - Dashboard summary, deadline alerts, and AI assistant query
  - **Result**: **2/2 suites, 13/13 tests passed**

### 2. AI / RAG Service (`ai-service/`)
- **Tests (`.venv/bin/pytest -v`)**:
  - `test_health` — PASSED
  - `test_index_and_query_blockers` — PASSED
  - `test_decision_retrieval_and_project_scoping` — PASSED
  - `test_empty_context_isolated_by_org` — PASSED
  - **Result**: **4/4 tests passed** (1 deprecation warning from Starlette's `TestClient` with `httpx`)

### 3. Frontend (`frontend/`)
- **Lint (`npm run lint`)**: Passed — 0 errors, 0 warnings (strict React 19 hook rules enabled)
- **Component Tests (`npm test` — Vitest + Testing Library)**:
  - Landing page renders with working `#how-it-works` anchor target — PASSED
  - Unauthenticated redirect from `/dashboard` to `/auth/login` — PASSED
  - Quick demo account fill on Login page — PASSED
  - Catch-all 404 `NotFound` route — PASSED
  - `ScoreRing` and `Badge` rendering — PASSED
  - **Result**: **1/1 file, 5/5 tests passed**
- **Production Build (`npm run build`)**: Passed cleanly in `821ms`

---

## Live End-to-End Integration Checks

Executed against all running services simultaneously (`postgres:5432`, `ai-service:8000`, `backend:5000`, `frontend:5173`):

1. **Auth through Vite proxy (`/api/auth/login`)**: `200 OK` for `owner@devforge.dev` and `student@devforge.dev`
2. **Dashboard & Alerts**: `200 OK` (`projects: 2`, `avgScore: 59`, `maturity: Defined`, `alerts: 3`)
3. **RBAC denial (`STUDENT` creating custom ForgePath workflow)**: `403 Forbidden`
4. **Live Express → FastAPI RAG queries (`mode: "local-extractive-rag"`)**:
   - `"What is blocking progress?"` → `intent: blocked` → #1 source: `Task: Fix payment webhook idempotency`
   - `"Which tasks are overdue?"` → `intent: overdue` → #1 source: `Task: Fix payment webhook idempotency`
   - `"What architectural decisions were made?"` → `intent: decision` → #1 source: `ADR-001: PostgreSQL for Transactional Orders`
   - `"What is the status of E-Commerce Platform?"` → `intent: status` → #1 source: `Project Status: E-Commerce Platform (ECOM)`
5. **Socket.IO Real-Time Auth & Room Join**: `{"ok": true, "room": "project:<id>"}`

---

## Browser Check Note

The landing page (`/`), `#how-it-works` anchor scroll, and `/auth/login` demo quick-fill buttons were verified in the headless browser (`http://127.0.0.1:5173/`). Note that the remote browser sandbox proxy returned HTTP 403 on `POST /api/auth/login` and `/favicon.svg` before requests reached the backend (confirmed via backend logs; `curl` and Node `fetch` against `http://127.0.0.1:5173/api/auth/login` and `/favicon.svg` both return `200 OK`). All authenticated flows were verified directly against the running proxy, backend, database, AI service, and Socket.IO server.
