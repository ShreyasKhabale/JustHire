import base64
import hashlib
import json
import os
import secrets
import sqlite3

from psycopg import connect
from psycopg.rows import dict_row
import time
from datetime import datetime, timezone

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.ai_anti_cheat.paste_flag import check_paste
from app.ai_anti_cheat.viva import final_status, make_questions, score_viva

DB_PATH = os.getenv("JUSTHIRE_DB") or ("/tmp/justhire.db" if os.getenv("VERCEL") == "1" else "justhire.db")
DATABASE_URL = os.getenv("DATABASE_URL")
DATABASE_URL_UNPOOLED = os.getenv("DATABASE_URL_UNPOOLED")
PII_KEY = os.getenv("PII_KEY_B64")
if PII_KEY:
    pii_key = base64.urlsafe_b64decode(PII_KEY)
else:
    pii_key = hashlib.sha256(b"justhire-demo-development-key").digest()

if len(pii_key) != 32:
    raise RuntimeError("PII_KEY_B64 must decode to exactly 32 bytes")

AES = AESGCM(pii_key)
SIGNING_KEY = Ed25519PrivateKey.generate()
VERIFY_KEY = SIGNING_KEY.public_key()

app = FastAPI(title="JustHire Backend", version="0.1.0")

_cors_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv(
        "CORS_ALLOWED_ORIGINS",
        "https://justhire.vercel.app,http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

TASK_STARTER_CSV = """candidate_id,skill,score,status
C001,Communication,85,Verified
C002,Problem Solving,92,Verified
C003,Teamwork,78,Pending"""


@app.middleware("http")
async def api_prefix_compat(request: Request, call_next):
    if request.scope["path"] == "/api" or request.scope["path"].startswith("/api/"):
        request.scope["path"] = request.scope["path"][4:] or "/"
    return await call_next(request)


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


class PostgresConnection:
    """Compatibility wrapper for psycopg rows and existing '?' SQL placeholders."""

    def __init__(self, url: str):
        self._conn = connect(url, row_factory=dict_row)

    def execute(self, query, params=()):
        return self._conn.execute(query.replace("?", "%s"), params)

    def commit(self):
        return self._conn.commit()

    def close(self):
        return self._conn.close()


POSTGRES_SCHEMA = (
    """
    CREATE TABLE IF NOT EXISTS pii_vault (
        anon_token TEXT PRIMARY KEY,
        ciphertext BYTEA NOT NULL,
        nonce BYTEA NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS candidates (
        anon_token TEXT PRIMARY KEY,
        session_secret_hash TEXT NOT NULL,
        started_at DOUBLE PRECISION NOT NULL,
        deadline DOUBLE PRECISION NOT NULL,
        resume_rank INTEGER NOT NULL,
        state TEXT NOT NULL DEFAULT 'IN_PROGRESS'
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS submissions (
        id BIGSERIAL PRIMARY KEY,
        anon_token TEXT NOT NULL,
        answer TEXT NOT NULL,
        score INTEGER NOT NULL,
        paste_flag INTEGER NOT NULL,
        submitted_at TEXT NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS checkpoints (
        id BIGSERIAL PRIMARY KEY,
        anon_token TEXT NOT NULL,
        seq INTEGER NOT NULL,
        content_hash TEXT NOT NULL,
        previous_hash TEXT,
        created_at TEXT NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS viva_sessions (
        id BIGSERIAL PRIMARY KEY,
        anon_token TEXT NOT NULL,
        submission_id BIGINT,
        question TEXT NOT NULL,
        answer TEXT,
        verdict TEXT,
        started_at DOUBLE PRECISION NOT NULL,
        ended_at DOUBLE PRECISION
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS audit_logs (
        id BIGSERIAL PRIMARY KEY,
        anon_token TEXT,
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        metadata TEXT,
        created_at TEXT NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS reviewer_decisions (
        id BIGSERIAL PRIMARY KEY,
        anon_token TEXT NOT NULL,
        decision TEXT NOT NULL,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS system_state (
        id INTEGER PRIMARY KEY CHECK(id = 1),
        shortlist_locked INTEGER NOT NULL DEFAULT 0
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS shortlist (
        anon_token TEXT PRIMARY KEY,
        blind_score INTEGER NOT NULL,
        locked INTEGER NOT NULL DEFAULT 0,
        reviewer_decision TEXT
    )
    """,
)


def db(url: str | None = None):
    if DATABASE_URL:
        return PostgresConnection(url or DATABASE_URL)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    if DATABASE_URL:
        conn = db(DATABASE_URL_UNPOOLED or DATABASE_URL)
        for statement in POSTGRES_SCHEMA:
            conn.execute(statement)
        conn.execute(
            "ALTER TABLE viva_sessions ADD COLUMN IF NOT EXISTS submission_id BIGINT"
        )
        conn.execute(
            "INSERT INTO system_state(id, shortlist_locked) VALUES(1, 0) "
            "ON CONFLICT (id) DO NOTHING"
        )
        conn.commit()
        conn.close()
        return

    conn = db()
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS pii_vault (
            anon_token TEXT PRIMARY KEY,
            ciphertext BLOB NOT NULL,
            nonce BLOB NOT NULL
        );

        CREATE TABLE IF NOT EXISTS candidates (
            anon_token TEXT PRIMARY KEY,
            session_secret_hash TEXT NOT NULL,
            started_at REAL NOT NULL,
            deadline REAL NOT NULL,
            resume_rank INTEGER NOT NULL,
            state TEXT NOT NULL DEFAULT 'IN_PROGRESS'
        );

        CREATE TABLE IF NOT EXISTS submissions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            anon_token TEXT NOT NULL,
            answer TEXT NOT NULL,
            score INTEGER NOT NULL,
            paste_flag INTEGER NOT NULL,
            submitted_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS checkpoints (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            anon_token TEXT NOT NULL,
            seq INTEGER NOT NULL,
            content_hash TEXT NOT NULL,
            previous_hash TEXT,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS viva_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            anon_token TEXT NOT NULL,
            submission_id INTEGER,
            question TEXT NOT NULL,
            answer TEXT,
            verdict TEXT,
            started_at REAL NOT NULL,
            ended_at REAL
        );

        CREATE TABLE IF NOT EXISTS audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            anon_token TEXT,
            actor TEXT NOT NULL,
            action TEXT NOT NULL,
            metadata TEXT,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS reviewer_decisions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            anon_token TEXT NOT NULL,
            decision TEXT NOT NULL,
            reason TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS system_state (
            id INTEGER PRIMARY KEY CHECK(id = 1),
            shortlist_locked INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS shortlist (
            anon_token TEXT PRIMARY KEY,
            blind_score INTEGER NOT NULL,
            locked INTEGER NOT NULL DEFAULT 0,
            reviewer_decision TEXT
        );
        """
    )
    try:
        conn.execute("ALTER TABLE viva_sessions ADD COLUMN submission_id INTEGER")
    except sqlite3.OperationalError:
        pass
    conn.execute("INSERT OR IGNORE INTO system_state(id, shortlist_locked) VALUES(1, 0)")
    conn.commit()
    conn.close()

init_db()


class StartRequest(BaseModel):
    name: str
    college: str
    email: str


class CheckpointRequest(BaseModel):
    seq: int = Field(ge=1)
    content: str


class CandidateSessionRequest(BaseModel):
    anon_token: str = Field(min_length=8, max_length=128)


class SubmitRequest(BaseModel):
    answer: str | None = None
    anon_token: str | None = None
    task_id: str | None = None
    lang_code: str | None = None
    task_artifact: dict | None = None
    checkpoints: list[dict] = Field(default_factory=list)
    started_at: str | None = None


class VivaRequest(BaseModel):
    answer: str | None = None
    answers: list[str] = Field(default_factory=list)
    questions: list[str] = Field(default_factory=list)
    anon_token: str | None = None
    submission_id: int | str | None = None
    task_id: str | None = None
    lang_code: str | None = None
    started_at: str | None = None


class DecisionRequest(BaseModel):
    anon_token: str
    decision: str
    reason: str = Field(min_length=1, max_length=500)


class RevealRequest(BaseModel):
    anon_token: str


def audit(anon_token: str | None, actor: str, action: str, metadata=None):
    conn = db()
    conn.execute(
        "INSERT INTO audit_logs(anon_token,actor,action,metadata,created_at) VALUES(?,?,?,?,?)",
        (anon_token, actor, action, json.dumps(metadata or {}), now()),
    )
    conn.commit()
    conn.close()


def auth_session(
    x_anon_token: str = Header(...),
    x_session_secret: str = Header(...),
):
    conn = db()
    row = conn.execute(
        "SELECT * FROM candidates WHERE anon_token=?", (x_anon_token,)
    ).fetchone()
    conn.close()

    if not row:
        raise HTTPException(401, "Unknown anonymous token")

    supplied = hashlib.sha256(x_session_secret.encode()).hexdigest()
    if not secrets.compare_digest(supplied, row["session_secret_hash"]):
        raise HTTPException(401, "Invalid session secret")

    if time.time() > row["deadline"]:
        raise HTTPException(403, "Assessment deadline expired")

    return row


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/candidate/start")
def candidate_start(payload: StartRequest):
    anon = "CAND-" + secrets.token_hex(2).upper()
    secret = secrets.token_urlsafe(24)
    started = time.time()
    deadline = started + 45 * 60

    pii = json.dumps(
        {"name": payload.name, "college": payload.college, "email": payload.email}
    ).encode()
    nonce = secrets.token_bytes(12)
    ciphertext = AES.encrypt(nonce, pii, None)

    conn = db()
    conn.execute(
        "INSERT INTO pii_vault VALUES(?,?,?)", (anon, ciphertext, nonce)
    )
    conn.execute(
        "INSERT INTO candidates VALUES(?,?,?,?,?,?)",
        (
            anon,
            hashlib.sha256(secret.encode()).hexdigest(),
            started,
            deadline,
            99,
            "IN_PROGRESS",
        ),
    )
    conn.commit()
    conn.close()

    audit(anon, "candidate", "SESSION_STARTED")
    return {
        "anon_token": anon,
        "session_secret": secret,
        "deadline_epoch": deadline,
    }




@app.post("/candidate/session")
def candidate_session(payload: CandidateSessionRequest):
    anon = payload.anon_token.strip()
    conn = db()
    row = conn.execute("SELECT anon_token, deadline FROM candidates WHERE anon_token=?", (anon,)).fetchone()
    if row:
        # Rotate the anonymous session secret so a fresh browser can recover
        # an existing demo session without ever storing the raw secret in DB.
        secret = secrets.token_urlsafe(24)
        conn.execute(
            "UPDATE candidates SET session_secret_hash=? WHERE anon_token=?",
            (hashlib.sha256(secret.encode()).hexdigest(), anon),
        )
        submission = conn.execute(
            "SELECT id FROM submissions WHERE anon_token=? ORDER BY id DESC LIMIT 1",
            (anon,),
        ).fetchone()
        viva_rows = []
        if submission:
            viva_rows = conn.execute(
                "SELECT id, question, started_at FROM viva_sessions "
                "WHERE anon_token=? AND submission_id=? AND ended_at IS NULL "
                "ORDER BY id ASC",
                (anon, submission["id"]),
            ).fetchall()
        conn.commit()
        recovered = {
            "anon_token": anon,
            "session_exists": True,
            "session_secret": secret,
            "deadline_epoch": row["deadline"],
        }
        if viva_rows and submission:
            recovered.update({
                "submission_id": submission["id"],
                "viva_questions": [item["question"] for item in reversed(viva_rows)],
                "viva_started_at": datetime.fromtimestamp(
                    min(item["started_at"] for item in viva_rows), timezone.utc
                ).isoformat(),
            })
        conn.close()
        return recovered
    secret = secrets.token_urlsafe(24)
    started = time.time()
    deadline = started + 45 * 60
    nonce = secrets.token_bytes(12)
    ciphertext = AES.encrypt(nonce, b"{}", None)
    conn.execute("INSERT INTO pii_vault VALUES(?,?,?)", (anon, ciphertext, nonce))
    conn.execute(
        "INSERT INTO candidates VALUES(?,?,?,?,?,?)",
        (anon, hashlib.sha256(secret.encode()).hexdigest(), started, deadline, 99, "IN_PROGRESS"),
    )
    conn.commit()
    conn.close()
    audit(anon, "candidate", "SESSION_STARTED", {"anonymous": True})
    return {"anon_token": anon, "session_secret": secret, "deadline_epoch": deadline}


@app.post("/candidate/checkpoint")
def checkpoint(payload: CheckpointRequest, session=Depends(auth_session)):
    conn = db()
    previous = conn.execute(
        "SELECT content_hash FROM checkpoints WHERE anon_token=? ORDER BY seq DESC LIMIT 1",
        (session["anon_token"],),
    ).fetchone()
    previous_hash = previous["content_hash"] if previous else ""
    content_hash = hashlib.sha256(
        f"{previous_hash}:{payload.seq}:{payload.content}".encode()
    ).hexdigest()

    conn.execute(
        "INSERT INTO checkpoints(anon_token,seq,content_hash,previous_hash,created_at) VALUES(?,?,?,?,?)",
        (session["anon_token"], payload.seq, content_hash, previous_hash, now()),
    )
    conn.commit()
    conn.close()

    return {"seq": payload.seq, "hash": content_hash}


def score_answer(answer: str) -> int:
    text = answer.lower()
    checks = [
        any(x in text for x in ["input", "output", "parse"]),
        any(x in text for x in ["edge", "empty", "null", "invalid"]),
        any(x in text for x in ["complexity", "o(n)", "performance"]),
        any(x in text for x in ["test", "assert", "case"]),
        any(x in text for x in ["explain", "reason", "because"]),
    ]
    return sum(20 for x in checks if x)


@app.post("/candidate/submit")
def candidate_submit(payload: SubmitRequest, session=Depends(auth_session)):
    artifact = payload.task_artifact or {}
    final_csv = artifact.get("csv")
    if not isinstance(final_csv, str) or not final_csv.strip():
        raise HTTPException(400, "task_artifact.csv is required")

    raw_answer = payload.answer
    if raw_answer is None:
        raw_answer = json.dumps(artifact, sort_keys=True)

    try:
        paste_result = check_paste(payload.checkpoints)
    except (TypeError, ValueError) as exc:
        raise HTTPException(400, str(exc)) from exc

    score = score_answer(raw_answer)
    question_list = make_questions(TASK_STARTER_CSV, final_csv)
    viva_started = time.time()

    conn = db()
    # A browser retry/reload can create another task submission for the same
    # anonymous session. Close any previous active viva set so the candidate
    # always answers exactly the latest three questions.
    conn.execute(
        "UPDATE viva_sessions SET ended_at=? WHERE anon_token=? AND ended_at IS NULL",
        (viva_started, session["anon_token"]),
    )
    cursor = conn.execute(
        "INSERT INTO submissions(anon_token,answer,score,paste_flag,submitted_at) VALUES(?,?,?,?,?) RETURNING id",
        (session["anon_token"], raw_answer, score, int(paste_result["flagged"]), now()),
    )
    submission_id = cursor.fetchone()["id"]

    for question in question_list:
        conn.execute(
            "INSERT INTO viva_sessions(anon_token,submission_id,question,started_at) VALUES(?,?,?,?)",
            (session["anon_token"], submission_id, question, viva_started),
        )

    conn.execute(
        "UPDATE candidates SET state='SUBMITTED' WHERE anon_token=?",
        (session["anon_token"],),
    )
    conn.commit()
    conn.close()

    audit(
        session["anon_token"],
        "candidate",
        "SUBMITTED",
        {
            "score": score,
            "paste_flag": paste_result["flagged"],
            "paste_reason": paste_result["reason"],
            "submission_id": submission_id,
            "task_id": payload.task_id,
            "lang_code": payload.lang_code,
        },
    )
    return {
        "anon_token": session["anon_token"],
        "submission_id": submission_id,
        "score": score,
        "paste_flag": paste_result["flagged"],
        "paste_reason": paste_result["reason"],
        "viva_questions": question_list,
        "viva_started_at": datetime.fromtimestamp(viva_started, timezone.utc).isoformat(),
    }


@app.post("/candidate/viva")
def candidate_viva(payload: VivaRequest, session=Depends(auth_session)):
    answers = payload.answers if payload.answers else ([payload.answer] if payload.answer is not None else [])
    conn = db()
    active_rows = conn.execute(
        "SELECT * FROM viva_sessions "
        "WHERE anon_token=? AND submission_id=? AND ended_at IS NULL "
        "ORDER BY id ASC",
        (session["anon_token"], str(payload.submission_id)),
    ).fetchall()
    active_rows = list(reversed(active_rows))
    submission_row = None
    if payload.submission_id is not None:
        submission_row = conn.execute(
            "SELECT id, answer, paste_flag FROM submissions WHERE id=? AND anon_token=?",
            (str(payload.submission_id), session["anon_token"]),
        ).fetchone()
    conn.close()

    if not active_rows:
        raise HTTPException(400, "No active viva session")
    if not submission_row:
        raise HTTPException(400, "Unknown submission")

    started_at = min(row["started_at"] for row in active_rows)
    if time.time() > started_at + 95:
        raise HTTPException(403, "Viva time limit expired")

    if len(answers) != len(active_rows) or not all(str(answer).strip() for answer in answers):
        print(
            "VIVA_VALIDATION_MISMATCH",
            {
                "received_answers": len(answers),
                "active_rows": len(active_rows),
                "non_empty_answers": sum(1 for answer in answers if str(answer).strip()),
                "submission_id": payload.submission_id,
                "active_ids": [row["id"] for row in active_rows],
            },
        )
        raise HTTPException(400, "Exactly one non-empty answer is required for each viva question")

    try:
        artifact = json.loads(submission_row["answer"])
    except (TypeError, ValueError):
        artifact = {}
    final_csv = artifact.get("csv") if isinstance(artifact, dict) else None
    if not isinstance(final_csv, str) or not final_csv.strip():
        raise HTTPException(400, "Submitted task artifact is missing CSV data")

    server_questions = [row["question"] for row in active_rows]
    start_dt = datetime.fromtimestamp(started_at, timezone.utc)
    viva_result = score_viva(
        server_questions,
        answers,
        TASK_STARTER_CSV,
        final_csv,
        started_at=start_dt,
        now=datetime.now(timezone.utc),
    )
    paste_result = {
        "flagged": bool(submission_row["paste_flag"]),
        "reason": "Paste telemetry exceeded the configured threshold" if submission_row["paste_flag"] else "",
    }
    combined = final_status(paste_result, viva_result)

    ended_at = time.time()
    conn = db()
    for row, answer in zip(active_rows, answers):
        conn.execute(
            "UPDATE viva_sessions SET answer=?,verdict=?,ended_at=? WHERE id=?",
            (str(answer), viva_result["status"], ended_at, row["id"]),
        )
    conn.execute(
        "UPDATE candidates SET state=? WHERE anon_token=?",
        ("VIVA_CLEAN" if combined["status"] == "CLEAN" else "VIVA_FLAGGED", session["anon_token"]),
    )
    conn.commit()
    conn.close()

    audit(session["anon_token"], "candidate", "VIVA_COMPLETED", {
        "viva_verdict": viva_result["status"],
        "viva_method": viva_result["method"],
        "status": combined["status"],
        "reasons": combined["reasons"],
        "submission_id": payload.submission_id,
    })
    return {
        "verdict": combined["status"],
        "status": combined["status"],
        "viva_verdict": viva_result["status"],
        "paste_flag": bool(submission_row["paste_flag"]),
        "reasons": combined["reasons"],
    }


@app.get("/employer/shortlist")
def employer_shortlist():
    conn = db()
    locked = bool(conn.execute("SELECT shortlist_locked FROM system_state WHERE id=1").fetchone()["shortlist_locked"])
    rows = conn.execute(
        """
        SELECT c.anon_token, s.score AS blind_score, s.paste_flag
        FROM candidates c
        JOIN submissions s ON s.anon_token=c.anon_token
        WHERE c.state='VIVA_CLEAN'
        ORDER BY s.score DESC, s.id ASC
        """
    ).fetchall()

    for row in rows:
        conn.execute(
            "INSERT INTO shortlist(anon_token,blind_score,locked) VALUES(?,?,COALESCE((SELECT locked FROM shortlist WHERE anon_token=?),0)) "
            "ON CONFLICT (anon_token) DO UPDATE SET blind_score=EXCLUDED.blind_score",
            (row["anon_token"], row["blind_score"], row["anon_token"]),
        )
    conn.commit()
    conn.close()

    return {
        "locked": locked,
        "candidates": [
            {
                "anon_token": r["anon_token"],
                "blind_score": r["blind_score"],
                "paste_flag": bool(r["paste_flag"]),
            }
            for r in rows
        ],
    }


@app.post("/employer/lock")
def employer_lock():
    conn = db()
    conn.execute("UPDATE system_state SET shortlist_locked=1 WHERE id=1")
    conn.execute("UPDATE shortlist SET locked=1")
    conn.commit()
    conn.close()
    audit(None, "employer", "SHORTLIST_LOCKED")
    return {"locked": True}


@app.get("/reviewer/queue")
def reviewer_queue():
    conn = db()
    rows = conn.execute(
        """
        SELECT
            c.anon_token,
            s.score,
            s.paste_flag,
            c.state,
            v.question,
            v.answer,
            v.verdict
        FROM candidates c
        JOIN submissions s ON s.anon_token=c.anon_token
        LEFT JOIN viva_sessions v
            ON v.id = (
                SELECT MAX(v2.id)
                FROM viva_sessions v2
                WHERE v2.anon_token=c.anon_token
            )
        WHERE c.state='VIVA_FLAGGED' OR s.paste_flag=1
        """
    ).fetchall()
    conn.close()

    items = []
    for row in rows:
        item = dict(row)
        reasons = []
        if item["paste_flag"]:
            reasons.append("Paste telemetry exceeded the configured threshold.")
        if item["state"] == "VIVA_FLAGGED" or item["verdict"] == "FLAGGED":
            reasons.append("Viva verification was flagged for human review.")
        item["flag_reasons"] = reasons
        item["checkpoints"] = []
        items.append(item)
    return {"items": items}


@app.get("/employer/audit")
def employer_audit():
    conn = db()
    rows = conn.execute(
        "SELECT id,anon_token,actor,action,metadata,created_at FROM audit_logs ORDER BY id DESC"
    ).fetchall()
    conn.close()

    entries = []
    for row in rows:
        metadata = {}
        try:
            metadata = json.loads(row["metadata"] or "{}")
        except (TypeError, ValueError):
            metadata = {}
        entries.append({
            "id": row["id"],
            "anon_token": row["anon_token"],
            "actor": row["actor"],
            "action": row["action"],
            "reason": metadata.get("reason") or metadata.get("reasons") or "",
            "decision": metadata.get("decision"),
            "details": metadata,
            "created_at": row["created_at"],
            "source": "backend",
        })
    return {"entries": entries}


@app.post("/reviewer/decision")
def reviewer_decision(payload: DecisionRequest):
    if payload.decision not in {"APPROVE", "REVERIFY", "REJECT"}:
        raise HTTPException(400, "Invalid decision")
    conn = db()
    row = conn.execute("SELECT 1 FROM candidates WHERE anon_token=?", (payload.anon_token,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Candidate not found")
    state = {"APPROVE": "VIVA_CLEAN", "REVERIFY": "REVERIFY", "REJECT": "REJECTED"}[payload.decision]
    conn.execute(
        "INSERT INTO reviewer_decisions(anon_token,decision,reason,created_at) VALUES(?,?,?,?)",
        (payload.anon_token, payload.decision, payload.reason, now()),
    )
    conn.execute("UPDATE candidates SET state=? WHERE anon_token=?", (state, payload.anon_token))
    conn.commit()
    conn.close()
    audit(payload.anon_token, "reviewer", "DECISION", {"decision": payload.decision, "reason": payload.reason})
    return {"accepted": True, "decision": payload.decision, "reason": payload.reason}


def decrypt_pii(anon_token: str):
    conn = db()
    row = conn.execute(
        "SELECT ciphertext,nonce FROM pii_vault WHERE anon_token=?", (anon_token,)
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(404, "Candidate not found")
    return json.loads(AES.decrypt(row["nonce"], row["ciphertext"], None))


@app.post("/employer/reveal")
def employer_reveal(payload: RevealRequest):
    conn = db()
    locked = conn.execute(
        "SELECT locked FROM shortlist WHERE anon_token=?", (payload.anon_token,)
    ).fetchone()
    conn.close()

    if not locked or not locked["locked"]:
        raise HTTPException(403, "Identity can only be revealed after shortlist lock")

    pii = decrypt_pii(payload.anon_token)
    audit(payload.anon_token, "employer", "IDENTITY_REVEALED")
    return {"anon_token": payload.anon_token, **pii}


@app.get("/pow/{anon_token}")
def proof_of_work(anon_token: str):
    conn = db()
    row = conn.execute(
        """
        SELECT c.anon_token,c.state,c.resume_rank,s.score,s.paste_flag,
               v.verdict
        FROM candidates c
        JOIN submissions s ON s.anon_token=c.anon_token
        LEFT JOIN viva_sessions v ON v.anon_token=c.anon_token
        WHERE c.anon_token=?
        ORDER BY v.id DESC LIMIT 1
        """,
        (anon_token,),
    ).fetchone()
    conn.close()

    if not row:
        raise HTTPException(404, "Candidate not found")

    payload = {
        "anon_token": row["anon_token"],
        "score": row["score"],
        "paste_flag": bool(row["paste_flag"]),
        "viva_verdict": row["verdict"],
        "state": row["state"],
        "issued_at": now(),
    }
    body = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode()
    signature = SIGNING_KEY.sign(body)

    return {
        "payload": payload,
        "signature": base64.urlsafe_b64encode(signature).decode(),
        "public_key": base64.urlsafe_b64encode(
            VERIFY_KEY.public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
        ).decode(),
    }


@app.post("/pow/verify")
def verify_pow(document: dict):
    try:
        payload = document["payload"]
        signature = base64.urlsafe_b64decode(document["signature"])
        public_key = base64.urlsafe_b64decode(document["public_key"])
        Ed25519PublicKey.from_public_bytes(public_key).verify(
            signature,
            json.dumps(payload, sort_keys=True, separators=(",", ":")).encode(),
        )
        return {"valid": True}
    except Exception:
        return {"valid": False}


# Deterministic Round 2 demo routes are isolated from live candidate routes.
from app.demo_routes import router as demo_router
app.include_router(demo_router)
