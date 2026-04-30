import asyncio


TURNOVER_TAX_THRESHOLD_2026 = 2_300_000


async def check_sars_status(company_registration_number: str) -> dict:
    """Mock SARS compliance check with simulated 2026 Turnover Tax threshold data."""
    await asyncio.sleep(0.45)

    simulated_turnover = 1_850_000
    turnover_tax_eligible = simulated_turnover <= TURNOVER_TAX_THRESHOLD_2026

    return {
        "status": "checked",
        "tax_clearance": "valid",
        "pin_status": "active",
        "simulated_turnover": simulated_turnover,
        "turnover_tax_threshold_2026": TURNOVER_TAX_THRESHOLD_2026,
        "turnover_tax_eligible": turnover_tax_eligible,
        "summary": (
            "SARS tax status is valid. Simulated turnover is below the 2026 "
            "Turnover Tax threshold of R2.3 million."
        ),
    }
