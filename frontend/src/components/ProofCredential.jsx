import { useState } from "react";
import "./ProofCredential.css";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

export default function ProofCredential({ token, compact = false }) {
  const [proof, setProof] = useState(null);
  const [verified, setVerified] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  async function loadProof() {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE}/pow/${encodeURIComponent(token)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data?.detail || `HTTP ${response.status}`);
      setProof(data);
      const verifyResponse = await fetch(`${API_BASE}/pow/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const verifyData = await verifyResponse.json();
      setVerified(Boolean(verifyData?.valid));
    } catch (requestError) {
      setProof(null);
      setVerified(null);
      setError(requestError?.message || "Proof credential is unavailable.");
    } finally {
      setBusy(false);
    }
  }

  async function copyProof() {
    if (!proof) return;
    const text = JSON.stringify(proof, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Copy was blocked by the browser.");
    }
  }

  return (
    <section className={`emp-proof-card ${compact ? "is-compact" : ""}`} aria-label="Proof of work credential">
      <div className="emp-proof-head">
        <div>
          <span className="emp-split-kicker">Portable credential</span>
          <h4>Proof of Work</h4>
        </div>
        <span className={`emp-proof-seal ${verified === true ? "is-valid" : ""}`}>{verified === true ? "✓ VERIFIED" : "UNVERIFIED"}</span>
      </div>

      {!proof ? (
        <div className="emp-proof-empty">
          <div className="emp-proof-qr" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
          <div>
            <strong>Generate a shareable verification proof</strong>
            <p>Signed with Ed25519 and tied to {token || "this candidate"}.</p>
            <button type="button" className="emp-btn emp-btn-secondary emp-btn-sm" onClick={loadProof} disabled={busy || !token}>
              {busy ? "Verifying…" : "Generate & verify proof"}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="emp-proof-grid">
            <div><span>Status</span><strong>{proof.payload?.viva_verdict || proof.payload?.state || "VERIFIED"}</strong></div>
            <div><span>Score</span><strong>{proof.payload?.score ?? "—"}/100</strong></div>
            <div><span>Issued</span><strong>{proof.payload?.issued_at ? new Date(proof.payload.issued_at).toLocaleString("en-IN") : "—"}</strong></div>
          </div>
          <div className="emp-proof-id"><span>Credential token</span><code>{proof.payload?.anon_token}</code></div>
          <div className="emp-proof-actions">
            <button type="button" className="emp-btn emp-btn-secondary emp-btn-sm" onClick={copyProof}>
              {copied ? "Copied ✓" : "Copy credential JSON"}
            </button>
            <span className={`emp-proof-valid ${verified ? "is-valid" : ""}`}>
              {verified ? "Signature verified" : "Signature not verified"}
            </span>
          </div>
        </>
      )}
      {error ? <p className="emp-form-error" role="alert">{error}</p> : null}
    </section>
  );
}
