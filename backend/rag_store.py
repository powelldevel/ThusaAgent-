import math
import re
from pathlib import Path


VECTOR_STORE_PATH = Path(__file__).parent / "data" / "vector_store"
COLLECTION_NAME = "sars_2026_tax_rules"
EMBEDDING_DIMENSIONS = 384

SEED_TAX_KNOWLEDGE = [
    {
        "id": "sars-smme-connect-issue-14-turnover-tax",
        "source": "SARS SMME Connect Issue 14",
        "url": "https://www.sars.gov.za/businesses-and-employers/small-businesses-taxpayers/smme-connect-issue-14-april-2026/",
        "text": (
            "Budget 2026 expanded Turnover Tax to include businesses with sales of up to R2.3 million. "
            "The first R600 000 of turnover is tax free at 0%. Businesses earning R2.3 million or less "
            "should check whether they qualify for the simplified Turnover Tax regime."
        ),
    },
    {
        "id": "sars-budget-2026-faq-vat-threshold",
        "source": "SARS Budget 2026 Frequently Asked Questions",
        "url": "https://www.sars.gov.za/about/sars-tax-and-customs-system/budget/budget-2026-frequently-asked-questions/",
        "text": (
            "From 1 April 2026 the compulsory VAT registration threshold increased from R1 million "
            "to R2.3 million per annum. The voluntary VAT registration threshold increased to R120 000."
        ),
    },
    {
        "id": "sars-sbc-tax-free-threshold-2026",
        "source": "SARS Companies, Trusts and Small Business Corporations",
        "url": "https://www.sars.gov.za/tax-rates/income-tax/companies-trusts-and-small-business-corporations-sbc/",
        "text": (
            "For Small Business Corporations in years of assessment ending between 1 April 2026 "
            "and 31 March 2027, taxable income from R1 to R99 000 is taxed at 0%. The next "
            "bracket from R99 001 to R365 000 is taxed at 7% above R99 000."
        ),
    },
    {
        "id": "sars-turnover-tax-rates-2026",
        "source": "SARS Turnover Tax",
        "url": "https://www.sars.gov.za/types-of-tax/turnover-tax/",
        "text": (
            "For the 2026/27 year of assessment, Turnover Tax applies at 0% from R0 to R600 000, "
            "1% above R600 000 up to R950 000, R3 500 plus 2% above R950 000 up to R1.4 million, "
            "and R12 500 plus 3% above R1.4 million up to R2.3 million."
        ),
    },
]


def embed_text(text: str) -> list[float]:
    vector = [0.0] * EMBEDDING_DIMENSIONS
    tokens = re.findall(r"[a-z0-9.]+", text.lower())

    for token in tokens:
        index = hash(token) % EMBEDDING_DIMENSIONS
        vector[index] += 1.0

    magnitude = math.sqrt(sum(value * value for value in vector))
    if magnitude == 0:
        return vector

    return [value / magnitude for value in vector]


def get_collection():
    import chromadb

    client = chromadb.PersistentClient(path=str(VECTOR_STORE_PATH))
    return client.get_or_create_collection(name=COLLECTION_NAME)


def ensure_seed_knowledge() -> None:
    collection = get_collection()
    existing_count = collection.count()
    if existing_count:
        return

    collection.add(
        ids=[item["id"] for item in SEED_TAX_KNOWLEDGE],
        documents=[item["text"] for item in SEED_TAX_KNOWLEDGE],
        embeddings=[embed_text(item["text"]) for item in SEED_TAX_KNOWLEDGE],
        metadatas=[
            {"source": item["source"], "url": item["url"]}
            for item in SEED_TAX_KNOWLEDGE
        ],
    )


def query_tax_thresholds(revenue: float | None) -> dict:
    ensure_seed_knowledge()
    revenue_context = f"company revenue R{revenue:,.0f}" if revenue is not None else "company revenue unknown"
    query = f"What are the 2026 tax thresholds for a company with {revenue_context}?"
    collection = get_collection()
    results = collection.query(
        query_embeddings=[embed_text(query)],
        n_results=3,
    )

    documents = results.get("documents", [[]])[0]
    metadatas = results.get("metadatas", [[]])[0]
    citations = [
        {
            "source": metadata.get("source", "Local SARS knowledge base"),
            "url": metadata.get("url"),
        }
        for metadata in metadatas
    ]

    qualifies_turnover_tax = revenue is not None and revenue <= 2_300_000
    compulsory_vat_required = revenue is not None and revenue > 2_300_000
    estimated_turnover_tax = _estimate_turnover_tax(revenue)

    if revenue is None:
        finding = "Annual revenue was not found in the uploaded PDF, so tax threshold eligibility needs manual review."
        strategic_insight = "Upload a PDF or profile containing Annual Revenue to calculate 2026 tax eligibility."
    elif qualifies_turnover_tax:
        finding = (
            f"Based on the 2026 Budget, revenue of R{revenue:,.0f} qualifies for the expanded "
            "Turnover Tax regime with a limit of R2.3m, and the first R600k is tax-free."
        )
        strategic_insight = (
            f"You are currently at R{revenue:,.0f} revenue. Under the new April 2026 rules, "
            "you should assess switching from Standard VAT administration to Turnover Tax if eligible. "
            f"Estimated turnover-tax liability from the 2026 brackets is R{estimated_turnover_tax:,.0f}; "
            "exact admin and tax savings require your VAT input/output and expense profile."
        )
    else:
        finding = "Compulsory VAT Registration Required."
        strategic_insight = (
            f"You are currently at R{revenue:,.0f} revenue, which is above the R2.3m 2026 "
            "Turnover Tax and compulsory VAT threshold. Prepare VAT registration and normal tax compliance workflows."
        )

    return {
        "query": query,
        "finding": finding,
        "strategic_insight": strategic_insight,
        "qualifies_turnover_tax": qualifies_turnover_tax,
        "compulsory_vat_required": compulsory_vat_required,
        "turnover_tax_limit": 2_300_000,
        "tax_free_turnover": 600_000,
        "sbc_tax_free_threshold": 99_000,
        "estimated_turnover_tax": estimated_turnover_tax,
        "retrieved_context": documents,
        "citations": citations,
    }


def _estimate_turnover_tax(revenue: float | None) -> float:
    if revenue is None or revenue <= 600_000:
        return 0
    if revenue <= 950_000:
        return (revenue - 600_000) * 0.01
    if revenue <= 1_400_000:
        return 3_500 + ((revenue - 950_000) * 0.02)
    if revenue <= 2_300_000:
        return 12_500 + ((revenue - 1_400_000) * 0.03)
    return 0
