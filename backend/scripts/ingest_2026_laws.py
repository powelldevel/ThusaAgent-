from __future__ import annotations

import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[1]))

from rag_store import SEED_TAX_KNOWLEDGE, embed_text, get_collection


LAW_FACTS_2026 = [
    {
        "id": "2026-vat-threshold-r2-3m",
        "source": "SARS Budget 2026 Frequently Asked Questions",
        "url": "https://www.sars.gov.za/about/sars-tax-and-customs-system/budget/budget-2026-frequently-asked-questions/",
        "text": "VAT Threshold: Increased to R2.3 million, effective 1 April 2026.",
    },
    {
        "id": "2026-turnover-tax-r2-3m-r600k-tax-free",
        "source": "SARS SMME Connect Issue 14, April 2026",
        "url": "https://www.sars.gov.za/businesses-and-employers/small-businesses-taxpayers/smme-connect-issue-14-april-2026/",
        "text": "Turnover Tax: Limit increased to R2.3 million; first R600,000 is tax-free at 0%.",
    },
    {
        "id": "2026-sbc-tax-free-r99000",
        "source": "SARS Companies, Trusts and Small Business Corporations",
        "url": "https://www.sars.gov.za/tax-rates/income-tax/companies-trusts-and-small-business-corporations-sbc/",
        "text": "SBC Tax: Tax-free threshold for Small Business Corporations is R99,000 for 2026/27.",
    },
]


def main() -> None:
    collection = get_collection()
    facts = [*SEED_TAX_KNOWLEDGE, *LAW_FACTS_2026]
    collection.upsert(
        ids=[fact["id"] for fact in facts],
        documents=[fact["text"] for fact in facts],
        embeddings=[embed_text(fact["text"]) for fact in facts],
        metadatas=[
            {
                "source": fact["source"],
                "url": fact["url"],
                "kind": "2026_tax_law",
            }
            for fact in facts
        ],
    )
    print(f"Indexed {len(facts)} local 2026 tax-law facts into ChromaDB.")


if __name__ == "__main__":
    main()
