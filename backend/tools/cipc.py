import asyncio


async def verify_cipc(company_registration_number: str) -> dict:
    """Mock CIPC lookup. Replace with CIPC/BizPortal integration later."""
    await asyncio.sleep(0.35)

    is_valid_format = "/" in company_registration_number and len(company_registration_number) >= 10
    return {
        "status": "checked" if is_valid_format else "flagged",
        "registered_name": "Thusa Trading (Pty) Ltd" if is_valid_format else None,
        "registration_number": company_registration_number,
        "active": is_valid_format,
        "summary": (
            "CIPC registration appears active and format is valid."
            if is_valid_format
            else "CIPC registration number format needs review."
        ),
    }
