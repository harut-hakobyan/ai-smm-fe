"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type {
  PaidGrowthExecutionPackage,
  PaidGrowthMetaExecution,
  PaidGrowthMetaExecutionState,
} from "@/lib/types";

type Props = {
  selectedSlug: string;
};

function formatDate(value: string | null | undefined): string {
  if (!value) return "Never";

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString();
}

function statusLabel(value: string): string {
  return value.replaceAll("_", " ");
}

export default function PaidGrowthMetaExecutionsPanel({
  selectedSlug,
}: Props) {
  const [state, setState] = useState<PaidGrowthMetaExecutionState | null>(null);
  const [packages, setPackages] = useState<PaidGrowthExecutionPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyPackageId, setBusyPackageId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [executionResponse, packageResponse] = await Promise.all([
      api.get<{ data: PaidGrowthMetaExecutionState }>(
        `/api/v1/tenants/${selectedSlug}/paid-growth/meta-executions`,
      ),
      api.get<{ data: PaidGrowthExecutionPackage[] }>(
        `/api/v1/tenants/${selectedSlug}/paid-growth/execution-packages`,
      ),
    ]);

    setState(executionResponse.data.data);
    setPackages(packageResponse.data.data);

    return executionResponse.data.data;
  }, [selectedSlug]);

  useEffect(() => {
    if (!selectedSlug) return;

    setLoading(true);
    setError("");

    load()
      .catch((caught) => setError(errorMessage(caught)))
      .finally(() => setLoading(false));
  }, [selectedSlug, load]);

  const hasActiveRun = useMemo(
    () => (state?.executions ?? []).some((item) =>
      ["queued", "running"].includes(item.status)
    ),
    [state?.executions],
  );

  useEffect(() => {
    if (!selectedSlug || !hasActiveRun) return;

    const timer = window.setInterval(() => {
      load()
        .then((next) => {
          const newest = next.executions[0];

          if (newest?.status === "completed") {
            setBusyPackageId(null);
            setMessage(
              "Meta objects were created and verified PAUSED. Activation is still unavailable.",
            );
          } else if (newest?.status === "rolled_back") {
            setBusyPackageId(null);
            setMessage(
              "Meta creation failed later in the sequence and the created remote objects were rolled back.",
            );
          } else if (newest?.status === "failed") {
            setBusyPackageId(null);
          }
        })
        .catch((caught) => {
          setBusyPackageId(null);
          setError(errorMessage(caught));
        });
    }, 4000);

    return () => window.clearInterval(timer);
  }, [selectedSlug, hasActiveRun, load]);

  const approvedPackages = useMemo(
    () => packages.filter((item) => item.status === "approved"),
    [packages],
  );

  const latestByPackage = useMemo(() => {
    const map = new Map<number, PaidGrowthMetaExecution>();

    for (const item of state?.executions ?? []) {
      if (!map.has(item.package_id)) {
        map.set(item.package_id, item);
      }
    }

    return map;
  }, [state?.executions]);

  const writerReady =
    state?.execution_enabled === true
    && state?.paused_write_enabled === true;

  async function createPaused(packageItem: PaidGrowthExecutionPackage) {
    if (!selectedSlug || busyPackageId !== null || !writerReady) return;

    setBusyPackageId(packageItem.id);
    setMessage("");
    setError("");

    try {
      await api.post(
        `/api/v1/tenants/${selectedSlug}/paid-growth/execution-packages/${packageItem.id}/create-paused-meta`,
      );

      await load();
      setMessage(
        "PAUSED Meta creation queued. The backend will validate each step, create only PAUSED delivery objects, verify their status, and roll back partial failures.",
      );
    } catch (caught) {
      setBusyPackageId(null);
      setError(errorMessage(caught));
    }
  }

  return (
    <section className="paid-meta-workspace">
      <div className="paid-meta-heading">
        <div>
          <p className="eyebrow">REMOTE META WRITE GATE</p>
          <h3>PAUSED Meta Execution</h3>
          <p>
            This is the only checkpoint that can write campaign objects to Meta.
            It creates a single-image campaign, ad set and ad strictly PAUSED,
            with validate-only checks and rollback. There is no activation action.
          </p>
        </div>
        <span className={writerReady ? "paid-meta-lock is-ready" : "paid-meta-lock"}>
          {writerReady ? "PAUSED writer enabled" : "Writer locked"}
        </span>
      </div>

      <div className="paid-meta-switches">
        <div>
          <span>Master execution switch</span>
          <strong>{state?.execution_enabled ? "ON" : "OFF"}</strong>
        </div>
        <div>
          <span>PAUSED write switch</span>
          <strong>{state?.paused_write_enabled ? "ON" : "OFF"}</strong>
        </div>
        <div>
          <span>Activation</span>
          <strong>OFF · no endpoint</strong>
        </div>
        <div>
          <span>Real-money activation</span>
          <strong>OFF</strong>
        </div>
      </div>

      {!writerReady ? (
        <div className="paid-meta-disabled">
          <strong>Production-safe lock is active.</strong>
          <span>
            Both backend flags must be explicitly enabled before even PAUSED
            Meta objects can be created. Current deployment keeps them OFF.
          </span>
        </div>
      ) : null}

      {message ? (
        <div className="paid-meta-message" role="status" aria-live="polite">
          {message}
        </div>
      ) : null}
      {error ? <div className="inline-error">{error}</div> : null}

      <article className="panel paid-meta-package-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">APPROVED EXECUTION PACKAGES</p>
            <h4>Create PAUSED objects only</h4>
          </div>
          <small>{approvedPackages.length} approved package{approvedPackages.length === 1 ? "" : "s"}</small>
        </div>

        <div className="paid-meta-package-list">
          {approvedPackages.map((item) => {
            const latest = latestByPackage.get(item.id);
            const completed = latest?.status === "completed";
            const running = ["queued", "running"].includes(latest?.status ?? "");
            const busy = busyPackageId === item.id || running;

            return (
              <div className="paid-meta-package-row" key={item.id}>
                <div>
                  <strong>{item.copy_snapshot.headline || "Approved package"}</strong>
                  <span>
                    package v{item.version}
                    {" · "}
                    {item.ad_account_id}
                    {" · "}
                    {item.currency || "currency"} {item.daily_budget_major ?? "—"}/day
                  </span>
                </div>

                <div className="paid-meta-package-actions">
                  <small>
                    {latest
                      ? "Latest: " + statusLabel(latest.status)
                      : "Never written to Meta"}
                  </small>

                  <button
                    type="button"
                    className="button primary"
                    disabled={
                      !writerReady
                      || busyPackageId !== null
                      || completed
                      || running
                    }
                    onClick={() => void createPaused(item)}
                  >
                    {busy
                      ? "Creating PAUSED…"
                      : completed
                        ? "Already created"
                        : "Create PAUSED in Meta"}
                  </button>
                </div>
              </div>
            );
          })}

          {!approvedPackages.length ? (
            <div className="paid-meta-empty-inline">
              Approve a final execution package before Meta creation is available.
            </div>
          ) : null}
        </div>
      </article>

      <div className="paid-meta-execution-list">
        {(state?.executions ?? []).map((item) => {
          const rollbackRows = Object.entries(item.rollback ?? {});
          const isSuccess = item.status === "completed";
          const isRolledBack = item.status === "rolled_back";

          return (
            <article className="paid-meta-execution-card" key={item.id}>
              <div className="paid-meta-execution-head">
                <div>
                  <span className="paid-meta-run-id">#{item.id}</span>
                  <div>
                    <strong>Meta PAUSED execution</strong>
                    <small>
                      package {item.package_uuid || item.package_id}
                      {" · Graph "}
                      {item.graph_version}
                      {" · "}
                      {formatDate(item.created_at)}
                    </small>
                  </div>
                </div>

                <span
                  className={
                    "paid-meta-run-status status-" + item.status
                  }
                >
                  {statusLabel(item.status)}
                </span>
              </div>

              <div className="paid-meta-remote-grid">
                <div>
                  <span>Image hash</span>
                  <strong>{item.image_hash || "Not uploaded"}</strong>
                </div>
                <div>
                  <span>Campaign</span>
                  <strong>{item.campaign_id || "Not created"}</strong>
                </div>
                <div>
                  <span>Ad set</span>
                  <strong>{item.adset_id || "Not created"}</strong>
                </div>
                <div>
                  <span>Creative</span>
                  <strong>{item.creative_id || "Not created"}</strong>
                </div>
                <div>
                  <span>Ad</span>
                  <strong>{item.ad_id || "Not created"}</strong>
                </div>
              </div>

              {isSuccess ? (
                <div className="paid-meta-success">
                  <strong>Remote delivery objects verified PAUSED</strong>
                  <span>
                    Campaign, ad set and ad were read back from Meta and confirmed
                    PAUSED. There is still no activation action in AI SMM.
                  </span>
                </div>
              ) : null}

              {isRolledBack ? (
                <div className="paid-meta-rollback-summary">
                  <strong>Partial Meta creation rolled back</strong>
                  <span>
                    The executor deleted remote objects it had already created after
                    a later step failed.
                  </span>
                </div>
              ) : null}

              {item.error ? (
                <div className="inline-error">{item.error}</div>
              ) : null}

              {rollbackRows.length ? (
                <details className="paid-meta-details">
                  <summary>Rollback audit</summary>
                  <div className="paid-meta-rollback-list">
                    {rollbackRows.map(([name, row]) => (
                      <span
                        key={name}
                        className={row.success ? "is-success" : ""}
                      >
                        {name}:{" "}
                        {row.attempted
                          ? row.success
                            ? "deleted"
                            : "delete failed"
                          : "not created"}
                      </span>
                    ))}
                  </div>
                </details>
              ) : null}

              <details className="paid-meta-details">
                <summary>Preflight / response audit</summary>
                <div className="paid-meta-audit-grid">
                  <div>
                    <span>validate_only</span>
                    <pre>{JSON.stringify(item.preflight ?? {}, null, 2)}</pre>
                  </div>
                  <div>
                    <span>Meta responses</span>
                    <pre>{JSON.stringify(item.responses ?? {}, null, 2)}</pre>
                  </div>
                </div>
              </details>

              <div className="paid-meta-hard-lock">
                <strong>Activation unavailable</strong>
                <span>
                  This record can only represent PAUSED creation or rollback.
                  No button or API route in this checkpoint can set campaign,
                  ad set or ad status to ACTIVE.
                </span>
              </div>
            </article>
          );
        })}

        {!loading && !(state?.executions ?? []).length ? (
          <article className="panel paid-meta-empty">
            <strong>No Meta write attempts yet</strong>
            <p>
              This is expected while the production PAUSED writer switches are OFF.
              Your planning, Meta verification and approvals continue to work without
              making any remote campaign changes.
            </p>
          </article>
        ) : null}

        {loading ? (
          <article className="panel paid-meta-empty">
            Loading PAUSED Meta execution audit…
          </article>
        ) : null}
      </div>
    </section>
  );
}
