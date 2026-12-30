from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_candidate_start_and_submit():
    start = client.post(
        "/candidate/start",
        json={"name":"Demo Candidate","college":"Demo College","email":"demo@example.com"},
    )
    assert start.status_code == 200
    data = start.json()

    headers = {
        "X-Anon-Token": data["anon_token"],
        "X-Session-Secret": data["session_secret"],
    }

    checkpoint = client.post(
        "/candidate/checkpoint",
        headers=headers,
        json={"seq":1,"content":"input output edge case complexity test explain"},
    )
    assert checkpoint.status_code == 200

    submit = client.post(
        "/candidate/submit",
        headers=headers,
        json={"answer":"Explain input/output, edge cases, complexity O(n), test cases, and why the approach works."},
    )
    assert submit.status_code == 200
    assert submit.json()["score"] == 100

    viva = client.post("/candidate/viva", headers=headers, json={"answer":""})
    assert viva.status_code == 200

    viva_done = client.post(
        "/candidate/viva",
        headers=headers,
        json={"answer":"I handled empty input and explained why the linear scan is sufficient."},
    )
    assert viva_done.status_code == 200
    assert viva_done.json()["verdict"] == "CLEAN"

    shortlist = client.get("/employer/shortlist")
    assert shortlist.status_code == 200
    assert any(x["anon_token"] == data["anon_token"] for x in shortlist.json()["candidates"])

    locked = client.post("/employer/lock")
    assert locked.status_code == 200

    reveal = client.post("/employer/reveal", json={"anon_token":data["anon_token"]})
    assert reveal.status_code == 200
    assert reveal.json()["name"] == "Demo Candidate"

    pow_doc = client.get(f"/pow/{data['anon_token']}")
    assert pow_doc.status_code == 200

    verified = client.post("/pow/verify", json=pow_doc.json())
    assert verified.status_code == 200
    assert verified.json()["valid"] is True
