# JustHire — Backend & Security
### Shreyas Khabale | Member 3

> **Proof Over Pedigree — Just Hire on Skill.**

This branch contains my **Member 3 backend contribution** to JustHire: the FastAPI service, candidate identity protection, assessment persistence, shortlist/reveal workflow, audit trail, and Proof-of-Work signing layer.

My work is focused on the backend trust layer that connects the candidate assessment flow with the employer and reviewer flows while keeping candidate identity hidden until the shortlist is locked.

---

## My Backend Responsibilities

| Area | My contribution |
| --- | --- |
| Backend API | FastAPI service and REST endpoints |
| Data layer | SQLite persistence for candidates, submissions, checkpoints, viva sessions, shortlist and audit records |
| Privacy | Separate encrypted PII vault using AES-GCM |
| Blind hiring | Anonymous candidate tokens and blind shortlist responses |
| Assessment integrity | SHA-256 checkpoint hash chaining and server-side scoring |
| Viva | 90-second verification flow with CLEAN / FLAGGED state |
| Employer flow | Blind shortlist, shortlist lock and post-lock identity reveal |
| Human review | Reviewer queue and Approve / Re-Verify / Reject decisions |
| Proof-of-Work | Signed proof payloads with Ed25519 and verification endpoint |
| Round 2 demo | Deterministic synthetic four-candidate judge scenario |
| Testing | FastAPI test coverage for the Round 2 demo flow |

---

## Backend Architecture

The backend is built with:

- **Python**
- **FastAPI**
- **SQLite**
- **Pydantic**
- **Cryptography / AES-GCM**
- **Ed25519 signatures**
- **SHA-256 hashing**
- **Pytest**

### Core flow

```text
Candidate
   |
   v
Anonymous Session
   |
   +--> Encrypted PII Vault
   |
   +--> Checkpoints / SHA-256 chain
   |
   +--> Task Submission + Score
   |
   +--> 90-second Viva
   |
   v
Blind Shortlist
   |
   +--> Human Review Queue
   |
   +--> Finalize & Lock
   |
   v
Authorized PII Reveal
   |
   v
Proof-of-Work / Verification
```

---

## 1. Anonymous Candidate Sessions

The backend creates an anonymous candidate identifier such as:

```text
CAND-A19F
```

The candidate also receives a session secret. The server stores only a SHA-256 hash of that secret for session authentication.

The protected candidate flow is based on headers:

```text
X-Anon-Token
X-Session-Secret
```

This keeps the assessment APIs working with an anonymous token instead of exposing candidate identity.

---

## 2. Encrypted PII Vault

Candidate identity is kept separately from assessment information.

Stored PII includes:

- Name
- College
- Email

The backend encrypts this information with **AES-GCM** before storing it in SQLite.

The important privacy rule is:

> **Assessment and ranking use the anonymous token; identity is revealed only after shortlist lock.**

For real deployment, `PII_KEY_B64` should be a securely generated 32-byte key stored outside source control.

---

## 3. Checkpoint Hash Chain

Candidate work can be recorded as checkpoints.

Each checkpoint contains:

- Sequence number
- Content-derived hash
- Previous checkpoint hash
- Timestamp

The backend calculates:

```text
SHA256(previous_hash : sequence : content)
```

This creates a simple hash chain that can be included in the Proof-of-Work evidence.

---

## 4. Submission Scoring and Viva

The backend stores task submissions and produces a deterministic prototype score from task-answer signals such as:

- Input / output handling
- Edge-case handling
- Complexity / performance reasoning
- Testing
- Explanation of the solution

After submission, the backend supports a **90-second viva**.

The prototype distinguishes:

```text
CLEAN
FLAGGED
```

A short or insufficient viva response can move a submission into the flagged flow for human review.

This is intentionally a review signal rather than an automatic cheating verdict.

---

## 5. Employer Blind Shortlist

The backend provides a blind employer shortlist endpoint.

Candidates are returned using anonymous IDs and task evidence rather than their identity.

The employer can then:

1. View the blind shortlist.
2. Finalize the shortlist.
3. Lock the shortlist.
4. Reveal the selected candidate's identity after the lock.

Before shortlist lock, the reveal endpoint rejects the request.

This enforces the core **proof-over-pedigree** interaction at the API layer.

---

## 6. Human-in-the-Loop Reviewer Flow

Flagged submissions can be surfaced through the reviewer queue.

Reviewer decisions supported by the backend:

```text
APPROVE
REVERIFY
REJECT
```

Each decision is recorded with a reason and audit event.

The intended flow is:

```text
Risk signal
   |
   v
Reviewer Queue
   |
   +--> APPROVE
   +--> REVERIFY
   +--> REJECT
```

The system therefore avoids treating an automated signal as the final decision by itself.

---

## 7. Audit Logging

Sensitive backend actions are recorded in the audit log.

Examples include:

- Candidate session start
- Submission
- Viva completion
- Shortlist lock
- Identity reveal
- Reviewer decision
- Demo seeding

Audit records include the relevant anonymous token, actor, action, metadata and timestamp.

---

## 8. Rings Proof-of-Work Layer

For the RP-4 bonus, I implemented a Proof-of-Work API that packages assessment evidence into a verifiable payload.

The payload can include:

- Anonymous candidate token
- Task score
- Submission status
- Paste-risk signal
- Checkpoint hash chain
- Issue timestamp

The proof is signed using **Ed25519**.

The backend exposes:

```text
GET  /pow/{anon_token}
POST /pow/verify
```

The verification endpoint recomputes the signed payload and checks the Ed25519 signature.

The Round 2 demo also provides the isolated routes:

```text
GET  /demo/pow/{anon_token}
POST /demo/pow/verify
```

---

## 9. Round 2 Synthetic Demo Backend

The branch includes a deterministic backend demo under `/demo/*`.

### Synthetic candidates

| Candidate | Resume rank | Blind score | Result |
| --- | ---: | ---: | --- |
| **CAND-A19F** | #3 | **92%** | CLEAN |
| **CAND-D04E** | #4 | **81%** | CLEAN |
| **CAND-B42C** | #1 | **54%** | CLEAN |
| **CAND-C87D** | #2 | **48%** | HITL FLAG |

The important backend behavior is that the blind shortlist response does **not expose the resume rank**.

The demo also covers:

- Synthetic database seeding
- Blind shortlist generation
- Shortlist locking
- Post-lock PII reveal
- Reviewer queue
- Reviewer decision
- Proof-of-Work export
- Proof verification

All demo candidate information is synthetic.

---

## API Endpoints

### Candidate

```text
POST /candidate/start
POST /candidate/checkpoint
POST /candidate/submit
POST /candidate/viva
```

### Employer

```text
GET  /employer/shortlist
POST /employer/lock
POST /employer/reveal
```

### Reviewer

```text
GET  /reviewer/queue
POST /reviewer/decision
```

### Proof-of-Work

```text
GET  /pow/{anon_token}
POST /pow/verify
```

### Round 2 Demo

```text
POST /demo/seed
GET  /demo/shortlist
POST /demo/lock
GET  /demo/reviewer
POST /demo/reviewer/{anon_token}/decision
POST /demo/reveal/{anon_token}
GET  /demo/pow/{anon_token}
POST /demo/pow/verify
```

---

## Repository Structure for My Work

```text
backend/
├── app/
│   ├── main.py
│   └── demo_routes.py
├── tests/
│   ├── test_api.py
│   └── test_round2_demo.py
├── requirements.txt
├── .env.example
└── README.md
```

### Main files

**`backend/app/main.py`**
- FastAPI application
- Database initialization
- Session authentication
- PII encryption/decryption
- Candidate submission flow
- Checkpoints
- Viva
- Employer shortlist and reveal
- Reviewer APIs
- Proof-of-Work signing and verification

**`backend/app/demo_routes.py`**
- Deterministic Round 2 judge scenario
- Synthetic candidate seeding
- Blind ranking
- HITL queue
- Post-lock reveal
- Demo PoW export and verification

**`backend/tests/test_round2_demo.py`**
- Validates the expected four-candidate ranking
- Checks resume rank is hidden
- Checks the reviewer queue
- Checks pre-lock reveal protection
- Checks post-lock reveal
- Checks PoW generation and verification

---

## Running the Backend

From the repository root:

```bash
cd backend
python -m venv .venv
```

### Windows

```bash
.venv\Scripts\activate
```

### macOS / Linux

```bash
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Start the API:

```bash
uvicorn app.main:app --reload
```

Open:

```text
http://127.0.0.1:8000/docs
```

---

## Testing

Run from `backend/`:

```bash
pytest -q
```

The Round 2 test is designed to verify the exact deterministic shortlist and proof workflow described above.

---

## Security Notes

This branch is a **competition prototype**, not a production security deployment.

For production:

- Store the AES key outside source control.
- Persist the Ed25519 signing key securely instead of generating it at process start.
- Add authentication and role-based authorization to employer and reviewer operations.
- Run task execution inside a properly isolated sandbox with resource and network controls.
- Add request validation, rate limiting and tenant isolation.
- Add proper database migrations, indexes and retention policies.
- Harden audit storage against unauthorized modification.

The current implementation demonstrates the backend trust flow and API design needed for the hackathon prototype.

---

## My Contribution Summary

My part of JustHire is the **backend trust layer**:

> **Anonymous identity → encrypted PII → assessment evidence → checkpoint hashes → viva state → blind shortlist → human review → locked reveal → signed Proof-of-Work**

The goal is to make the system backend enforce the principle:

**Proof Over Pedigree — Just Hire on Skill.**
