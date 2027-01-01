import { useMemo, useState } from "react";
import {
  decisionLabel,
  formatAction,
  formatClock,
  formatDateTime,
  normalizeActor,
  sortAuditNewestFirst,
} from "./employerUtils.js";

const ACTOR_FILTERS = [
  { value: "all", label: "All actors" },
  { value: "employer", label: "Employer" },
  { value: "reviewer", label: "Reviewer" },
  { value: "candidate", label: "Candidate" },
  { value: "system", label: "System" },
];

export default function AuditLog({ audit, busy, onRefresh }) {
  const [actorFilter, setActorFilter] = useState("all");
  const [search, setSearch] = useState("");

  const allEntries = useMemo(
    () => sortAuditNewestFirst(audit?.entries || []),
    [audit?.entries],
  );

  const counts = useMemo(() => {
    const base = { all: allEntries.length, employer: 0, reviewer: 0, candidate: 0, system: 0 };
    for (const entry of allEntries) {
      const actor = String(entry.actor || "system").toLowerCase();
      if (actor in base) base[actor] += 1;
      else base.system += 1;
    }
    return base;
  }, [allEntries]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return allEntries.filter((entry) => {
      const actor = String(entry.actor || "system").toLowerCase();
      if (actorFilter !== "all") {
        const matchesActor =
          actorFilter === "system" ? !["employer", "reviewer", "candidate"].includes(actor) : actor === actorFilter;
        if (!matchesActor) return false;
      }
      if (!query) return true;
      const haystack = [
        entry.anonToken,
        entry.action,
        formatAction(entry.action),
        entry.reason,
        entry.actor,
        entry.decision,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [allEntries, actorFilter, search]);

  return (
    <div className="emp-stack">
      <div className="emp-section-heading emp-section-heading-lg">
        <div>
          <p className="emp-eyebrow">Accountability trail</p>
          <h2>Audit log</h2>
          <p className="emp-muted">
            Sensitive actions across candidate, employer and reviewer flows. Newest entries appear first.
          </p>
        </div>
        <button type="button" className="emp-btn emp-btn-ghost emp-btn-sm" onClick={onRefresh} disabled={busy}>
          {busy ? "Refreshing…" : "↻ Refresh log"}
        </button>
      </div>

      {audit?.note ? (
        <div className="emp-note" role="note">
          {audit.note}
        </div>
      ) : null}

      <section className="emp-audit-card" aria-label="Audit entries">
        <div className="emp-audit-toolbar">
          <div className="emp-filter-chips" role="group" aria-label="Filter by actor">
            {ACTOR_FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                className={`emp-filter-chip ${actorFilter === filter.value ? "is-active" : ""}`}
                onClick={() => setActorFilter(filter.value)}
                aria-pressed={actorFilter === filter.value}
              >
                {filter.label}
                <span className="emp-filter-count">{counts[filter.value] ?? 0}</span>
              </button>
            ))}
          </div>
          <label className="emp-search">
            <span className="emp-sr-only">Search audit log</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search token, action or reason…"
            />
          </label>
        </div>

        {filtered.length === 0 ? (
          <div className="emp-empty-inline emp-empty-inline-lg">
            {allEntries.length === 0
              ? "No audit entries yet. Lock the shortlist, reveal an identity or record a reviewer decision to add entries."
              : "No audit entries match these filters."}
          </div>
        ) : (
          <div className="emp-table-wrap">
            <table className="emp-audit-table">
              <thead>
                <tr>
                  <th scope="col">Time (IST)</th>
                  <th scope="col">Actor</th>
                  <th scope="col">Action</th>
                  <th scope="col">Candidate</th>
                  <th scope="col">Reason / details</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((entry) => {
                  const actor = normalizeActor(entry.actor);
                  const actorKey = String(entry.actor || "system").toLowerCase();
                  return (
                    <tr key={entry.id}>
                      <td className="emp-nowrap">
                        <time dateTime={entry.at} title={formatDateTime(entry.at)}>
                          {formatClock(entry.at)}
                        </time>
                        {entry.source === "local-session" ? (
                          <span className="emp-source-tag">session</span>
                        ) : null}
                      </td>
                      <td>
                        <span className={`emp-actor emp-actor-${actorKey}`}>{actor}</span>
                      </td>
                      <td>
                        <span className="emp-action-name">{formatAction(entry.action)}</span>
                        {entry.decision ? (
                          <span className="emp-chip emp-chip-neutral emp-decision-chip">
                            {decisionLabel(entry.decision)}
                          </span>
                        ) : null}
                      </td>
                      <td className="emp-mono">{entry.anonToken || "—"}</td>
                      <td className="emp-reason-cell">{entry.reason || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="emp-audit-footer">
          Showing {filtered.length} of {allEntries.length} entries
        </div>
      </section>

      <p className="emp-footnote">
        Audit entries in this prototype are append-oriented application records. Immutability, access control and
        retention must be validated before production use.
      </p>
    </div>
  );
}
