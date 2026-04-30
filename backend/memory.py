import json
import os
import sqlite3
from datetime import UTC, datetime
from pathlib import Path
from typing import Any


DATABASE_PATH = Path(os.getenv("THUSA_MEMORY_DB", "thusa_agent.db"))


def _connect() -> sqlite3.Connection:
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def _init_db_sync() -> None:
    with _connect() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS audit_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_reg_number TEXT NOT NULL,
                status_json TEXT NOT NULL,
                readiness_score INTEGER NOT NULL,
                timestamp TEXT NOT NULL
            )
            """
        )
        connection.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_audit_history_company_timestamp
            ON audit_history(company_reg_number, timestamp)
            """
        )


def save_audit_history_sync(
    company_reg_number: str,
    status: dict[str, Any],
    readiness_score: int,
) -> int:
    _init_db_sync()
    timestamp = datetime.now(UTC).isoformat()

    with _connect() as connection:
        cursor = connection.execute(
            """
            INSERT INTO audit_history (
                company_reg_number,
                status_json,
                readiness_score,
                timestamp
            )
            VALUES (?, ?, ?, ?)
            """,
            (
                company_reg_number,
                json.dumps(status),
                readiness_score,
                timestamp,
            ),
        )
        return int(cursor.lastrowid)


def get_latest_audit_sync(company_reg_number: str) -> dict[str, Any] | None:
    _init_db_sync()
    with _connect() as connection:
        row = connection.execute(
            """
            SELECT *
            FROM audit_history
            WHERE company_reg_number = ?
            ORDER BY timestamp DESC
            LIMIT 1
            """,
            (company_reg_number,),
        ).fetchone()

    if row is None:
        return None

    return {
        "id": row["id"],
        "company_reg_number": row["company_reg_number"],
        "status": json.loads(row["status_json"]),
        "readiness_score": row["readiness_score"],
        "timestamp": row["timestamp"],
    }


async def save_audit_history(
    company_reg_number: str,
    status: dict[str, Any],
    readiness_score: int,
) -> int:
    import asyncio

    return await asyncio.to_thread(
        save_audit_history_sync,
        company_reg_number,
        status,
        readiness_score,
    )


async def get_latest_audit(company_reg_number: str) -> dict[str, Any] | None:
    import asyncio

    return await asyncio.to_thread(get_latest_audit_sync, company_reg_number)
