from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

import fitz

sys.path.append(str(Path(__file__).resolve().parents[1]))

from rag_store import SEED_TAX_KNOWLEDGE, embed_text, get_collection


SOURCE_DIR = Path(__file__).resolve().parents[1] / "data" / "source_docs"


def chunk_text(text: str, chunk_size: int = 900, overlap: int = 120) -> list[str]:
    normalized = re.sub(r"\s+", " ", text).strip()
    if not normalized:
        return []

    chunks = []
    start = 0
    while start < len(normalized):
        end = start + chunk_size
        chunks.append(normalized[start:end])
        start = end - overlap
    return chunks


def extract_pdf_text(path: Path) -> str:
    with fitz.open(path) as document:
        return "\n".join(page.get_text("text") for page in document)


def ingest_seed_knowledge() -> None:
    collection = get_collection()
    collection.upsert(
        ids=[item["id"] for item in SEED_TAX_KNOWLEDGE],
        documents=[item["text"] for item in SEED_TAX_KNOWLEDGE],
        embeddings=[embed_text(item["text"]) for item in SEED_TAX_KNOWLEDGE],
        metadatas=[
            {"source": item["source"], "url": item["url"], "kind": "seed"}
            for item in SEED_TAX_KNOWLEDGE
        ],
    )


def ingest_pdf(path: Path) -> int:
    text = extract_pdf_text(path)
    chunks = chunk_text(text)
    if not chunks:
        return 0

    collection = get_collection()
    ids = [f"{path.stem}-{index}" for index, _ in enumerate(chunks)]
    collection.upsert(
        ids=ids,
        documents=chunks,
        embeddings=[embed_text(chunk) for chunk in chunks],
        metadatas=[
            {"source": path.stem, "path": str(path), "kind": "pdf"}
            for _ in chunks
        ],
    )
    return len(chunks)


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest SARS 2026 tax documents into local ChromaDB.")
    parser.add_argument(
        "--source-dir",
        default=str(SOURCE_DIR),
        help="Directory containing source PDFs such as SARS SMME Connect and Budget Speech highlights.",
    )
    args = parser.parse_args()

    ingest_seed_knowledge()
    source_dir = Path(args.source_dir)
    source_dir.mkdir(parents=True, exist_ok=True)

    total_chunks = 0
    for pdf_path in source_dir.glob("*.pdf"):
        total_chunks += ingest_pdf(pdf_path)

    print(f"Ingested seed SARS 2026 knowledge and {total_chunks} PDF chunks into local vector store.")


if __name__ == "__main__":
    main()
