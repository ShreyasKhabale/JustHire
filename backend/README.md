# JustHire Backend — Member 3

FastAPI + SQLite backend for the Round 2 prototype.

## Run

```bash
cd backend
python -m venv .venv
# Windows:
.venv\\Scripts\\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload
```

Open http://127.0.0.1:8000/docs

## Main flow

1. POST `/candidate/start`
2. POST `/candidate/checkpoint`
3. POST `/candidate/submit`
4. POST `/candidate/viva`
5. GET `/employer/shortlist`
6. POST `/employer/lock`
7. POST `/employer/reveal`
8. GET `/pow/{anon_token}`
9. POST `/pow/verify`

Candidate identity is encrypted at rest and is only exposed after shortlist lock.

For production, set `PII_KEY_B64` to a random 32-byte base64 key and persist the Ed25519 signing key in a secure secret store.
