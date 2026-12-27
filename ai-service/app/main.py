from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .rag import (
    VectorKnowledgeStore,
    generate_with_groq,
    get_groq_config,
    synthesize_grounded_answer,
)
from .schemas import IndexRequest, IndexResponse, QueryRequest, QueryResponse

app = FastAPI(
    title="DevForge AI / RAG Service",
    description="Retrieval-Augmented Generation service for engineering workspace queries.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

store = VectorKnowledgeStore()


@app.get("/health")
def health():
    groq_key, groq_model = get_groq_config()
    return {
        "status": "ok",
        "service": "devforge-ai-service",
        "vector_store": store.backend_name,
        "llm_mode": "groq" if groq_key else "local-extractive-rag",
        "model": groq_model if groq_key else "tfidf-grounded-synthesizer",
    }


@app.post("/api/rag/index", response_model=IndexResponse)
def index_documents(payload: IndexRequest):
    count = store.index(payload.organization_id, payload.documents)
    return IndexResponse(
        organization_id=payload.organization_id,
        indexed_count=count,
        vector_store=store.backend_name,
    )


@app.post("/api/rag/query", response_model=QueryResponse)
async def query_knowledge(payload: QueryRequest):
    docs = store.get_documents(
        organization_id=payload.organization_id,
        project_id=payload.project_id,
        override_docs=payload.documents,
    )

    citations, processed_query, intent = store.search(
        query=payload.query,
        docs=docs,
        top_k=payload.top_k,
    )

    groq_key, groq_model = get_groq_config()
    answer = None
    mode = "local-extractive-rag"

    if groq_key and citations:
        answer = await generate_with_groq(
            query=payload.query,
            citations=citations,
            summary=payload.summary,
            api_key=groq_key,
            model=groq_model,
        )
        if answer:
            mode = f"groq:{groq_model}"

    if not answer:
        answer = synthesize_grounded_answer(
            query=payload.query,
            intent=intent,
            citations=citations,
            summary=payload.summary,
        )

    return QueryResponse(
        answer=answer,
        mode=mode,
        query_processed=processed_query,
        intent=intent,
        sources=citations,
        metadata={
            "vector_store": store.backend_name,
            "corpus_size": len(docs),
            "project_scoped": bool(payload.project_id),
        },
    )
