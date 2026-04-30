from typing import TypedDict

from langgraph.graph import END, StateGraph

from schemas import AuditStep
from tools import assess_bbbee_level, check_sars_status, verify_cipc


class ComplianceState(TypedDict):
    company_registration_number: str
    cipc: dict | None
    sars: dict | None
    bbbee: dict | None
    steps: list[dict]
    recommendations: list[str]


def _initial_state(company_registration_number: str) -> ComplianceState:
    return {
        "company_registration_number": company_registration_number,
        "cipc": None,
        "sars": None,
        "bbbee": None,
        "steps": [],
        "recommendations": [],
    }


async def verify_cipc_node(state: ComplianceState) -> ComplianceState:
    result = await verify_cipc(state["company_registration_number"])
    state["cipc"] = result
    state["steps"].append(
        AuditStep(
            key="cipc",
            label="CIPC",
            status=result["status"],
            summary=result["summary"],
        ).model_dump()
    )
    if result["status"] == "flagged":
        state["recommendations"].append("Confirm the company registration number on CIPC or BizPortal.")
    return state


async def check_sars_status_node(state: ComplianceState) -> ComplianceState:
    result = await check_sars_status(state["company_registration_number"])
    state["sars"] = result
    state["steps"].append(
        AuditStep(
            key="sars",
            label="SARS",
            status=result["status"],
            summary=result["summary"],
        ).model_dump()
    )
    if not result["turnover_tax_eligible"]:
        state["recommendations"].append("Review turnover tax eligibility against the 2026 R2.3 million threshold.")
    return state


async def assess_bbbee_level_node(state: ComplianceState) -> ComplianceState:
    result = await assess_bbbee_level(state["company_registration_number"])
    state["bbbee"] = result
    state["steps"].append(
        AuditStep(
            key="bbbee",
            label="B-BBEE",
            status=result["status"],
            summary=result["summary"],
        ).model_dump()
    )
    if result["status"] != "ready":
        state["recommendations"].append("Upload or renew the latest B-BBEE certificate or affidavit.")
    return state


def build_compliance_agent():
    workflow = StateGraph(ComplianceState)
    workflow.add_node("verify_cipc", verify_cipc_node)
    workflow.add_node("check_sars_status", check_sars_status_node)
    workflow.add_node("assess_bbbee_level", assess_bbbee_level_node)

    workflow.set_entry_point("verify_cipc")
    workflow.add_edge("verify_cipc", "check_sars_status")
    workflow.add_edge("check_sars_status", "assess_bbbee_level")
    workflow.add_edge("assess_bbbee_level", END)

    return workflow.compile()


compliance_agent = build_compliance_agent()


async def run_compliance_audit(company_registration_number: str) -> ComplianceState:
    return await compliance_agent.ainvoke(_initial_state(company_registration_number))
