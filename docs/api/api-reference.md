# DevForge — API & RBAC Reference

Base URL: `http://localhost:5000/api`  
Authentication: `Authorization: Bearer <jwt>` (required for all endpoints except `/health`, `/api/auth/register`, and `/api/auth/login`).

---

## RBAC Permission Matrix

| Capability | STUDENT / INTERN | DEVELOPER | TEAM_LEAD | PROJECT_MANAGER | MANAGER | ORG_OWNER |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| View workspace, projects, workflows, ideas | Yes | Yes | Yes | Yes | Yes | Yes |
| Submit ideas, add docs/uploads, chat, AI assistant | Yes | Yes | Yes | Yes | Yes | Yes |
| Update own assigned tasks | Yes | Yes | Yes | Yes | Yes | Yes |
| Create tasks & schedule meetings | No | Yes | Yes | Yes | Yes | Yes |
| Update ForgePath stages, delete tasks, manage releases | No | No | Yes | Yes | Yes | Yes |
| Create/edit projects, teams, custom workflows, review/convert ideas | No | No | No | Yes | Yes | Yes |
| Add/update organization members & roles | No | No | No | No | Yes | Yes |

---

## Backend REST Endpoints

### Health
- `GET /health` — Service health check

### Auth (`/api/auth`)
- `POST /api/auth/register` — Create organization + `ORG_OWNER` user + default team (`{ organizationName, name, email, password }`)
- `POST /api/auth/login` — Authenticate and receive `{ token, user }`
- `GET /api/auth/me` — Get current authenticated user profile

### Organization & Teams (`/api/org`)
- `GET /api/org/organization` — Organization details and counts
- `GET /api/org/members` — List organization members
- `POST /api/org/members` — Add member (`ORG_OWNER`, `MANAGER`)
- `PATCH /api/org/members/:id` — Update member role/title (`ORG_OWNER`, `MANAGER`)
- `GET /api/org/teams` — List teams with lead and members
- `POST /api/org/teams` — Create team (`ORG_OWNER`, `MANAGER`, `PROJECT_MANAGER`)
- `PATCH /api/org/teams/:id` — Update team or appoint lead (`PROJECT_ADMIN_ROLES`)
- `POST /api/org/teams/:id/members` — Add user to team (`PROJECT_ADMIN_ROLES`)
- `DELETE /api/org/teams/:id/members/:userId` — Remove user from team (`PROJECT_ADMIN_ROLES`)

### ForgePath Workflows (`/api/workflows`)
- `GET /api/workflows` — List system + org custom templates
- `GET /api/workflows/:id` — Get template with ordered stages
- `POST /api/workflows` — Create custom template (`PROJECT_ADMIN_ROLES`)
- `PUT /api/workflows/:id` — Replace custom template stages (`PROJECT_ADMIN_ROLES`)
- `DELETE /api/workflows/:id` — Delete custom template (`PROJECT_ADMIN_ROLES`)

### Projects (`/api/projects`)
- `GET /api/projects` — List projects enriched with `engineeringScore`
- `POST /api/projects` — Create project instantiated from ForgePath template (`PROJECT_ADMIN_ROLES`)
- `GET /api/projects/:id` — Full project workspace detail
- `PATCH /api/projects/:id` — Update project metadata/status (`PROJECT_ADMIN_ROLES`)
- `DELETE /api/projects/:id` — Delete project (`PROJECT_ADMIN_ROLES`)
- `PATCH /api/projects/:id/stages/:stageId` — Update stage status, checklist, or notes (`LEADERSHIP_ROLES`)
- `GET /api/projects/:id/score` — Computed Engineering Score & maturity breakdown
- `GET /api/projects/:id/documents` — List project documents/ADRs
- `POST /api/projects/:id/documents` — Create requirement/ADR/doc
- `POST /api/projects/:id/documents/upload` — Multipart file upload (`file`, `title`, `type`)
- `POST /api/projects/:id/releases` — Create release (`LEADERSHIP_ROLES`)
- `PATCH /api/projects/:id/releases/:releaseId` — Update release status (`LEADERSHIP_ROLES`)
- `POST /api/projects/:id/meetings` — Schedule sprint meeting (`CONTRIBUTOR_ROLES`)
- `GET /api/projects/:id/messages` — List project chat messages
- `POST /api/projects/:id/messages` — Post chat message (broadcasts `chat:message`)

### Tasks (`/api/tasks`)
- `GET /api/tasks` — Filter by `projectId`, `status`, `assigneeId`, `overdue=true`
- `POST /api/tasks` — Create task (`CONTRIBUTOR_ROLES`)
- `PATCH /api/tasks/:id` — Update task (students/interns limited to own assigned tasks)
- `DELETE /api/tasks/:id` — Delete task (`LEADERSHIP_ROLES`)

### Ideas (`/api/ideas`)
- `GET /api/ideas` — List organization ideas
- `POST /api/ideas` — Submit new idea (all authenticated roles)
- `PATCH /api/ideas/:id/review` — Review (`UNDER_REVIEW` / `APPROVED` / `REJECTED`) (`PROJECT_ADMIN_ROLES`)
- `POST /api/ideas/:id/convert` — Convert `APPROVED` idea into a ForgePath project (`PROJECT_ADMIN_ROLES`)

### Dashboard & Alerts (`/api/dashboard`)
- `GET /api/dashboard/summary` — KPI stats, org maturity breakdown, project cards, recent activity
- `GET /api/dashboard/alerts` — Overdue tasks, blocked tasks, blocked stages, tasks due within 72h, approaching project deadlines

### AI Assistant (`/api/assistant`)
- `POST /api/assistant/query` — `{ query, projectId? }` → returns `{ answer, mode, intent, sources, query_processed }`

---

## AI Service Endpoints (`http://localhost:8000`)

- `GET /health` — Reports vector store and active LLM mode (`groq` vs `local-extractive-rag`)
- `POST /api/rag/index` — Pre-index knowledge documents for an organization
- `POST /api/rag/query` — Intent-aware semantic retrieval + synthesis (Groq Llama when `GROQ_API_KEY` set)
