import math
import os
import re
from collections import Counter
from typing import Dict, List, Optional, Tuple

import httpx

from .schemas import KnowledgeDocument, SourceCitation, SummaryStats

STOPWORDS = {
    "the", "and", "for", "with", "what", "which", "who", "are", "was", "were",
    "this", "that", "from", "have", "has", "had", "our", "your", "about", "into",
    "can", "will", "should", "does", "did", "how", "when", "where", "there", "been",
    "tell", "show", "give", "list", "any", "all", "current", "currently",
}

INTENT_BOOSTS = {
    "blocked": {"BLOCKED_TASK": 0.65, "OVERDUE_TASK": 0.15},
    "overdue": {"OVERDUE_TASK": 0.65, "BLOCKED_TASK": 0.2},
    "decision": {"ADR": 0.55, "ARCHITECTURE": 0.4},
    "release": {"RELEASE": 0.55},
    "meeting": {"MEETING": 0.5},
    "status": {"PROJECT": 0.5},
    "requirement": {"REQUIREMENT": 0.5},
    "idea": {"IDEA": 0.5},
}


def tokenize(text: str) -> List[str]:
    tokens = re.findall(r"[a-z0-9]{2,}", (text or "").lower())
    return [t for t in tokens if t not in STOPWORDS]


def detect_intent(query_tokens: List[str]) -> str:
    qset = set(query_tokens)
    if qset & {"block", "blocked", "blocker", "blockers", "blocking", "stuck"}:
        return "blocked"
    if qset & {"overdue", "late", "missed", "deadline", "deadlines", "delayed"}:
        return "overdue"
    if qset & {"decision", "decisions", "adr", "architecture", "architectural", "design"}:
        return "decision"
    if qset & {"release", "releases", "deploy", "deployment", "version", "ship"}:
        return "release"
    if qset & {"meeting", "meetings", "sprint", "agenda", "retro"}:
        return "meeting"
    if qset & {"requirement", "requirements", "spec", "scope", "prd"}:
        return "requirement"
    if qset & {"idea", "ideas", "proposal", "proposals"}:
        return "idea"
    if qset & {"status", "progress", "stage", "stages", "forgepath", "score", "maturity"}:
        return "status"
    return "general"


class VectorKnowledgeStore:
    """Lightweight TF-IDF cosine vector store scoped per organization."""

    def __init__(self) -> None:
        self._org_docs: Dict[str, List[KnowledgeDocument]] = {}

    @property
    def backend_name(self) -> str:
        return "tfidf-cosine-inmemory"

    def index(self, organization_id: str, documents: List[KnowledgeDocument]) -> int:
        self._org_docs[organization_id] = list(documents)
        return len(documents)

    def get_documents(
        self,
        organization_id: str,
        project_id: Optional[str] = None,
        override_docs: Optional[List[KnowledgeDocument]] = None,
    ) -> List[KnowledgeDocument]:
        docs = override_docs if override_docs is not None else self._org_docs.get(organization_id, [])
        if project_id:
            return [d for d in docs if d.project_id == project_id]
        return docs

    def search(
        self,
        query: str,
        docs: List[KnowledgeDocument],
        top_k: int = 5,
    ) -> Tuple[List[SourceCitation], str, str]:
        q_tokens = tokenize(query)
        intent = detect_intent(q_tokens)
        if not docs:
            return [], " ".join(q_tokens), intent

        doc_tokens_list = [
            tokenize(f"{d.title} {d.title} {d.category} {d.project_name or ''} {d.content}")
            for d in docs
        ]

        # Build IDF weights across the scoped corpus
        n_docs = len(docs)
        df: Counter = Counter()
        for tokens in doc_tokens_list:
            for term in set(tokens):
                df[term] += 1

        def tfidf_vec(tokens: List[str]) -> Dict[str, float]:
            tf = Counter(tokens)
            total = max(len(tokens), 1)
            vec = {}
            for term, count in tf.items():
                idf = math.log((n_docs + 1) / (df.get(term, 0) + 1)) + 1.0
                vec[term] = (count / total) * idf
            return vec

        def cosine(v1: Dict[str, float], v2: Dict[str, float]) -> float:
            common = set(v1) & set(v2)
            dot = sum(v1[k] * v2[k] for k in common)
            norm1 = math.sqrt(sum(v * v for v in v1.values()))
            norm2 = math.sqrt(sum(v * v for v in v2.values()))
            if norm1 == 0 or norm2 == 0:
                return 0.0
            return dot / (norm1 * norm2)

        q_vec = tfidf_vec(q_tokens)
        boosts = INTENT_BOOSTS.get(intent, {})

        scored = []
        for doc, d_tokens in zip(docs, doc_tokens_list):
            sim = cosine(q_vec, tfidf_vec(d_tokens)) if q_tokens else 0.0
            boost = boosts.get(doc.category, 0.0)
            total_score = sim + boost
            scored.append((total_score, doc))

        scored.sort(key=lambda pair: pair[0], reverse=True)
        positive = [(s, d) for s, d in scored if s > 0]
        selected = (positive if positive else scored)[:top_k]

        citations = [
            SourceCitation(
                id=d.id,
                title=d.title,
                category=d.category,
                project_name=d.project_name,
                relevance=round(min(s, 1.0), 3),
                excerpt=d.content[:280].strip(),
            )
            for s, d in selected
        ]
        return citations, " ".join(q_tokens), intent


async def generate_with_groq(
    query: str,
    citations: List[SourceCitation],
    summary: Optional[SummaryStats],
    api_key: str,
    model: str,
) -> Optional[str]:
    context_blocks = [
        f"[{c.category}] {c.title}"
        + (f" ({c.project_name})" if c.project_name else "")
        + f": {c.excerpt}"
        for c in citations
    ]
    summary_line = ""
    if summary:
        summary_line = (
            f"Workspace snapshot: {summary.projects} projects, {summary.open_tasks} open tasks, "
            f"{summary.overdue_tasks} overdue, {summary.blocked_items} blocked, "
            f"avg Engineering Score {summary.avg_score}/100 ({summary.maturity})."
        )

    system_prompt = (
        "You are DevForge AI, an engineering workspace assistant. Answer concisely and accurately "
        "using ONLY the provided retrieved engineering context. Mention specific projects, tasks, "
        "owners, stages, or ADRs when relevant. If context is insufficient, state that clearly."
    )
    user_prompt = f"{summary_line}\n\nRetrieved Context:\n" + "\n".join(context_blocks) + f"\n\nQuestion: {query}"

    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={
                    "model": model,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    "temperature": 0.2,
                    "max_tokens": 500,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            return data["choices"][0]["message"]["content"].strip()
    except Exception:
        return None


def synthesize_grounded_answer(
    query: str,
    intent: str,
    citations: List[SourceCitation],
    summary: Optional[SummaryStats],
) -> str:
    sections: List[str] = []

    if summary:
        sections.append(
            f"Workspace Snapshot: {summary.projects} project(s), {summary.open_tasks} open task(s), "
            f"{summary.overdue_tasks} overdue, {summary.blocked_items} blocked item(s), "
            f"average Engineering Score {summary.avg_score}/100 ({summary.maturity})."
        )

    if not citations:
        sections.append(
            f'No matching engineering records were found for "{query}". '
            "Add requirements, ADRs, or task updates to enrich DevForge's knowledge base."
        )
        return "\n\n".join(sections)

    intent_headers = {
        "blocked": "Blockers and risks identified:",
        "overdue": "Overdue and deadline-sensitive items:",
        "decision": "Relevant architectural decisions and design records:",
        "release": "Release status and notes:",
        "meeting": "Sprint meetings and notes:",
        "requirement": "Relevant requirements and scope:",
        "idea": "Related ideas and proposals:",
        "status": "Current project and ForgePath status:",
        "general": "Most relevant engineering knowledge retrieved:",
    }
    sections.append(intent_headers.get(intent, intent_headers["general"]))

    bullets = []
    for idx, c in enumerate(citations, start=1):
        prefix = f"{idx}. [{c.category}] {c.title}"
        if c.project_name:
            prefix += f" — {c.project_name}"
        bullets.append(f"{prefix}\n   {c.excerpt}")
    sections.append("\n".join(bullets))

    return "\n\n".join(sections)


def get_groq_config() -> Tuple[str, str]:
    return os.getenv("GROQ_API_KEY", "").strip(), os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
