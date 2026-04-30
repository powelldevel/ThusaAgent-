import os
import json
import tempfile
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from agent import run_compliance_audit
from agent_engine import stream_audit_progress
from schemas import AuditRequest, AuditResponse
from tools.document_processor import analyze_tax_pdf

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


class LiveAuditRequest(BaseModel):
    company_reg_number: str = Field(min_length=4, examples=["2024/123456/07"])
    tax_pdf_analysis: dict | None = None


class AgentRunRequest(BaseModel):
    company_reg_number: str = Field(min_length=4, examples=["2024/123456/07"])
    revenue: float | None = Field(default=None, ge=0, examples=[500000])


@app.post("/api/audit")
async def stream_audit(payload: LiveAuditRequest) -> StreamingResponse:
    async def event_stream():
        async for event in stream_audit_progress(payload.company_reg_number, payload.tax_pdf_analysis):
            yield f"{json.dumps(event)}\n"

    return StreamingResponse(event_stream(), media_type="application/x-ndjson")


@app.post("/api/v1/agent-run")
async def run_agent_once(payload: AgentRunRequest) -> dict:
    tax_pdf_analysis = (
        {
            "tax_compliance_status": "unknown",
            "annual_revenue": payload.revenue,
            "source": "request_payload",
        }
        if payload.revenue is not None
        else None
    )

    final_event = None
    async for event in stream_audit_progress(payload.company_reg_number, tax_pdf_analysis):
        final_event = event

    return final_event["audit"] if final_event else {"error": "Agent did not return a result."}


@app.post("/api/analyze-tax-pdf")
async def analyze_uploaded_tax_pdf(file: UploadFile = File(...)) -> dict:
    suffix = Path(file.filename or "tax-clearance.pdf").suffix or ".pdf"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temporary_file:
        temporary_file.write(await file.read())
        temporary_path = temporary_file.name

    try:
        return await analyze_tax_pdf(temporary_path)
    finally:
        Path(temporary_path).unlink(missing_ok=True)
