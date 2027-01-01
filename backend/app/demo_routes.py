import base64, hashlib, json, time
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from app.main import db, AES, audit, decrypt_pii

DEMO = {
    "CAND-A19F": {
        "resume_rank": 3, "score": 92, "paste_flag": False, "status": "CLEAN",
        "name": "Aarav More", "college": "Unranked Tier-3 College", "email": "aarav@example.com",
    },
    "CAND-B42C": {
        "resume_rank": 1, "score": 54, "paste_flag": False, "status": "CLEAN",
        "name": "Bhavya Shah", "college": "Elite Campus Institute", "email": "bhavya@example.com",
    },
    "CAND-C87D": {
        "resume_rank": 2, "score": 48, "paste_flag": True, "status": "HITL_FLAG",
        "name": "Chirag Patil", "college": "Demo City College", "email": "chirag@example.com",
    },
    "CAND-D04E": {
        "resume_rank": 4, "score": 81, "paste_flag": False, "status": "CLEAN",
        "name": "Diya Rao", "college": "Demo District College", "email": "diya@example.com",
    },
}

router = APIRouter(prefix="/demo", tags=["Round 2 demo"])
SIGNING_KEY = Ed25519PrivateKey.from_private_bytes(hashlib.sha256(b"justhire-rings-demo-signing-key").digest())

def now():
    return datetime.now(timezone.utc).isoformat()

def seed():
    c=db()
    for table in ("reviewer_decisions","audit_logs","viva_sessions","checkpoints","submissions","shortlist","candidates","pii_vault"):
        c.execute(f"DELETE FROM {table}")
    c.execute("UPDATE system_state SET shortlist_locked=0 WHERE id=1")
    for token,d in DEMO.items():
        secret_hash=hashlib.sha256(("demo-"+token).encode()).hexdigest()
        c.execute("INSERT INTO candidates VALUES(?,?,?,?,?,?)",(token,secret_hash,time.time(),time.time()+3600,d["resume_rank"],d["status"]))
        nonce=hashlib.sha256((token+"-nonce").encode()).digest()[:12]
        pii=json.dumps({"name":d["name"],"college":d["college"],"email":d["email"]},sort_keys=True).encode()
        c.execute("INSERT INTO pii_vault VALUES(?,?,?)",(token,AES.encrypt(nonce,pii,None),nonce))
        c.execute("INSERT INTO submissions(anon_token,score,paste_flag,answer,submitted_at) VALUES(?,?,?,?,?)",(token,d["score"],int(d["paste_flag"]),f"Synthetic task evidence for {token}",now()))
        q="Explain the key change in your submission and why it is correct."
        verdict="FLAGGED" if d["status"]=="HITL_FLAG" else "CLEAN"
        answer="I cannot explain the key change." if verdict=="FLAGGED" else "I handled the edge case and can explain why the implementation works."
        c.execute("INSERT INTO viva_sessions(anon_token,question,answer,verdict,started_at,ended_at) VALUES(?,?,?,?,?,?)",(token,q,answer,verdict,time.time()-60,time.time()))
    c.commit(); c.close()
    for token,d in DEMO.items():
        audit(token,"system","DEMO_SEEDED",{"resume_rank":d["resume_rank"],"score":d["score"],"status":d["status"]})
    return {"seeded":True,"synthetic_data":True,"candidates":len(DEMO)}

@router.post("/seed")
def demo_seed():
    return seed()

@router.get("/shortlist")
def demo_shortlist():
    c=db()
    rows=c.execute("SELECT anon_token,resume_rank,score,state FROM candidates JOIN submissions USING(anon_token) ORDER BY score DESC,anon_token").fetchall()
    locked=bool(c.execute("SELECT shortlist_locked FROM system_state WHERE id=1").fetchone()["shortlist_locked"])
    c.execute("DELETE FROM shortlist")
    for i,r in enumerate(rows,1):
        c.execute("INSERT INTO shortlist VALUES(?,?,?,?)",(r["anon_token"],i,r["score"],int(locked)))
    c.commit(); c.close()
    return {"disclaimer":"Simulated Shortlist (Synthetic Data)","locked":locked,"candidates":[{"anon_token":r["anon_token"],"blind_rank":i+1,"score":r["score"],"status":r["state"],"resume_rank":None} for i,r in enumerate(rows)]}

@router.post("/lock")
def demo_lock():
    c=db(); c.execute("UPDATE system_state SET shortlist_locked=1 WHERE id=1"); c.execute("UPDATE shortlist SET locked=1"); c.commit(); c.close()
    audit(None,"employer","LOCK_BLIND_SHORTLIST",{"reason":"Finalize & Lock Blind Shortlist"})
    return {"locked":True}

@router.get("/reviewer")
def demo_reviewer():
    c=db(); rows=c.execute("SELECT c.anon_token,s.score,s.paste_flag,c.state,v.question,v.answer,v.verdict FROM candidates c JOIN submissions s USING(anon_token) LEFT JOIN viva_sessions v USING(anon_token) WHERE c.state='HITL_FLAG'").fetchall(); c.close()
    return {"items":[dict(r) for r in rows]}

@router.post("/reviewer/{anon_token}/decision")
def demo_decision(anon_token:str, decision:str="REVERIFY", reason:str="Demo reviewer verification required"):
    if decision not in {"APPROVE","REVERIFY","REJECT"}: raise HTTPException(400,"Invalid decision")
    c=db(); c.execute("INSERT INTO reviewer_decisions(anon_token,decision,reason,created_at) VALUES(?,?,?,?)",(anon_token,decision,reason,now()))
    state={"APPROVE":"CLEAN","REVERIFY":"REVERIFY","REJECT":"REJECTED"}[decision]
    c.execute("UPDATE candidates SET state=? WHERE anon_token=?",(state,anon_token)); c.commit(); c.close()
    audit(anon_token,"reviewer","DECISION",{"decision":decision,"reason":reason})
    return {"anon_token":anon_token,"decision":decision,"reason":reason}

@router.post("/reveal/{anon_token}")
def demo_reveal(anon_token:str):
    c=db(); locked=bool(c.execute("SELECT shortlist_locked FROM system_state WHERE id=1").fetchone()["shortlist_locked"]); eligible=c.execute("SELECT 1 FROM shortlist WHERE anon_token=?",(anon_token,)).fetchone(); c.close()
    if not locked: raise HTTPException(403,"Lock shortlist before reveal")
    if not eligible: raise HTTPException(404,"Candidate not in shortlist")
    data=decrypt_pii(anon_token); audit(anon_token,"employer","IDENTITY_REVEALED",{"reason":"Post-lock reveal"})
    return {"anon_token":anon_token,**data}

@router.get("/pow/{anon_token}")
def demo_pow(anon_token:str):
    c=db(); r=c.execute("SELECT c.anon_token,c.resume_rank,c.state,s.score,s.paste_flag FROM candidates c JOIN submissions s USING(anon_token) WHERE c.anon_token=?",(anon_token,)).fetchone(); cps=c.execute("SELECT seq,content_hash,previous_hash,created_at FROM checkpoints WHERE anon_token=? ORDER BY seq",(anon_token,)).fetchall(); c.close()
    if not r: raise HTTPException(404,"Candidate not found")
    payload={"@context":"https://w3id.org/rings/v1","type":"ProofOfWork","anon_token":r["anon_token"],"score":r["score"],"status":r["state"],"paste_flag":bool(r["paste_flag"]),"checkpoint_chain":[dict(x) for x in cps],"issued_at":now()}
    body=json.dumps(payload,sort_keys=True,separators=(",",":")).encode(); sig=SIGNING_KEY.sign(body); pub=SIGNING_KEY.public_key().public_bytes(serialization.Encoding.Raw,serialization.PublicFormat.Raw)
    return {"payload":payload,"algorithm":"Ed25519","signature":base64.urlsafe_b64encode(sig).decode(),"public_key":base64.urlsafe_b64encode(pub).decode()}

@router.post("/pow/verify")
def demo_verify(document:dict):
    try:
        body=json.dumps(document["payload"],sort_keys=True,separators=(",",":")).encode()
        Ed25519PublicKey.from_public_bytes(base64.urlsafe_b64decode(document["public_key"])).verify(base64.urlsafe_b64decode(document["signature"]),body)
        return {"valid":True}
    except Exception:
        return {"valid":False}
