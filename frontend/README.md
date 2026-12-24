# RedLine Frontend

The RedLine frontend is a React application built with Vite.

## Prerequisites
- Node.js and npm
- Python and dependencies from the root requirements.txt

## Backend Setup

From the repository root:

    python -m venv .venv
    .\.venv\Scripts\Activate.ps1
    python -m pip install -r requirements.txt
    python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000

Backend: http://127.0.0.1:8000
Health check: http://127.0.0.1:8000/api/health

## Frontend Setup

Open a second terminal:

    cd frontend
    npm install
    npm run dev

Frontend: http://localhost:5173

## ECG Analyzer Input
- Single-column CSV
- Sampling frequency: 128 Hz
- Signal units: mV
- Duration: 10–600 seconds
- Maximum file size: 10 MB

Available thresholds: P95, P99, and Mean + 3 Standard Deviations.

## Production Checks

From the frontend directory:

    npm run build
    npm run lint

## Disclaimer

RedLine is an experimental research prototype. Its outputs are not clinically validated and must not be used for medical diagnosis or treatment decisions.
