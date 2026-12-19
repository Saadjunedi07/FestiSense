# FestiSense shared backend

Standalone FastAPI service for simulated festival operations and visitor navigation data.

## Local run

```powershell
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Open Swagger UI at `http://127.0.0.1:8000/docs`.

All current data is simulated and held in memory. It resets whenever the service restarts. AWS, Bedrock, Strands, Gemini, and other external integrations are intentionally not included.
