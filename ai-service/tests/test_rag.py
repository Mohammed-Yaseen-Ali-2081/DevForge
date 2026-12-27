from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


SAMPLE_DOCS = [
    {
        "id": "doc-1",
        "title": "ADR-001: PostgreSQL for Transactional Orders",
        "category": "ADR",
        "project_id": "p-ecom",
        "project_name": "E-Commerce Platform",
        "content": "We selected PostgreSQL with Prisma ORM for ACID transactional integrity on inventory and checkout.",
    },
    {
        "id": "task-1",
        "title": "Fix payment webhook idempotency",
        "category": "BLOCKED_TASK",
        "project_id": "p-ecom",
        "project_name": "E-Commerce Platform",
        "content": "Status: BLOCKED. Blocker: Waiting on sandbox signing secret rotation from FinOps.",
    },
    {
        "id": "task-2",
        "title": "Update mobile nav styling",
        "category": "OVERDUE_TASK",
        "project_id": "p-campus",
        "project_name": "Campus Study Buddy",
        "content": "Status: IN_PROGRESS. Due yesterday (OVERDUE). Owner: Sara Patel.",
    },
]


def test_health():
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["service"] == "devforge-ai-service"


def test_index_and_query_blockers():
    idx_resp = client.post(
        "/api/rag/index",
        json={"organization_id": "org-1", "documents": SAMPLE_DOCS},
    )
    assert idx_resp.status_code == 200
    assert idx_resp.json()["indexed_count"] == 3

    query_resp = client.post(
        "/api/rag/query",
        json={"organization_id": "org-1", "query": "What is blocking the release?"},
    )
    assert query_resp.status_code == 200
    body = query_resp.json()
    assert body["intent"] == "blocked"
    assert len(body["sources"]) > 0
    assert body["sources"][0]["id"] == "task-1"
    assert "FinOps" in body["answer"]


def test_decision_retrieval_and_project_scoping():
    query_resp = client.post(
        "/api/rag/query",
        json={
            "organization_id": "org-1",
            "project_id": "p-ecom",
            "query": "What architectural decisions were made?",
            "documents": SAMPLE_DOCS,
        },
    )
    assert query_resp.status_code == 200
    body = query_resp.json()
    assert body["intent"] == "decision"
    assert all(s["project_name"] == "E-Commerce Platform" for s in body["sources"])
    assert body["sources"][0]["id"] == "doc-1"


def test_empty_context_isolated_by_org():
    query_resp = client.post(
        "/api/rag/query",
        json={"organization_id": "org-empty", "query": "Show blockers"},
    )
    assert query_resp.status_code == 200
    body = query_resp.json()
    assert body["sources"] == []
    assert "No matching engineering records" in body["answer"]
