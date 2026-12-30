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


## Round 2 judge demo

The deterministic synthetic scenario is available under `/demo/*`.

Start the API with `uvicorn app.main:app --reload`, then call `POST /demo/seed`, `GET /demo/shortlist`, `GET /demo/reviewer`, `POST /demo/lock`, `POST /demo/reveal/CAND-A19F`, and `GET /demo/pow/CAND-A19F`.

Expected blind order:
1. `CAND-A19F` — 92% — CLEAN — resume rank 3
2. `CAND-D04E` — 81% — CLEAN — resume rank 4
3. `CAND-B42C` — 54% — CLEAN — resume rank 1
4. `CAND-C87D` — HITL_FLAG — resume rank 2

The employer response deliberately returns `resume_rank: null`; résumé ranking is retained server-side for the demo comparison and is not exposed before shortlist lock.

All four identities are synthetic. Identity reveal is blocked until the blind shortlist is locked.
