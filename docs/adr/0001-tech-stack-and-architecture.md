# ADR-0001: Technology Stack & Modular Monorepo Architecture

- **Status**: Accepted
- **Date**: 2026-12-27

## Context
DevForge requires a collaborative web UI, strongly typed relational persistence for projects/workflows/RBAC, real-time team communication, and a Python-based RAG AI microservice.

## Decision
- **Repository layout**: Single monorepo containing `frontend/`, `backend/`, `ai-service/`, and `docs/`.
- **Frontend**: React 19, Vite 8, Tailwind CSS v4, React Router v7, Axios, `socket.io-client`, `lucide-react`.
- **Backend**: Node.js 22, Express 4, Prisma ORM 6, PostgreSQL 16, JWT (`jsonwebtoken`), `bcryptjs`, Zod request validation, Socket.IO 4.
- **AI Service**: Python 3.12, FastAPI, Pydantic v2, httpx.
- **Testing & CI**: Jest + Supertest (backend), pytest (AI service), Vitest + Testing Library (frontend), orchestrated by GitHub Actions and Docker Compose.

## Consequences
- Clear separation of concerns between transactional SDLC APIs and Python AI/RAG computation.
- Single `docker compose up --build` brings up the entire stack consistently.
- Optional heavy AI dependencies (`langchain`, `chromadb`) remain isolated in `ai-service/requirements-ai.txt`.
