from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_anonymous_candidate_flow_matches_frontend_contract():
    anon_token = f"anon-test-candidate-{uuid4().hex}"
    session = client.post("/candidate/session", json={"anon_token": anon_token})
    assert session.status_code == 200
    session_data = session.json()
    assert session_data["anon_token"] == anon_token
    assert session_data["session_secret"]

    headers = {
        "X-Anon-Token": anon_token,
        "X-Session-Secret": session_data["session_secret"],
    }

    submit = client.post(
        "/candidate/submit",
        headers=headers,
        json={
            "anon_token": anon_token,
            "task_id": "FH-4",
            "lang_code": "en",
            "task_artifact": {"csv": "id,score\n1,10\n"},
            "checkpoints": [
                {"checkpoint": 1, "completed": True, "pasted_chars": 0},
                {"checkpoint": "paste", "pasted_chars": 201},
            ],
            "started_at": "2027-01-01T10:00:00+00:00",
        },
    )
    assert submit.status_code == 200
    data = submit.json()
    assert data["submission_id"]
    assert len(data["viva_questions"]) == 3
    assert data["paste_flag"] is True

    viva = client.post(
        "/candidate/viva",
        headers=headers,
        json={
            "anon_token": anon_token,
            "submission_id": data["submission_id"],
            "task_id": "FH-4",
            "lang_code": "en",
            "questions": data["viva_questions"],
            "answers": [
                "I normalized the values and checked the resulting rows carefully.",
                "I compared the cleaned output with the task requirements and verified the changes.",
                "I would test empty rows, duplicate records, and malformed CSV before trusting it.",
            ],
            "started_at": data["viva_started_at"],
        },
    )
    assert viva.status_code == 200
    assert viva.json()["verdict"] == "FLAGGED"
    assert viva.json()["paste_flag"] is True


def test_reviewer_decision_persists_reason():
    anon_token = f"anon-test-review-{uuid4().hex}"
    session = client.post("/candidate/session", json={"anon_token": anon_token})
    assert session.status_code == 200
    headers = {
        "X-Anon-Token": anon_token,
        "X-Session-Secret": session.json()["session_secret"],
    }

    submit = client.post(
        "/candidate/submit",
        headers=headers,
        json={"task_artifact": {"csv": "id,score\n1,10\n"}, "checkpoints": []},
    )
    assert submit.status_code == 200

    decision = client.post(
        "/reviewer/decision",
        json={
            "anon_token": anon_token,
            "decision": "REVERIFY",
            "reason": "Need a clearer explanation of the edge case.",
        },
    )
    assert decision.status_code == 200
    assert decision.json()["reason"]


def test_api_prefix_and_live_reviewer_outputs():
    anon_token = f"anon-api-prefix-{uuid4().hex}"
    session = client.post("/api/candidate/session", json={"anon_token": anon_token})
    assert session.status_code == 200
    headers = {
        "X-Anon-Token": anon_token,
        "X-Session-Secret": session.json()["session_secret"],
    }

    submit = client.post(
        "/api/candidate/submit",
        headers=headers,
        json={
            "task_artifact": {"csv": "candidate_id,skill,score,status\nC001,Python,95,Verified\n"},
            "checkpoints": [],
        },
    )
    assert submit.status_code == 200

    viva = client.post(
        "/api/candidate/viva",
        headers=headers,
        json={
            "submission_id": submit.json()["submission_id"],
            "answers": [
                "I checked the changed score against the task requirement and surrounding rows.",
                "I verified the cleaned row and confirmed the status before submitting.",
                "I would test empty values, duplicates, malformed CSV, and unexpected scores.",
            ],
        },
    )
    assert viva.status_code == 200
    assert viva.json()["verdict"] == "CLEAN"
    assert viva.json()["paste_flag"] is False

    shortlist = client.get("/api/employer/shortlist")
    assert shortlist.status_code == 200
    assert shortlist.json()["candidates"][0]["anon_token"] == anon_token
    assert shortlist.json()["locked"] is False

    lock = client.post("/api/employer/lock")
    assert lock.status_code == 200

    locked_view = client.get("/api/employer/shortlist")
    assert locked_view.status_code == 200
    assert locked_view.json()["locked"] is True

    audit = client.get("/api/employer/audit")
    assert audit.status_code == 200
    assert any(entry["action"] == "SHORTLIST_LOCKED" for entry in audit.json()["entries"])


def test_reviewer_queue_exposes_flag_reasons():
    anon_token = f"anon-flag-queue-{uuid4().hex}"
    session = client.post("/candidate/session", json={"anon_token": anon_token})
    headers = {
        "X-Anon-Token": anon_token,
        "X-Session-Secret": session.json()["session_secret"],
    }
    submit = client.post(
        "/candidate/submit",
        headers=headers,
        json={
            "task_artifact": {"csv": "candidate_id,skill,score,status\nC001,Python,95,Verified\n"},
            "checkpoints": [{"checkpoint": "paste", "pasted_chars": 250}],
        },
    )
    assert submit.status_code == 200

    viva = client.post(
        "/candidate/viva",
        headers=headers,
        json={
            "submission_id": submit.json()["submission_id"],
            "answers": [
                "I made this change because the score was inconsistent with the surrounding entries.",
                "I verified it against the task requirements and inspected the neighboring rows.",
                "I would test duplicate ids and empty fields before trusting the result.",
            ],
        },
    )
    assert viva.status_code == 200
    assert viva.json()["verdict"] == "FLAGGED"

    queue = client.get("/reviewer/queue")
    assert queue.status_code == 200
    item = next(row for row in queue.json()["items"] if row["anon_token"] == anon_token)
    assert item["flag_reasons"]


def test_retried_submission_uses_only_latest_viva_questions():
    anon_token = f"anon-viva-retry-{uuid4().hex}"
    session = client.post("/candidate/session", json={"anon_token": anon_token})
    assert session.status_code == 200
    headers = {
        "X-Anon-Token": anon_token,
        "X-Session-Secret": session.json()["session_secret"],
    }

    first = client.post(
        "/candidate/submit",
        headers=headers,
        json={"task_artifact": {"csv": "id,score\n1,10\n"}, "checkpoints": []},
    )
    assert first.status_code == 200

    second = client.post(
        "/candidate/submit",
        headers=headers,
        json={"task_artifact": {"csv": "id,score\n1,20\n"}, "checkpoints": []},
    )
    assert second.status_code == 200
    assert len(second.json()["viva_questions"]) == 3

    viva = client.post(
        "/candidate/viva",
        headers=headers,
        json={
            "submission_id": second.json()["submission_id"],
            "answers": [
                "I checked the changed score against the task requirement.",
                "I verified the updated row and compared it with the surrounding data.",
                "I would test duplicate ids, empty values, and malformed CSV before trusting it.",
            ],
        },
    )
    assert viva.status_code == 200
