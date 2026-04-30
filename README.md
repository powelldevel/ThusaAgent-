# ThusaAgent

AI-driven compliance audit workspace for South African SMEs preparing for tenders. The backend uses FastAPI and LangGraph to execute modular compliance checks, while the frontend provides a React command center for starting and tracking audits.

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
- The SARS mock includes the simulated 2026 Turnover Tax threshold of `R2.3 million`.
- Replace each mock tool with a real scraper or API integration while preserving the async function contracts.
