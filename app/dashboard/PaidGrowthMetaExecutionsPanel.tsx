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

function metric(
  value: number | string | null | undefined,
  digits = 2,
): string {
  if (value == null || value === "") return "—";

  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return String(value);

  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: digits,
  }).format(numeric);
}

export default function PaidGrowthMetaExecutionsPanel({
  selectedSlug,
}: Props) {
  const [state, setState] = useState<PaidGrowthMetaExecutionState | null>(null);
  const [packages, setPackages] = useState<PaidGrowthExecutionPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyPackageId, setBusyPackageId] = useState<number | null>(null);
  const [busyExecutionId, setBusyExecutionId] = useState<number | null>(null);
  const [busyPerformanceId, setBusyPerformanceId] = useState<number | null>(null);
  const [busyPauseId, setBusyPauseId] = useState<number | null>(null);
  const [pauseConfirmId, setPauseConfirmId] = useState<number | null>(null);
  const [pauseReason, setPauseReason] = useState("");
  const [busyActivationId, setBusyActivationId] = useState<number | null>(null);
  const [activationConfirmId, setActivationConfirmId] = useState<number | null>(null);
  const [activationPhrase, setActivationPhrase] = useState("");
  const [activationUuid, setActivationUuid] = useState("");
  const [activationBudget, setActivationBudget] = useState("");
  const [activationCurrency, setActivationCurrency] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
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

  const packageById = useMemo(
    () => new Map(packages.map((item) => [item.id, item])),
    [packages],
  );

  const writerReady =
    state?.execution_enabled === true
    && state?.paused_write_enabled === true;

  async function syncExecution(item: PaidGrowthMetaExecution) {
    if (!selectedSlug || busyExecutionId !== null || item.remote_deleted_at) return;

    setBusyExecutionId(item.id);
    setMessage("");
    setError("");

    try {
      const { data } = await api.post<{ data: PaidGrowthMetaExecution }>(
        `/api/v1/tenants/${selectedSlug}/paid-growth/meta-executions/${item.id}/sync`,
      );

      await load();

      const violations = data.data.remote_status?.violations ?? [];

      setMessage(
        violations.length
          ? "Safety monitor found a non-PAUSED Meta object and attempted to restore PAUSED status. Review the audit below."
          : "Remote Meta status synced. AI-managed delivery objects remain PAUSED.",
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyExecutionId(null);
    }
  }

  async function syncPerformance(item: PaidGrowthMetaExecution) {
    if (!selectedSlug || busyPerformanceId !== null || item.remote_deleted_at) return;

    setBusyPerformanceId(item.id);
    setMessage("");
    setError("");

    try {
      await api.post(
        `/api/v1/tenants/${selectedSlug}/paid-growth/meta-executions/${item.id}/performance-sync`,
      );

      await load();
      setMessage(
        "Meta performance synced: spend, delivery, purchases/messages/leads and reported ROAS are now updated.",
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyPerformanceId(null);
    }
  }

  async function pauseExecution(item: PaidGrowthMetaExecution) {
    const reason = pauseReason.trim();

    if (!selectedSlug || busyPauseId !== null || item.remote_deleted_at) return;

    if (reason.length < 3) {
      setError("Add a short reason for the PAUSE audit.");
      return;
    }

    setBusyPauseId(item.id);
    setMessage("");
    setError("");

    try {
      await api.post(
        `/api/v1/tenants/${selectedSlug}/paid-growth/meta-executions/${item.id}/pause`,
        { reason },
      );

      setPauseConfirmId(null);
      setPauseReason("");
      await load();
      setMessage(
        "PAUSE sent to the ad, ad set and campaign and verified remotely. This safety action works even when new ad creation is disabled.",
      );
    } catch (caught) {
      await load().catch(() => undefined);
      setError(errorMessage(caught));
    } finally {
      setBusyPauseId(null);
    }
  }

  async function activateExecution(item: PaidGrowthMetaExecution) {
    const packageItem = packageById.get(item.package_id);

    if (
      !selectedSlug
      || busyActivationId !== null
      || state?.activation_enabled !== true
      || !packageItem
      || item.remote_deleted_at
    ) {
      return;
    }

    const phrase = activationPhrase.trim();
    const uuid = activationUuid.trim();
    const currency = activationCurrency.trim().toUpperCase();
    const budget = Number(activationBudget);
    const approvedBudget = Number(packageItem.daily_budget_major);
    const approvedCurrency = (packageItem.currency || "").trim().toUpperCase();

    if (
      phrase !== "ACTIVATE PAID ADS"
      || uuid !== item.uuid
      || !Number.isFinite(budget)
      || !Number.isFinite(approvedBudget)
      || Math.abs(budget - approvedBudget) > 0.001
      || currency === ""
      || currency !== approvedCurrency
    ) {
      setError(
        "Activation confirmation must exactly match the phrase, execution UUID, approved budget, and currency.",
      );
      return;
    }

    setBusyActivationId(item.id);
    setMessage("");
    setError("");

    try {
      await api.post(
        `/api/v1/tenants/${selectedSlug}/paid-growth/meta-executions/${item.id}/activate`,
        {
          confirmation: phrase,
          execution_uuid: uuid,
          daily_budget: budget,
          currency,
        },
      );

      setActivationConfirmId(null);
      setActivationPhrase("");
      setActivationUuid("");
      setActivationBudget("");
      setActivationCurrency("");
      await load();
      setMessage(
        "Paid delivery was activated after explicit human confirmation and live Meta preflight. Automatic agent activation remains disabled.",
      );
    } catch (caught) {
      await load().catch(() => undefined);
      setError(errorMessage(caught));
    } finally {
      setBusyActivationId(null);
    }
  }

  async function emergencyDelete(item: PaidGrowthMetaExecution) {
    if (!selectedSlug || busyExecutionId !== null || item.remote_deleted_at) return;

    setBusyExecutionId(item.id);
    setMessage("");
    setError("");

    try {
      await api.delete(
        `/api/v1/tenants/${selectedSlug}/paid-growth/meta-executions/${item.id}/remote`,
        { data: { confirm_uuid: item.uuid } },
      );

      setDeleteConfirmId(null);
      await load();
      setMessage(
        "Emergency cleanup completed. Known AI-managed Meta objects were deleted remotely. This immutable package remains locked from being executed again.",
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyExecutionId(null);
    }
  }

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
            Remote creation always starts PAUSED with validate-only checks and rollback.
            Live delivery, when explicitly enabled on the server, requires a separate
            human-only confirmation gate. Automatic agent activation is never allowed.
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
          <span>Safety monitor</span>
          <strong>{state?.paused_safety_monitor_enabled ? "ON" : "OFF"}</strong>
        </div>
        <div>
          <span>Activation</span>
          <strong>
            {state?.activation_enabled ? "ON · human gate" : "OFF"}
          </strong>
        </div>
        <div>
          <span>Automatic activation</span>
          <strong>OFF</strong>
        </div>
        <div>
          <span>Real-money activation</span>
          <strong>
            {state?.real_money_activation_allowed
              ? "HUMAN GATE ONLY"
              : "OFF"}
          </strong>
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
            const completed = [
              "completed",
              "active",
              "paused",
              "safety_violation",
              "remote_deleted",
              "remote_delete_failed",
            ].includes(latest?.status ?? "");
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
          const packageItem = packageById.get(item.package_id);
          const alreadyActivated =
            item.latest_activation_event?.status === "activated"
            || Boolean(item.remote_status?.activation);
          const activationEligible =
            state?.activation_enabled === true
            && ["completed", "paused"].includes(item.status)
            && !alreadyActivated
            && !item.remote_deleted_at
            && Boolean(packageItem);
          const approvedBudget = Number(packageItem?.daily_budget_major);
          const approvedCurrency = (packageItem?.currency || "")
            .trim()
            .toUpperCase();
          const activationFormValid =
            activationPhrase.trim() === "ACTIVATE PAID ADS"
            && activationUuid.trim() === item.uuid
            && Number.isFinite(Number(activationBudget))
            && Number.isFinite(approvedBudget)
            && Math.abs(Number(activationBudget) - approvedBudget) <= 0.001
            && activationCurrency.trim().toUpperCase() === approvedCurrency
            && approvedCurrency !== "";

          return (
            <article className="paid-meta-execution-card" key={item.id}>
              <div className="paid-meta-execution-head">
                <div>
                  <span className="paid-meta-run-id">#{item.id}</span>
                  <div>
                    <strong>
                      {item.status === "active"
                        ? "Meta paid execution · LIVE"
                        : "Meta PAUSED execution"}
                    </strong>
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


              {item.status === "active" ? (
                <div className="paid-meta-live-banner">
                  <strong>LIVE PAID DELIVERY ACTIVE</strong>
                  <span>
                    This execution was activated by an explicit human confirmation.
                    Performance monitoring continues automatically. Automatic agent
                    activation and reactivation are disabled; use Pause now to stop delivery.
                  </span>
                </div>
              ) : null}


              {item.latest_performance_snapshot ? (
                <div className="paid-meta-performance">
                  <div className="paid-meta-performance-head">
                    <div>
                      <span>Latest Meta performance</span>
                      <strong>
                        {formatDate(item.latest_performance_snapshot.observed_at)}
                      </strong>
                    </div>
                    <small>
                      Ad {item.latest_performance_snapshot.ad_status || "—"}
                      {item.latest_performance_snapshot.ad_effective_status
                        ? " · " + item.latest_performance_snapshot.ad_effective_status
                        : ""}
                    </small>
                  </div>

                  <div className="paid-meta-performance-grid">
                    <div>
                      <span>Spend</span>
                      <strong>
                        {metric(item.latest_performance_snapshot.spend, 4)}
                        {item.latest_performance_snapshot.account_currency
                          ? " " + item.latest_performance_snapshot.account_currency
                          : ""}
                      </strong>
                    </div>
                    <div>
                      <span>Impressions</span>
                      <strong>{metric(item.latest_performance_snapshot.impressions, 0)}</strong>
                    </div>
                    <div>
                      <span>Clicks</span>
                      <strong>{metric(item.latest_performance_snapshot.clicks, 0)}</strong>
                    </div>
                    <div>
                      <span>CTR</span>
                      <strong>
                        {metric(item.latest_performance_snapshot.derived_metrics.ctr_percent, 2)}%
                      </strong>
                    </div>
                    <div>
                      <span>Purchases</span>
                      <strong>
                        {metric(item.latest_performance_snapshot.derived_metrics.purchase_actions, 2)}
                      </strong>
                    </div>
                    <div>
                      <span>Messages</span>
                      <strong>
                        {metric(item.latest_performance_snapshot.derived_metrics.message_conversations, 2)}
                      </strong>
                    </div>
                    <div>
                      <span>Leads</span>
                      <strong>
                        {metric(item.latest_performance_snapshot.derived_metrics.lead_actions, 2)}
                      </strong>
                    </div>
                    <div>
                      <span>Reported ROAS</span>
                      <strong>
                        {metric(item.latest_performance_snapshot.derived_metrics.reported_roas, 4)}
                      </strong>
                    </div>
                    <div>
                      <span>Cost / purchase</span>
                      <strong>
                        {metric(item.latest_performance_snapshot.derived_metrics.cost_per_purchase_action, 4)}
                      </strong>
                    </div>
                    <div>
                      <span>CPC</span>
                      <strong>
                        {metric(item.latest_performance_snapshot.derived_metrics.cpc, 4)}
                      </strong>
                    </div>
                  </div>

                  {item.latest_performance_snapshot.insights_error ? (
                    <div className="inline-error">
                      Insights partial error: {item.latest_performance_snapshot.insights_error}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="paid-meta-performance-empty">
                  No Meta performance snapshot yet. Automatic capture runs every
                  15 minutes after remote objects exist.
                </div>
              )}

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

              {item.last_remote_synced_at ? (
                <div className="paid-meta-monitor-summary">
                  <div>
                    <span>Last remote sync</span>
                    <strong>{formatDate(item.last_remote_synced_at)}</strong>
                  </div>
                  <div>
                    <span>Safety incident</span>
                    <strong>
                      {item.safety_violation_at
                        ? formatDate(item.safety_violation_at)
                        : "None"}
                    </strong>
                  </div>
                  <div>
                    <span>Safe after sync</span>
                    <strong>
                      {item.remote_status?.safe_after_sync === false
                        ? "NO"
                        : item.remote_status?.safe_after_sync === true
                          ? "YES"
                          : "Unknown"}
                    </strong>
                  </div>
                </div>
              ) : null}

              {(item.remote_status?.violations ?? []).length ? (
                <div className="paid-meta-safety-incident">
                  <strong>Automatic PAUSED safety correction</strong>
                  <span>
                    Detected: {(item.remote_status.violations ?? [])
                      .map(statusLabel)
                      .join(", ")}. The monitor attempted to set those objects back to PAUSED.
                  </span>
                </div>
              ) : null}

              {Object.keys(item.remote_status ?? {}).length ? (
                <details className="paid-meta-details">
                  <summary>Remote PAUSED monitor audit</summary>
                  <pre className="paid-meta-single-pre">
                    {JSON.stringify(item.remote_status, null, 2)}
                  </pre>
                </details>
              ) : null}

              {item.remote_deleted_at ? (
                <div className="paid-meta-remote-deleted">
                  <strong>Remote objects emergency-deleted</strong>
                  <span>{formatDate(item.remote_deleted_at)}</span>
                </div>
              ) : null}

              {Object.keys(item.remote_delete_audit ?? {}).length ? (
                <details className="paid-meta-details">
                  <summary>Emergency delete audit</summary>
                  <pre className="paid-meta-single-pre">
                    {JSON.stringify(item.remote_delete_audit, null, 2)}
                  </pre>
                </details>
              ) : null}

              {item.ad_id && !item.remote_deleted_at ? (
                <div className="paid-meta-performance-actions">
                  <button
                    type="button"
                    className="button ghost"
                    disabled={busyPerformanceId !== null}
                    onClick={() => void syncPerformance(item)}
                  >
                    {busyPerformanceId === item.id
                      ? "Syncing performance…"
                      : "Sync performance"}
                  </button>

                  <button
                    type="button"
                    className="button ghost paid-meta-pause-action"
                    disabled={busyPauseId !== null}
                    onClick={() => {
                      setPauseConfirmId((current) =>
                        current === item.id ? null : item.id
                      );
                      setPauseReason("");
                    }}
                  >
                    Pause now
                  </button>
                </div>
              ) : null}

              {pauseConfirmId === item.id && !item.remote_deleted_at ? (
                <div className="paid-meta-pause-confirm">
                  <strong>Confirm Meta PAUSE</strong>
                  <span>
                    This sends PAUSED to the ad, ad set and campaign, then reads
                    their statuses back from Meta. It does not create or activate anything.
                  </span>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={pauseReason}
                    placeholder="Reason, e.g. owner stop request, unexpected spend, poor conversion quality."
                    onChange={(event) => setPauseReason(event.target.value)}
                  />
                  <div>
                    <button
                      type="button"
                      className="button ghost"
                      disabled={busyPauseId !== null}
                      onClick={() => {
                        setPauseConfirmId(null);
                        setPauseReason("");
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="button primary"
                      disabled={
                        busyPauseId !== null
                        || pauseReason.trim().length < 3
                      }
                      onClick={() => void pauseExecution(item)}
                    >
                      {busyPauseId === item.id
                        ? "Pausing Meta…"
                        : "Confirm PAUSE"}
                    </button>
                  </div>
                </div>
              ) : null}

              {item.remote_status?.manual_pause ? (
                <div className="paid-meta-manual-pause-audit">
                  <strong>Last manual PAUSE</strong>
                  <span>
                    {item.remote_status.manual_pause.reason || "No reason recorded"}
                    {" · "}
                    {formatDate(item.remote_status.manual_pause.paused_at)}
                    {" · "}
                    {item.remote_status.manual_pause.all_paused
                      ? "all delivery objects verified PAUSED"
                      : "verification incomplete"}
                  </span>
                </div>
              ) : null}

              {item.latest_activation_event ? (
                <div className="paid-meta-activation-audit">
                  <div>
                    <strong>Human activation audit</strong>
                    <span>
                      {statusLabel(item.latest_activation_event.status)}
                      {" · "}
                      {item.latest_activation_event.requested_by?.name || "User"}
                      {" · "}
                      {formatDate(
                        item.latest_activation_event.activated_at
                        || item.latest_activation_event.rolled_back_at
                        || item.latest_activation_event.created_at,
                      )}
                    </span>
                  </div>
                  <details className="paid-meta-details">
                    <summary>Activation preflight / result</summary>
                    <pre className="paid-meta-single-pre">
                      {JSON.stringify(
                        {
                          confirmation: item.latest_activation_event.confirmation_snapshot,
                          preflight: item.latest_activation_event.preflight_snapshot,
                          remote_statuses: item.latest_activation_event.remote_statuses,
                          result: item.latest_activation_event.result,
                          error: item.latest_activation_event.error,
                        },
                        null,
                        2,
                      )}
                    </pre>
                  </details>
                </div>
              ) : null}

              {!item.remote_deleted_at
                && ["completed", "paused"].includes(item.status)
                && !alreadyActivated ? (
                <div
                  className={
                    state?.activation_enabled
                      ? "paid-meta-activation-gate is-enabled"
                      : "paid-meta-activation-gate"
                  }
                >
                  <div className="paid-meta-activation-gate-head">
                    <div>
                      <strong>Human-only activation gate</strong>
                      <span>
                        Fresh Meta status, spend, account assets, budget and currency
                        are revalidated at the moment you click Activate.
                      </span>
                    </div>
                    <small>
                      {state?.activation_enabled
                        ? "Server gate ON"
                        : "Server gate OFF"}
                    </small>
                  </div>

                  {!state?.activation_enabled ? (
                    <div className="paid-meta-activation-disabled">
                      Live delivery is disabled by the production server safety flag.
                      The form cannot activate or spend while this flag is OFF.
                    </div>
                  ) : null}

                  <button
                    type="button"
                    className="button ghost"
                    disabled={!activationEligible || busyActivationId !== null}
                    onClick={() => {
                      const opening = activationConfirmId !== item.id;
                      setActivationConfirmId(opening ? item.id : null);
                      setActivationPhrase("");
                      setActivationUuid("");
                      setActivationBudget("");
                      setActivationCurrency("");
                    }}
                  >
                    {activationConfirmId === item.id
                      ? "Close activation gate"
                      : "Open human activation gate"}
                  </button>

                  {activationConfirmId === item.id && packageItem ? (
                    <div className="paid-meta-activation-confirm">
                      <div className="paid-meta-activation-warning">
                        <strong>This can start real paid delivery.</strong>
                        <span>
                          Approved limit: {packageItem.currency || "currency"}{" "}
                          {String(packageItem.daily_budget_major ?? "—")}/day.
                          Activation is one-time for this execution. Reactivation is unsupported.
                        </span>
                      </div>

                      <div className="paid-meta-activation-grid">
                        <label>
                          Exact phrase
                          <input
                            value={activationPhrase}
                            placeholder="ACTIVATE PAID ADS"
                            onChange={(event) => setActivationPhrase(event.target.value)}
                          />
                        </label>
                        <label>
                          Full execution UUID
                          <input
                            value={activationUuid}
                            placeholder={item.uuid}
                            onChange={(event) => setActivationUuid(event.target.value)}
                          />
                        </label>
                        <label>
                          Approved daily budget
                          <input
                            inputMode="decimal"
                            value={activationBudget}
                            placeholder={String(packageItem.daily_budget_major ?? "")}
                            onChange={(event) => setActivationBudget(event.target.value)}
                          />
                        </label>
                        <label>
                          Currency
                          <input
                            value={activationCurrency}
                            placeholder={packageItem.currency || ""}
                            onChange={(event) => setActivationCurrency(event.target.value)}
                          />
                        </label>
                      </div>

                      <div className="paid-meta-activation-checks">
                        <span className={activationPhrase.trim() === "ACTIVATE PAID ADS" ? "is-ok" : ""}>
                          Phrase exact
                        </span>
                        <span className={activationUuid.trim() === item.uuid ? "is-ok" : ""}>
                          UUID exact
                        </span>
                        <span className={
                          Number.isFinite(Number(activationBudget))
                          && Number.isFinite(approvedBudget)
                          && Math.abs(Number(activationBudget) - approvedBudget) <= 0.001
                            ? "is-ok"
                            : ""
                        }>
                          Budget exact
                        </span>
                        <span className={
                          activationCurrency.trim().toUpperCase() === approvedCurrency
                          && approvedCurrency !== ""
                            ? "is-ok"
                            : ""
                        }>
                          Currency exact
                        </span>
                      </div>

                      <button
                        type="button"
                        className="button primary"
                        disabled={
                          !activationEligible
                          || !activationFormValid
                          || busyActivationId !== null
                        }
                        onClick={() => void activateExecution(item)}
                      >
                        {busyActivationId === item.id
                          ? "Running live Meta preflight…"
                          : "Activate paid delivery"}
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {alreadyActivated && item.status !== "active" && !item.remote_deleted_at ? (
                <div className="paid-meta-reactivation-lock">
                  <strong>Reactivation intentionally unsupported</strong>
                  <span>
                    This execution was activated once and later stopped. Build and
                    approve a fresh package/execution for another paid run.
                  </span>
                </div>
              ) : null}

              {["completed", "active", "paused", "safety_violation", "remote_delete_failed"].includes(item.status)
                && !item.remote_deleted_at ? (
                <div className="paid-meta-safety-actions">
                  {item.status !== "active" ? (
                    <button
                      type="button"
                      className="button ghost"
                      disabled={
                        busyExecutionId !== null
                        || state?.paused_safety_monitor_enabled !== true
                      }
                      onClick={() => void syncExecution(item)}
                    >
                      {busyExecutionId === item.id
                        ? "Checking Meta…"
                        : "Sync remote PAUSED status"}
                    </button>
                  ) : null}

                  <button
                    type="button"
                    className="button ghost"
                    disabled={busyExecutionId !== null}
                    onClick={() => {
                      setDeleteConfirmId((current) =>
                        current === item.id ? null : item.id
                      );
                    }}
                  >
                    Emergency delete remote objects
                  </button>
                </div>
              ) : null}

              {deleteConfirmId === item.id && !item.remote_deleted_at ? (
                <div className="paid-meta-delete-confirm">
                  <strong>Confirm destructive remote cleanup</strong>
                  <span>
                    This deletes the known ad, creative, ad set and campaign created
                    by execution {item.uuid}. It does not enable any new ad.
                  </span>
                  <div>
                    <button
                      type="button"
                      className="button ghost"
                      disabled={busyExecutionId !== null}
                      onClick={() => setDeleteConfirmId(null)}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="button primary"
                      disabled={busyExecutionId !== null}
                      onClick={() => void emergencyDelete(item)}
                    >
                      {busyExecutionId === item.id
                        ? "Deleting remotely…"
                        : "Confirm emergency delete"}
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="paid-meta-hard-lock">
                <strong>
                  {item.status === "active"
                    ? "Live delivery is human-controlled"
                    : alreadyActivated
                      ? "One-time activation already consumed"
                      : state?.activation_enabled
                        ? "Activation requires explicit human confirmation"
                        : "Activation disabled by server safety flag"}
                </strong>
                <span>
                  {item.status === "active"
                    ? "AI SMM will monitor performance but cannot autonomously reactivate or start another paid run. Use Pause now or emergency delete to stop/remove delivery."
                    : alreadyActivated
                      ? "Reactivation is intentionally unsupported. A new paid run requires a fresh approved package and execution."
                      : state?.activation_enabled
                        ? "The server will perform a fresh Meta preflight and requires exact phrase, UUID, approved budget, and currency before any ACTIVE status is sent."
                        : "Production cannot activate or spend through this gate while SOCIAL_PAID_GROWTH_ACTIVATION_ENABLED is OFF."}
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
