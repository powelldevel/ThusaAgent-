import os

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from agent import run_compliance_audit
from schemas import AuditRequest, AuditResponse

load_dotenv()

app = FastAPI(
    title="ThusaAgent API",
    description="Agentic compliance audits for South African tender readiness.",
    version="0.1.0",
)

frontend_origin = os.getenv("FRONTEND_ORIGIN", "http://127.0.0.1:5173")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[frontend_origin, "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health_check() -> dict:
    return {"status": "ok", "service": "thusa-agent-api"}


@app.post("/api/v1/audit", response_model=AuditResponse)
async def start_audit(payload: AuditRequest) -> AuditResponse:
    result = await run_compliance_audit(payload.company_registration_number)
    has_flags = any(step["status"] == "flagged" for step in result["steps"])

    recommendations = result["recommendations"] or [
        "Keep CIPC, SARS, and B-BBEE documents current before submitting tender packs."
    ]

    return AuditResponse(
        company_registration_number=payload.company_registration_number,
        overall_status="needs_attention" if has_flags else "tender_ready",
        steps=result["steps"],
        recommendations=recommendations,
    )
