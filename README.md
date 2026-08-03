# ThusaAgent

An experimental compliance-audit workflow for South African SMEs preparing for tenders. The FastAPI backend uses a LangGraph state machine, while the React frontend provides a command center for starting and tracking simulated audits.

> [!WARNING]
> This is a software prototype, not a production compliance service or a source of legal, tax, CIPC, SARS, or B-BBEE advice. External authority checks are mocked unless a supported lookup URL is explicitly configured. Do not use its output to make tender or compliance decisions.

## Project Structure

```text
thusa-agent/
  backend/
    agent.py
    main.py
    requirements.txt
    schemas.py
    tools/
  frontend/
    src/
    package.json
    tailwind.config.js
```

## Backend Quick Start

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
python -m pip install -r requirements.txt
copy .env.example .env
uvicorn main:app --reload
```

The API will be available at `http://127.0.0.1:8000`.

Audit endpoint:

```http
POST /api/v1/audit
Content-Type: application/json

{
  "company_registration_number": "2024/123456/07"
}
```

## Frontend Quick Start

```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```

The Vite app will be available at `http://127.0.0.1:5173`.

## Notes

- Tool implementations in `backend/tools/` are mocked and async-ready.
- Tax thresholds and compliance results in demo mode are simulated test data, not authoritative facts.
- Replace each mock tool with a real scraper or API integration while preserving the async function contracts.
