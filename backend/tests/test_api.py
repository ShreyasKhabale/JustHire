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
    assert viva.json()["verdict"] == "CLEAN"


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
