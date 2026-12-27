# DevForge — System Architecture

## Overview

DevForge is organized as a modular three-service monorepo backed by PostgreSQL:

1. **`frontend/`** — React 19 SPA styled with Tailwind CSS v4, routing via React Router v7, HTTP via Axios, and real-time sync via `socket.io-client`.
2. **`backend/`** — Node.js / Express REST API, Prisma ORM, JWT authentication, backend-enforced RBAC middleware, Engineering Score engine, file uploads (`multer`), and Socket.IO server.
3. **`ai-service/`** — Python 3.12 / FastAPI Retrieval-Augmented Generation (RAG) microservice with intent-aware TF-IDF cosine retrieval and optional Groq Llama LLM synthesis.

```mermaid
flowchart LR
    User["User Browser"] -->|"HTTP / WebSocket"| FE["Frontend (React + Vite / Nginx)"]
    FE -->|"REST /api/* + JWT"| BE["Backend API (Express + Prisma)"]
    FE <-->|"Socket.IO + JWT"| BE
    BE -->|"SQL / Prisma"| DB["PostgreSQL 16"]
    BE -->|"POST /api/rag/query (scoped docs)"| AI["AI Service (FastAPI RAG)"]
    AI -.->|"Optional when GROQ_API_KEY set"| Groq["Groq API (Llama)"]
```

## Multi-Tenant Isolation & Security

- Every domain record (`Team`, `Project`, `Idea`, `Document`, `ActivityLog`, `WorkflowTemplate` custom entries) is scoped by `organizationId`.
- The `authenticate` middleware resolves the JWT `sub` claim from PostgreSQL and attaches `req.user` (including `role` and `organizationId`).
- The `authorize(...roles)` middleware enforces backend RBAC independently of frontend UI hiding.
- The AI Assistant route (`POST /api/assistant/query`) retrieves **only** records the requesting user's organization (and optional project) owns before passing them to the FastAPI RAG service — preventing cross-tenant knowledge leakage.

## Core Data Model

```mermaid
erDiagram
    Organization ||--o{ User : has
    Organization ||--o{ Team : contains
    Organization ||--o{ Project : owns
    Organization ||--o{ WorkflowTemplate : customizes
    Organization ||--o{ Idea : tracks
    Team ||--o{ TeamMember : includes
    Team ||--o{ Project : executes
    WorkflowTemplate ||--o{ WorkflowStageTemplate : defines
    WorkflowTemplate ||--o{ Project : initializes
    Project ||--o{ ProjectStage : tracks
    Project ||--o{ Task : manages
    Project ||--o{ Document : stores
    Project ||--o{ Release : ships
    Project ||--o{ Meeting : schedules
    Project ||--o{ Message : broadcasts
    Project ||--o{ ActivityLog : audits
```

## ForgePath Stage Lifecycle

When a project is created from a `WorkflowTemplate` (either directly or by converting an approved `Idea`):
1. All `WorkflowStageTemplate` rows are copied into project-scoped `ProjectStage` records.
2. Stage 1 starts as `IN_PROGRESS`.
3. When a `TEAM_LEAD`, `PROJECT_MANAGER`, `MANAGER`, or `ORG_OWNER` marks a stage `COMPLETED`, the backend automatically transitions the next `UPCOMING` stage to `IN_PROGRESS`, emits `stage:updated` over Socket.IO, and writes an `ActivityLog` entry.
4. Checklist items and stage notes contribute directly to the project's **Engineering Score**.

## Real-Time Socket.IO Events

| Event | Room | Payload | Trigger |
|---|---|---|---|
| `chat:message` | `project:<id>` | `Message` with sender | `POST /api/projects/:id/messages` |
| `task:updated` | `project:<id>` | `Task` with assignee & stage | `POST /api/tasks`, `PATCH /api/tasks/:id` |
| `stage:updated` | `project:<id>` | `ProjectStage` | `PATCH /api/projects/:id/stages/:stageId` |
| `idea:updated` | `org:<id>` | `Idea` | `POST /api/ideas`, `PATCH /api/ideas/:id/review` |
| `activity:new` | `org:<id>`, `project:<id>` | `ActivityLog` | Mutating domain events |
