from typing import Literal

from pydantic import BaseModel, Field


class AuditRequest(BaseModel):
    company_registration_number: str = Field(
        min_length=4,
        examples=["2024/123456/07"],
    )


class AuditStep(BaseModel):
    key: str
    label: str
    status: Literal["pending", "checked", "ready", "flagged"]
    summary: str


class AuditResponse(BaseModel):
    company_registration_number: str
    overall_status: Literal["tender_ready", "needs_attention"]
    steps: list[AuditStep]
    recommendations: list[str]
