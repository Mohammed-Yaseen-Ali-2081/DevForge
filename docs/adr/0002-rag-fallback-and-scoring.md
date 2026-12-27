# ADR-0002: Dual-Mode RAG Pipeline & Engineering Score Model

- **Status**: Accepted
- **Date**: 2026-12-27

## Context
Teams adopting DevForge should be able to evaluate the AI Assistant immediately without mandatory paid LLM API keys or heavy GPU/vector infrastructure, while seamlessly upgrading to Groq/Llama in production. Similarly, the Engineering Score must be transparent, explainable, and reproducible.

## Decision
1. **Dual-Mode RAG Pipeline**:
   - The backend collects strictly tenant-scoped (and optionally project-scoped) documents, tasks, ForgePath stages, releases, meetings, and ideas from PostgreSQL.
   - `ai-service` applies query tokenization, stopword removal, intent detection (`blocked`, `overdue`, `decision`, `release`, `meeting`, `requirement`, `idea`, `status`), and TF-IDF cosine similarity with category intent boosts.
   - `BLOCKED_TASK` takes precedence over `OVERDUE_TASK` during document categorization so blocker queries always surface actively blocked items first.
   - When `GROQ_API_KEY` is present, retrieved context is passed to Groq's Llama model; otherwise the service produces a deterministic grounded extractive response with full source citations (`mode: "local-extractive-rag"`).
   - If `ai-service` is unreachable, the Node backend falls back to an equivalent local grounded retrieval response (`mode: "local-fallback"`).

2. **Engineering Score Formula (0–100)**:
   - Workflow Adherence: **35%** (completed stages + checklist-weighted active stages)
   - Task Delivery Rate: **25%** (weighted: `DONE=1.0`, `IN_REVIEW=0.75`, `IN_PROGRESS=0.4`)
   - Deadline Adherence: **20%** (penalizes overdue open tasks and late completions)
   - Documentation & ADRs: **20%** (document volume + presence of `REQUIREMENT` and `ARCHITECTURE`/`ADR`)
   - Maturity Tiers: `Optimizing` (≥85), `Managed` (≥70), `Defined` (≥55), `Developing` (≥35), `Initial` (<35).

## Consequences
- Zero vendor lock-in or API-key requirement for local evaluation and CI tests.
- Deterministic scoring enables automated regression testing and actionable recommendations.
