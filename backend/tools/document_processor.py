import asyncio
import re
from pathlib import Path


def _extract_text_sync(file_path: str) -> str:
    import fitz

    pdf_path = Path(file_path)
    if not pdf_path.exists():
        raise FileNotFoundError(f"Tax Clearance PDF not found: {file_path}")

    with fitz.open(pdf_path) as document:
        return "\n".join(page.get_text("text") for page in document)


def _find_value(text: str, label: str) -> str | None:
    pattern = rf"{re.escape(label)}\s*[:\-]?\s*([^\n\r]+)"
    match = re.search(pattern, text, flags=re.IGNORECASE)
    return match.group(1).strip() if match else None


def _extract_expiry_date(text: str) -> str | None:
    labelled_date = _find_value(text, "Expiry Date")
    if labelled_date:
        return labelled_date

    match = re.search(r"\b\d{4}[-/]\d{2}[-/]\d{2}\b|\b\d{2}[-/]\d{2}[-/]\d{4}\b", text)
    return match.group(0) if match else None


def _extract_pin(text: str) -> str | None:
    labelled_pin = _find_value(text, "PIN")
    if labelled_pin:
        return labelled_pin

    match = re.search(r"\b[A-Z0-9]{8,16}\b", text, flags=re.IGNORECASE)
    return match.group(0) if match else None


def _money_to_float(value: str) -> float | None:
    normalized = value.lower().replace(",", "").replace(" ", "")
    multiplier = 1
    if normalized.endswith("m") or "million" in normalized:
        multiplier = 1_000_000
    elif normalized.endswith("k"):
        multiplier = 1_000

    match = re.search(r"(\d+(?:\.\d+)?)", normalized)
    return float(match.group(1)) * multiplier if match else None


def _extract_annual_revenue(text: str) -> float | None:
    patterns = (
        r"(?:annual revenue|annual turnover|turnover|gross revenue|sales)\s*[:\-]?\s*(r?\s*[\d,]+(?:\.\d+)?\s*(?:m|million|k)?)",
        r"(r\s*[\d,]+(?:\.\d+)?\s*(?:m|million|k)?)\s*(?:annual revenue|annual turnover|turnover|gross revenue|sales)",
    )
    for pattern in patterns:
        match = re.search(pattern, text, flags=re.IGNORECASE)
        if match:
            return _money_to_float(match.group(1))
    return None


def _derive_tax_status(text: str) -> str:
    normalized = re.sub(r"\s+", " ", text).strip().lower()
    if any(term in normalized for term in ("expired", "invalid", "non-compliant", "non compliant")):
        return "expired"
    if any(term in normalized for term in ("tax compliance status", "valid", "compliant", "in good standing")):
        return "valid"
    return "unknown"


async def analyze_tax_pdf(file_path: str) -> dict:
    text = await asyncio.to_thread(_extract_text_sync, file_path)
    tax_status = _derive_tax_status(text)

    return {
        "tax_compliance_status": tax_status,
        "expiry_date": _extract_expiry_date(text),
        "pin": _extract_pin(text),
        "annual_revenue": _extract_annual_revenue(text),
        "keywords_found": {
            "tax_compliance_status": "tax compliance status" in text.lower(),
            "expiry_date": "expiry date" in text.lower(),
            "pin": "pin" in text.lower(),
            "annual_revenue": any(keyword in text.lower() for keyword in ("annual revenue", "annual turnover", "turnover")),
        },
        "extracted_text_preview": text[:500],
    }
