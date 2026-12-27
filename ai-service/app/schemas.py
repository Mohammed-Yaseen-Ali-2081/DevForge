from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class KnowledgeDocument(BaseModel):
    id: str
    title: str
    category: str = "GENERAL"
    content: str
    project_id: Optional[str] = None
    project_name: Optional[str] = None


class SummaryStats(BaseModel):
    projects: int = 0
    open_tasks: int = 0
    overdue_tasks: int = 0
    blocked_items: int = 0
    avg_score: int = 0
    maturity: str = "Initial"


class IndexRequest(BaseModel):
    organization_id: str
    documents: List[KnowledgeDocument] = Field(default_factory=list)


class IndexResponse(BaseModel):
    organization_id: str
    indexed_count: int
    vector_store: str


class QueryRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=1500)
    organization_id: str
    project_id: Optional[str] = None
    documents: Optional[List[KnowledgeDocument]] = None
    summary: Optional[SummaryStats] = None
    top_k: int = Field(default=5, ge=1, le=12)


class SourceCitation(BaseModel):
    id: str
    title: str
    category: str
    project_name: Optional[str] = None
    relevance: float
    excerpt: str


class QueryResponse(BaseModel):
    answer: str
    mode: str
    query_processed: str
    intent: str
    sources: List[SourceCitation] = Field(default_factory=list)
    metadata: Dict[str, Any] = Field(default_factory=dict)
