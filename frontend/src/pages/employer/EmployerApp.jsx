import { useCallback, useEffect, useState } from "react";
import "./EmployerApp.css";
import AuditLog from "./AuditLog.jsx";
import ResumeCompare from "./ResumeCompare.jsx";
import ReviewerQueue from "./ReviewerQueue.jsx";
import ShortlistBoard from "./ShortlistBoard.jsx";
import {
  SOURCE_MODES,
  createEmployerApi,
  getInitialSourceMode,
  resolveApiBaseUrl,
} from "./employerApi.js";
import { decisionLabel } from "./employerUtils.js";

const EMPTY_HUB = {
  loading: true,
  error: null,
  shortlist: null,
  queue: { items: [], note: null },
  audit: { entries: [], note: null },
};

const TABS = [
  { id: "shortlist", label: "Blind shortlist" },
  { id: "review", label: "Reviewer queue" },
  { id: "audit", label: "Audit log" },
];

function Toast({ toast, onDismiss }) {
  if (!toast) return null;
  return (
    <div className={`emp-toast emp-toast-${toast.type || "success"}`} role="status" aria-live="polite">
      <span>{toast.message}</span>
      <button type="button" className="emp-toast-close" onClick={onDismiss} aria-label="Dismiss notification">
        ×
      </button>
    </div>
  );
}

export default function EmployerApp({ initialMode, apiBaseUrl } = {}) {
  const [sourceMode, setSourceMode] = useState(() => {
    if (initialMode && SOURCE_MODES.some((mode) => mode.value === initialMode)) return initialMode;
    return getInitialSourceMode();
  });
  const [api, setApi] = useState(() =>
    createEmployerApi({
      mode: initialMode && SOURCE_MODES.some((mode) => mode.value === initialMode) ? initialMode : getInitialSourceMode(),
      baseUrl: apiBaseUrl ?? resolveApiBaseUrl(),
    }),
  );
  const [tab, setTab] = useState("shortlist");
  const [hub, setHub] = useState(EMPTY_HUB);
  const [identities, setIdentities] = useState({});
  const [busyAction, setBusyAction] = useState(null);
  const [actionError, setActionError] = useState("");
  const [toast, setToast] = useState(null);

  const activeMode = SOURCE_MODES.find((mode) => mode.value === sourceMode) || SOURCE_MODES[0];

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const [shortlist, queue, audit] = await Promise.all([
          api.getShortlist(),
          api.getReviewerQueue(),
          api.getAuditLog(),
        ]);
        if (ignore) return;
        setHub({ loading: false, error: null, shortlist, queue, audit });
      } catch (error) {
        if (ignore) return;
        setHub({
          loading: false,
          error: error?.message || "Unable to load employer data.",
          shortlist: null,
          queue: { items: [], note: null },
          audit: { entries: [], note: null },
        });
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, [api]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 5500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const fetchFresh = useCallback(async () => {
    const [shortlist, queue, audit] = await Promise.all([
      api.getShortlist(),
      api.getReviewerQueue(),
      api.getAuditLog(),
    ]);
    return { loading: false, error: null, shortlist, queue, audit };
  }, [api]);

  const refresh = useCallback(async () => {
    setBusyAction("refresh");
    setActionError("");
    try {
      const data = await fetchFresh();
      setHub(data);
      setToast({ type: "success", message: "Employer hub refreshed." });
    } catch (error) {
      const message = error?.message || "Unable to refresh employer data.";
      setActionError(message);
      setToast({ type: "error", message });
    } finally {
      setBusyAction(null);
    }
  }, [fetchFresh]);

  function handleModeChange(nextMode) {
    if (nextMode === sourceMode) return;
    setSourceMode(nextMode);
    setApi(createEmployerApi({ mode: nextMode, baseUrl: apiBaseUrl ?? resolveApiBaseUrl() }));
    setHub(EMPTY_HUB);
    setIdentities({});
    setBusyAction(null);
    setActionError("");
    setToast(null);
  }

  async function handleLock() {
    setBusyAction("lock");
    setActionError("");
    try {
      await api.lockShortlist();
      const data = await fetchFresh();
      setHub(data);
      setToast({ type: "success", message: "Blind shortlist locked. Identity reveal is now enabled." });
      return true;
    } catch (error) {
      const message = error?.message || "Could not lock the shortlist.";
      setActionError(message);
      setToast({ type: "error", message });
      return false;
    } finally {
      setBusyAction(null);
    }
  }

  async function handleReveal(anonToken) {
    setBusyAction(`reveal:${anonToken}`);
    setActionError("");
    try {
      const identity = await api.revealIdentity(anonToken);
      setIdentities((previous) => ({ ...previous, [anonToken]: identity }));
      try {
        const data = await fetchFresh();
        setHub(data);
      } catch {
        // The identity is already shown; keep the current board if the refresh fails.
      }
      setToast({
        type: "success",
        message: `Identity revealed for ${anonToken}. The reveal was written to the audit log.`,
      });
    } catch (error) {
      const message = error?.message || "Could not reveal identity.";
      setActionError(message);
      setToast({ type: "error", message });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRevealAll() {
    const candidates = hub.shortlist?.candidates || [];
    const eligible = candidates.filter(
      (candidate) => candidate.status !== "REJECTED" && !identities[candidate.anonToken],
    );
    if (!hub.shortlist?.locked || eligible.length === 0) return;

    setBusyAction("reveal-all");
    setActionError("");
    const revealedNow = {};
    let firstError = "";
    for (const candidate of eligible) {
      try {
        const identity = await api.revealIdentity(candidate.anonToken);
        revealedNow[candidate.anonToken] = identity;
      } catch (error) {
        firstError = error?.message || "Could not reveal an identity.";
        break;
      }
    }
    const count = Object.keys(revealedNow).length;
    if (count > 0) {
      setIdentities((previous) => ({ ...previous, ...revealedNow }));
      try {
        const data = await fetchFresh();
        setHub(data);
      } catch {
        // Keep the revealed identities even if a board refresh fails.
      }
      setToast({
        type: firstError ? "warning" : "success",
        message: firstError
          ? `Revealed ${count} identities, then stopped: ${firstError}`
          : `Revealed ${count} ${count === 1 ? "identity" : "identities"}. Each reveal was logged.`,
      });
    } else if (firstError) {
      setActionError(firstError);
      setToast({ type: "error", message: firstError });
    }
    setBusyAction(null);
  }

  async function handleDecision(anonToken, decision, reason) {
    setBusyAction(`decision:${anonToken}`);
    setActionError("");
    try {
      const result = await api.submitReviewerDecision(anonToken, decision, reason);
      try {
        const data = await fetchFresh();
        setHub(data);
      } catch {
        // Decision is saved; the reviewer queue will refresh on the next reload.
      }
      setToast({
        type: "success",
        message: `${decisionLabel(decision)} recorded for ${anonToken}. Reason saved to the audit log.`,
      });
      return { ok: true, status: result.status || null };
    } catch (error) {
      const message = error?.message || "Could not save the reviewer decision.";
      setActionError(message);
      setToast({ type: "error", message });
      return { ok: false, error: message };
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSeed() {
    setBusyAction("seed");
    setActionError("");
    try {
      await api.seed();
      const data = await fetchFresh();
      setIdentities({});
      setHub(data);
      setToast({
        type: "success",
        message: "Demo data seeded: 4 synthetic candidates with 1 case flagged for human review.",
      });
    } catch (error) {
      const message = error?.message || "Could not seed demo data.";
      setActionError(message);
      setToast({ type: "error", message });
    } finally {
      setBusyAction(null);
    }
  }

  function handleResetMock() {
    setSourceMode("mock");
    setApi(createEmployerApi({ mode: "mock", baseUrl: apiBaseUrl ?? resolveApiBaseUrl() }));
    setHub(EMPTY_HUB);
    setIdentities({});
    setBusyAction(null);
    setActionError("");
    setToast({ type: "success", message: "Mock data reset to the original synthetic scenario." });
  }

  const candidates = hub.shortlist?.candidates || [];
  const flaggedCount = hub.queue?.items?.length || 0;
  const auditCount = hub.audit?.entries?.length || 0;
  const locked = Boolean(hub.shortlist?.locked);
  const showContent = !hub.loading && !hub.error;

  return (
    <main className="emp-app" id="top">
      <div className="emp-shell">
        <header className="emp-topbar">
          <button type="button" className="emp-logo" onClick={() => setTab("shortlist")} aria-label="JustHire employer hub home">
            <span className="emp-mark" aria-hidden="true">
              J
            </span>
            <span>JustHire</span>
          </button>
          <div className="emp-top-meta">
            <span className="emp-top-subtitle">Employer &amp; Reviewer Hub</span>
            <span className={`emp-source-pill emp-source-${sourceMode}`}>
              <span className="emp-source-dot" aria-hidden="true" />
              {activeMode.label}
            </span>
          </div>
        </header>

        <section className="emp-hero" aria-label="Overview">
          <div className="emp-hero-copy">
            <p className="emp-eyebrow">Proof over pedigree · Round 2 employer console</p>
            <h1>Hire on evidence, not pedigree.</h1>
            <p>
              Review anonymous work evidence, lock the blind shortlist before revealing identities, and route
              suspicious cases to a human reviewer with a replayable trail.
            </p>
          </div>
          <div className="emp-hero-stats" aria-label="Current snapshot">
            <div className="emp-stat">
              <span className="emp-stat-label">Shortlist</span>
              <strong>{hub.loading ? "…" : candidates.length}</strong>
              <span className="emp-stat-sub">{locked ? "locked" : "open"}</span>
            </div>
            <div className="emp-stat">
              <span className="emp-stat-label">Human review</span>
              <strong>{hub.loading ? "…" : flaggedCount}</strong>
              <span className="emp-stat-sub">flagged cases</span>
            </div>
            <div className="emp-stat">
              <span className="emp-stat-label">Audit entries</span>
              <strong>{hub.loading ? "…" : auditCount}</strong>
              <span className="emp-stat-sub">recorded actions</span>
            </div>
          </div>
        </section>

        <section className="emp-source-bar" aria-label="Data source">
          <div className="emp-source-controls">
            <span className="emp-source-label">Data source</span>
            <div className="emp-segmented" role="group" aria-label="Choose data source">
              {SOURCE_MODES.map((mode) => (
                <button
                  key={mode.value}
                  type="button"
                  className={sourceMode === mode.value ? "is-active" : ""}
                  onClick={() => handleModeChange(mode.value)}
                  aria-pressed={sourceMode === mode.value}
                  disabled={Boolean(busyAction)}
                >
                  {mode.label}
                </button>
              ))}
            </div>
            <span className="emp-source-desc">{activeMode.description}</span>
          </div>
          <div className="emp-source-actions">
            {sourceMode === "mock" ? (
              <button
                type="button"
                className="emp-btn emp-btn-ghost emp-btn-sm"
                onClick={handleResetMock}
                disabled={Boolean(busyAction)}
              >
                Reset mock data
              </button>
            ) : null}
            {sourceMode === "demo" ? (
              <button
                type="button"
                className="emp-btn emp-btn-secondary emp-btn-sm"
                onClick={handleSeed}
                disabled={Boolean(busyAction)}
              >
                {busyAction === "seed" ? "Seeding…" : "Seed demo data"}
              </button>
            ) : null}
            <button
              type="button"
              className="emp-btn emp-btn-ghost emp-btn-sm"
              onClick={refresh}
              disabled={hub.loading || Boolean(busyAction)}
            >
              {busyAction === "refresh" ? "Refreshing…" : "Refresh"}
            </button>
          </div>
        </section>

        <nav className="emp-tabs" role="tablist" aria-label="Employer hub sections">
          {TABS.map((item) => {
            const badge = item.id === "review" ? flaggedCount : item.id === "audit" ? auditCount : candidates.length;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`emp-tab-${item.id}`}
                aria-selected={active}
                aria-controls={`emp-panel-${item.id}`}
                className={`emp-tab ${active ? "is-active" : ""}`}
                onClick={() => setTab(item.id)}
              >
                {item.label}
                <span className={`emp-tab-badge ${item.id === "review" && badge > 0 ? "is-alert" : ""}`}>
                  {hub.loading ? "…" : badge}
                </span>
              </button>
            );
          })}
        </nav>

        {hub.loading ? (
          <div className="emp-loading" role="status" aria-live="polite">
            <span className="emp-spinner" aria-hidden="true" />
            Loading employer console from {activeMode.label}…
          </div>
        ) : null}

        {hub.error && !hub.loading ? (
          <div className="emp-alert emp-alert-error emp-alert-lg" role="alert">
            <div>
              <strong>Could not load data from {activeMode.label}.</strong>
              <p>{hub.error}</p>
            </div>
            <div className="emp-alert-actions">
              <button type="button" className="emp-btn emp-btn-secondary emp-btn-sm" onClick={refresh} disabled={Boolean(busyAction)}>
                Retry
              </button>
              {sourceMode === "mock" ? (
                <button type="button" className="emp-btn emp-btn-ghost emp-btn-sm" onClick={handleResetMock}>
                  Reset mock data
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {showContent ? (
          <div role="tabpanel" id={`emp-panel-${tab}`} aria-labelledby={`emp-tab-${tab}`} className="emp-panel">
            {tab === "shortlist" ? (
              <>
                <ShortlistBoard
                  shortlist={hub.shortlist}
                  identities={identities}
                  busyAction={busyAction}
                  actionError={actionError}
                  onLock={handleLock}
                  onReveal={handleReveal}
                  onRevealAll={handleRevealAll}
                  onOpenReview={() => setTab("review")}
                />
                <ResumeCompare shortlist={hub.shortlist} identities={identities} />
              </>
            ) : null}
            {tab === "review" ? (
              <ReviewerQueue
                queue={hub.queue}
                busy={Boolean(busyAction && busyAction.startsWith("decision:"))}
                onDecision={handleDecision}
                onOpenShortlist={() => setTab("shortlist")}
                onOpenAudit={() => setTab("audit")}
              />
            ) : null}
            {tab === "audit" ? (
              <AuditLog audit={hub.audit} busy={busyAction === "refresh"} onRefresh={refresh} />
            ) : null}
          </div>
        ) : null}

        <footer className="emp-footer">
          JustHire · Proof Over Pedigree — Just Hire on Skill · Simulated Shortlist (Synthetic Data) · No real PII
        </footer>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </main>
  );
}
