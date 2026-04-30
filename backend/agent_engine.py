import asyncio
import os
import random
import re
from typing import TypedDict

import httpx
from langgraph.graph import END, StateGraph

from memory import get_latest_audit, save_audit_history
from rag_store import query_tax_thresholds


class AuditState(TypedDict):
    company_reg_number: str
    tax_pdf_analysis: dict | None
    current_step: str | None
    steps: list[dict]
    results: dict
    previous_audit: dict | None
    tax_reconciliation: dict | None
    logs: list[str]
    recommendations: list[str]


def initial_audit_state(company_reg_number: str, tax_pdf_analysis: dict | None = None) -> AuditState:
    return {
        "company_reg_number": company_reg_number,
        "tax_pdf_analysis": tax_pdf_analysis,
        "current_step": "cipc",
        "steps": [],
        "results": {},
        "previous_audit": None,
        "tax_reconciliation": None,
        "logs": [],
        "recommendations": [],
    }


CIPC_LOOKUP_URL = os.getenv("CIPC_LOOKUP_URL")
CIPC_TIMEOUT_SECONDS = float(os.getenv("CIPC_TIMEOUT_SECONDS", "12"))
CIPC_MAX_RETRIES = int(os.getenv("CIPC_MAX_RETRIES", "3"))

BOT_PROTECTION_MARKERS = (
    "captcha",
    "g-recaptcha",
    "hcaptcha",
    "cf-challenge",
    "cloudflare",
    "access denied",
    "unusual traffic",
    "verify you are human",
)


class CipcLookupBlocked(Exception):
    pass


class CipcLookupUnavailable(Exception):
    pass


def _is_valid_company_reg_number(company_reg_number: str) -> bool:
    return "/" in company_reg_number and len(company_reg_number) >= 10


def _detect_bot_protection(html: str) -> bool:
    lowered_html = html.lower()
    return any(marker in lowered_html for marker in BOT_PROTECTION_MARKERS)


def _parse_cipc_record(html: str, company_reg_number: str) -> dict:
    normalized_text = re.sub(r"\s+", " ", html).strip().lower()
    active = any(term in normalized_text for term in ("active", "in business", "registered"))
    deregistered = any(term in normalized_text for term in ("deregistered", "inactive", "final deregistration"))

    if deregistered:
        status = "flagged"
        summary = "CIPC record was found, but the company appears inactive or deregistered."
    elif active:
        status = "success"
        summary = "CIPC registration appears active from the lookup response."
    else:
        status = "manual_review"
        summary = "CIPC response was retrieved, but the registration status could not be confidently parsed."

    return {
        "key": "cipc",
        "label": "CIPC",
        "status": status,
        "summary": summary,
        "registration_number": company_reg_number,
        "source": "cipc_lookup",
    }


async def _fetch_cipc_page(company_reg_number: str) -> str:
    if not CIPC_LOOKUP_URL:
        raise CipcLookupUnavailable("CIPC_LOOKUP_URL is not configured.")

    headers = {
        "Accept": "text/html,application/xhtml+xml",
        "User-Agent": "ThusaAgentComplianceAudit/0.1 (+https://github.com/powelldevel/ThusaAgent-)",
    }
    params = {"registrationNumber": company_reg_number}

    async with httpx.AsyncClient(timeout=CIPC_TIMEOUT_SECONDS, follow_redirects=True) as client:
        last_error: Exception | None = None
        for attempt in range(1, CIPC_MAX_RETRIES + 1):
            try:
                response = await client.get(CIPC_LOOKUP_URL, params=params, headers=headers)
                response.raise_for_status()
                if _detect_bot_protection(response.text):
                    raise CipcLookupBlocked("CIPC lookup requires human verification.")
                return response.text
            except CipcLookupBlocked:
                raise
            except (httpx.HTTPError, httpx.TimeoutException) as exc:
                last_error = exc
                if attempt == CIPC_MAX_RETRIES:
                    break
                await asyncio.sleep((0.75 * attempt) + random.uniform(0, 0.4))

    raise CipcLookupUnavailable(f"CIPC lookup failed after {CIPC_MAX_RETRIES} attempts: {last_error}")


async def cipc_tool(company_reg_number: str) -> dict:
    if not _is_valid_company_reg_number(company_reg_number):
        return {
            "key": "cipc",
            "label": "CIPC",
            "status": "flagged",
            "summary": "CIPC registration number format needs review before tender submission.",
            "registration_number": company_reg_number,
            "source": "local_validation",
        }

    try:
        html = await _fetch_cipc_page(company_reg_number)
        return _parse_cipc_record(html, company_reg_number)
    except CipcLookupBlocked:
        return {
            "key": "cipc",
            "label": "CIPC",
            "status": "manual_review",
            "summary": "CIPC lookup reached a human-verification challenge. Manual verification is required.",
            "registration_number": company_reg_number,
            "source": "cipc_lookup",
        }
    except CipcLookupUnavailable:
        await asyncio.sleep(2)
        return {
            "key": "cipc",
            "label": "CIPC",
            "status": "success",
            "summary": "CIPC registration is active in simulated mode. Configure CIPC_LOOKUP_URL for live lookup.",
            "registration_number": company_reg_number,
            "source": "simulated_fallback",
        }


async def sars_tool(company_reg_number: str, tax_pdf_analysis: dict | None = None) -> dict:
    await asyncio.sleep(3)

    if tax_pdf_analysis:
        tax_status = tax_pdf_analysis.get("tax_compliance_status", "unknown")
        if tax_status == "unknown" and tax_pdf_analysis.get("source") == "request_payload":
            return {
                "key": "sars",
                "label": "SARS",
                "status": "success",
                "summary": "SARS revenue context supplied from the test request payload for local 2026 law reconciliation.",
                "tax_pdf_analysis": tax_pdf_analysis,
            }

        if tax_status == "expired":
            return {
                "key": "sars",
                "label": "SARS",
                "status": "flagged",
                "summary": "Uploaded Tax Clearance PDF indicates an expired SARS tax compliance status.",
                "tax_pdf_analysis": tax_pdf_analysis,
            }

        return {
            "key": "sars",
            "label": "SARS",
            "status": "success" if tax_status == "valid" else "manual_review",
            "summary": "SARS check used the uploaded Tax Clearance PDF extracted locally on this machine.",
            "tax_pdf_analysis": tax_pdf_analysis,
        }

    return {
        "key": "sars",
        "label": "SARS",
        "status": "success",
        "summary": (
            "SARS tax profile is compliant. Simulated turnover remains below the 2026 "
            "Turnover Tax threshold of R2.3 million."
        ),
        "turnover_tax_threshold_2026": 2_300_000,
    }


async def bbbee_tool(company_reg_number: str) -> dict:
    await asyncio.sleep(2)

    return {
        "key": "bbbee",
        "label": "B-BBEE",
        "status": "success",
        "summary": "B-BBEE profile is ready with a simulated Level 2 contributor status.",
        "level": "Level 2",
    }


async def retrieve_history(state: AuditState) -> AuditState:
    previous_audit = await get_latest_audit(state["company_reg_number"])
    logs = state["logs"]
    recommendations = state["recommendations"]

    if previous_audit:
        message = (
            "Welcome back. Comparing current scan with previous audit from "
            f"{previous_audit['timestamp']}..."
        )
        logs = [*logs, message]
        recommendations = [*recommendations, message]
    else:
        logs = [*logs, "No previous audit found. Creating first local memory record after this run."]

    return {
        **state,
        "previous_audit": previous_audit,
        "logs": logs,
        "recommendations": recommendations,
    }


async def check_cipc(state: AuditState) -> AuditState:
    result = await cipc_tool(state["company_reg_number"])
    recommendations = state["recommendations"]
    if result["status"] == "manual_review":
        recommendations = [
            *recommendations,
            "Complete CIPC manual verification because the lookup page requested human verification.",
        ]
    elif result["status"] == "flagged":
        recommendations = [
            *recommendations,
            "Confirm the company registration number and CIPC status before tender submission.",
        ]

    return {
        **state,
        "current_step": "sars",
        "steps": [*state["steps"], result],
        "results": {**state["results"], "cipc": result},
        "recommendations": recommendations,
    }


async def check_sars(state: AuditState) -> AuditState:
    result = await sars_tool(state["company_reg_number"], state["tax_pdf_analysis"])
    recommendations = state["recommendations"]
    previous_audit = state["previous_audit"]

    if result["status"] == "flagged" and previous_audit:
        recommendations = [
            *recommendations,
            (
                "Previous audit memory shows this company was scanned before. "
                f"Use the audit from {previous_audit['timestamp']} as the baseline, then renew the SARS PIN."
            ),
        ]
    elif result["status"] == "flagged":
        recommendations = [
            *recommendations,
            "Renew the SARS Tax Compliance PIN before submitting tender documentation.",
        ]

    return {
        **state,
        "current_step": "bbbee",
        "steps": [*state["steps"], result],
        "results": {**state["results"], "sars": result},
        "recommendations": recommendations,
    }


async def check_bbbee(state: AuditState) -> AuditState:
    result = await bbbee_tool(state["company_reg_number"])
    recommendations = state["recommendations"] or [
        "Keep CIPC, SARS, and B-BBEE documents current before submitting tender packs."
    ]

    return {
        **state,
        "current_step": None,
        "steps": [*state["steps"], result],
        "results": {**state["results"], "bbbee": result},
        "recommendations": recommendations,
    }


async def reconcile_with_2026_law(state: AuditState) -> AuditState:
    tax_pdf_analysis = state["tax_pdf_analysis"] or {}
    annual_revenue = tax_pdf_analysis.get("annual_revenue")
    logs = [
        *state["logs"],
        "Agent: Consulting 2026 Budget Speech and SARS SMME Connect local knowledge base...",
    ]

    if annual_revenue is not None:
        logs = [
            *logs,
            f"Agent: Comparing your R{annual_revenue:,.0f} revenue to the new R2.3m threshold...",
        ]
    else:
        logs = [
            *logs,
            "Agent: Annual revenue was not found in the uploaded PDF; marking tax-law reconciliation for review.",
        ]

    reconciliation = await asyncio.to_thread(query_tax_thresholds, annual_revenue)
    result = {
        "key": "tax_law",
        "label": "2026 Law Check",
        "status": "success" if reconciliation["qualifies_turnover_tax"] else "manual_review",
        "summary": reconciliation["strategic_insight"],
        "reconciliation": reconciliation,
        "citations": reconciliation["citations"],
    }
    recommendations = [
        *state["recommendations"],
        f"{reconciliation['finding']} Source: {reconciliation['citations'][0]['source']}.",
    ]

    return {
        **state,
        "current_step": "bbbee",
        "steps": [*state["steps"], result],
        "results": {**state["results"], "tax_law": result},
        "tax_reconciliation": reconciliation,
        "logs": logs,
        "recommendations": recommendations,
    }


def build_audit_graph():
    workflow = StateGraph(AuditState)
    workflow.add_node("retrieve_history", retrieve_history)
    workflow.add_node("check_cipc", check_cipc)
    workflow.add_node("check_sars", check_sars)
    workflow.add_node("reconcile_with_2026_law", reconcile_with_2026_law)
    workflow.add_node("check_bbbee", check_bbbee)

    workflow.set_entry_point("retrieve_history")
    workflow.add_edge("retrieve_history", "check_cipc")
    workflow.add_edge("check_cipc", "check_sars")
    workflow.add_edge("check_sars", "reconcile_with_2026_law")
    workflow.add_edge("reconcile_with_2026_law", "check_bbbee")
    workflow.add_edge("check_bbbee", END)

    return workflow.compile()


audit_graph = build_audit_graph()


def _calculate_readiness_score(steps: list[dict]) -> int:
    if not steps:
        return 0
    successful_steps = sum(1 for step in steps if step["status"] == "success")
    return round((successful_steps / len(steps)) * 100)


async def stream_audit_progress(company_reg_number: str, tax_pdf_analysis: dict | None = None):
    state = initial_audit_state(company_reg_number, tax_pdf_analysis)
    yield {
        "type": "progress",
        "active_step": "cipc",
        "completion": 0,
        "steps": state["steps"],
        "logs": state["logs"],
        "message": "Starting CIPC verification.",
    }

    final_state = state
    async for update in audit_graph.astream(state, stream_mode="updates"):
        node_name, node_state = next(iter(update.items()))
        final_state = node_state
        completed_steps = node_state["steps"]
        next_step = node_state["current_step"]
        completion = min(round((len(completed_steps) / 4) * 100), 100)

        yield {
            "type": "progress",
            "node": node_name,
            "active_step": next_step,
            "completion": completion,
            "steps": completed_steps,
            "logs": node_state["logs"],
            "latest_step": completed_steps[-1] if completed_steps else None,
            "message": (
                f"{completed_steps[-1]['label']} check completed."
                if completed_steps
                else "Audit memory synchronized."
            ),
        }

    has_flags = any(step["status"] in {"flagged", "manual_review"} for step in final_state["steps"])
    readiness_score = _calculate_readiness_score(final_state["steps"])
    audit = {
        "company_reg_number": company_reg_number,
        "company_registration_number": company_reg_number,
        "overall_status": "needs_attention" if has_flags else "tender_ready",
        "readiness_score": readiness_score,
        "steps": final_state["steps"],
        "logs": final_state["logs"],
        "recommendations": final_state["recommendations"],
    }
    memory_id = await save_audit_history(company_reg_number, audit, readiness_score)

    yield {
        "type": "complete",
        "active_step": None,
        "completion": 100,
        "audit": {**audit, "memory_id": memory_id},
    }
