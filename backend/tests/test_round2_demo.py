from fastapi.testclient import TestClient
from app.main import app

client=TestClient(app)

def test_round2_demo_matches_master_scenario():
    seeded=client.post("/demo/seed")
    assert seeded.status_code==200
    assert seeded.json()["candidates"]==4

    shortlist=client.get("/demo/shortlist")
    assert shortlist.status_code==200
    rows=shortlist.json()["candidates"]

    assert [(r["anon_token"],r["blind_rank"],r["score"],r["resume_rank"],r["status"]) for r in rows] == [
        ("CAND-A19F",1,92,None,"CLEAN"),
        ("CAND-D04E",2,81,None,"CLEAN"),
        ("CAND-B42C",3,54,None,"CLEAN"),
        ("CAND-C87D",4,48,None,"HITL_FLAG"),
    ]
    assert all(r["resume_rank"] is None for r in rows)

    reviewer=client.get("/demo/reviewer")
    assert reviewer.status_code==200
    assert [x["anon_token"] for x in reviewer.json()["items"]]==["CAND-C87D"]

    blocked=client.post("/demo/reveal/CAND-A19F")
    assert blocked.status_code==403

    locked=client.post("/demo/lock")
    assert locked.status_code==200
    assert locked.json()["locked"] is True

    reveal=client.post("/demo/reveal/CAND-A19F")
    assert reveal.status_code==200
    assert reveal.json()["name"]=="Aarav More"
    assert reveal.json()["college"]=="Unranked Tier-3 College"

    pow_doc=client.get("/demo/pow/CAND-A19F")
    assert pow_doc.status_code==200
    assert pow_doc.json()["payload"]["score"]==92
    assert pow_doc.json()["algorithm"]=="Ed25519"

    verified=client.post("/demo/pow/verify",json=pow_doc.json())
    assert verified.status_code==200
    assert verified.json()["valid"] is True
