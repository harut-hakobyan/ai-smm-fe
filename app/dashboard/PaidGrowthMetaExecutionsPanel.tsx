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

function metric(value: number | string | null | undefined, digits = 2): string {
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
  const [busyExecutionKey, setBusyExecutionKey] = useState<string | null>(null);
  const [pauseExecutionId, setPauseExecutionId] = useState<number | null>(null);
  const [pauseReason, setPauseReason] = useState("");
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

  const executionByPackage = useMemo(() => {
    const map = new Map<number, PaidGrowthMetaExecution>();

    for (const execution of state?.executions ?? []) {
      if (!map.has(execution.package_id)) {
        map.set(execution.package_id, execution);
      }
    }

    return map;
  }, [state]);

  const approvedPackages = useMemo(
    () => packages.filter((item) => item.status === "approved"),
    [packages],
  );

  async function createPaused(item: PaidGrowthExecutionPackage) {
    if (!selectedSlug || busyPackageId !== null || !state?.execution_enabled) return;

    setBusyPackageId(item.id);
    setMessage("");
    setError("");

    try {
      const { data } = await api.post<{ data: PaidGrowthMetaExecution }>(
        `/api/v1/tenants/${selectedSlug}/paid-growth/execution-packages/${item.id}/create-paused`,
      );

      await load();
      setMessage(
        data.data.status === "completed"
          ? "Meta objects were created and verified PAUSED. There is still no activation endpoint."
          : "Meta execution state updated. Review the remote IDs/status below before any later activation work.",
      );
    } catch (caught) {
      await load().catch(() => undefined);
      setError(errorMessage(caught));
    } finally {
      setBusyPackageId(null);
    }
  }

  async function syncExecution(execution: PaidGrowthMetaExecution) {
    if (!selectedSlug || busyExecutionKey) return;

    setBusyExecutionKey("sync-" + execution.id);
    setMessage("");
    setError("");

    try {
      await api.post(
        `/api/v1/tenants/${selectedSlug}/paid-growth/meta-executions/${execution.id}/sync`,
      );
      await load();
      setMessage(
        "Meta status and lifetime insights synced. Monitoring does not change delivery state.",
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyExecutionKey(null);
    }
  }

  async function pauseExecution(execution: PaidGrowthMetaExecution) {
    const reason = pauseReason.trim();

    if (!selectedSlug || busyExecutionKey || reason.length < 3) {
      if (reason.length < 3) {
        setError("Add a short reason for the emergency/manual PAUSE audit.");
      }
      return;
    }

    setBusyExecutionKey("pause-" + execution.id);
    setMessage("");
    setError("");

    try {
      await api.post(
        `/api/v1/tenants/${selectedSlug}/paid-growth/meta-executions/${execution.id}/pause`,
        { reason },
      );
      setPauseExecutionId(null);
      setPauseReason("");
      await load();
      setMessage(
        "PAUSE sent to ad, ad set and campaign. This safety action works even when new paid execution is disabled.",
      );
    } catch (caught) {
      await load().catch(() => undefined);
      setError(errorMessage(caught));
    } finally {
      setBusyExecutionKey(null);
    }
  }

  return (
    <section className="paid-meta-exec-workspace">
      <div className="paid-meta-exec-heading">
        <div>
          <p className="eyebrow">META WRITE GATE</p>
          <h3>PAUSED Meta Objects</h3>
          <p>
            This is the only current Meta write action. It uploads the one approved real
            image and creates campaign, ad set, creative and ad as PAUSED. Activation is
            intentionally absent.
          </p>
        </div>
        <span
          className={
            state?.execution_enabled
              ? "paid-meta-exec-flag is-enabled"
              : "paid-meta-exec-flag"
          }
        >
          {state?.execution_enabled ? "Writer enabled" : "Writer kill-switch OFF"}
        </span>
      </div>

      {message ? (
        <div className="paid-meta-exec-message" role="status" aria-live="polite">
          {message}
        </div>
      ) : null}
      {error ? <div className="inline-error">{error}</div> : null}

      {!state?.execution_enabled ? (
        <div className="paid-meta-exec-disabled">
          <strong>Production-safe default: Meta writes are disabled.</strong>
          <span>
            SOCIAL_PAID_GROWTH_EXECUTION_ENABLED is OFF. Approved packages remain
            reviewable, but this UI cannot create remote Meta objects until the server
            owner explicitly enables the safety flag.
          </span>
        </div>
      ) : null}

      <article className="panel paid-meta-exec-create-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">APPROVED EXECUTION PACKAGES</p>
            <h4>Create remote objects as PAUSED</h4>
          </div>
          <small>{approvedPackages.length} approved package{approvedPackages.length === 1 ? "" : "s"}</small>
        </div>

        <div className="paid-meta-exec-source-list">
          {approvedPackages.map((item) => {
            const execution = executionByPackage.get(item.id);
            const running = busyPackageId === item.id;
            const completed = execution?.status === "completed";

            return (
              <div className="paid-meta-exec-source-row" key={item.id}>
                <div>
                  <strong>{item.copy_snapshot.headline || "Approved Meta package"}</strong>
                  <span>
                    Package v{item.version}
                    {" · "}
                    {item.ad_account_id}
                    {" · "}
                    all remote delivery starts PAUSED
                  </span>
                </div>

                <div className="paid-meta-exec-source-actions">
                  {execution ? (
                    <small>
                      Remote state: {statusLabel(execution.status)}
                    </small>
                  ) : (
                    <small>Not written to Meta</small>
                  )}

                  <button
                    type="button"
                    className="button primary"
                    disabled={
                      !state?.execution_enabled
                      || busyPackageId !== null
                      || completed
                    }
                    onClick={() => void createPaused(item)}
                  >
                    {running
                      ? "Creating PAUSED objects…"
                      : completed
                        ? "PAUSED objects created"
                        : execution?.status === "failed"
                          ? "Resume PAUSED creation"
                          : "Create PAUSED Meta objects"}
                  </button>
                </div>
              </div>
            );
          })}

          {!approvedPackages.length ? (
            <div className="paid-meta-exec-empty-inline">
              Approve a final execution package before remote PAUSED creation.
            </div>
          ) : null}
        </div>
      </article>

      <div className="paid-meta-exec-list">
        {(state?.executions ?? []).map((execution) => (
          <article className="paid-meta-exec-card" key={execution.id}>
            <div className="paid-meta-exec-card-head">
              <div>
                <strong>Meta execution {execution.uuid.slice(0, 8)}</strong>
                <small>
                  Graph {execution.graph_version}
                  {" · "}
                  {execution.ad_account_id}
                  {" · "}
                  {formatDate(execution.created_at)}
                </small>
              </div>
              <span className={"paid-meta-exec-status status-" + execution.status}>
                {statusLabel(execution.status)}
              </span>
            </div>

            <div className="paid-meta-exec-remote-grid">
              {[
                ["Campaign", execution.campaign_id, execution.remote_statuses.campaign],
                ["Ad set", execution.adset_id, execution.remote_statuses.adset],
                ["Creative", execution.creative_id, null],
                ["Ad", execution.ad_id, execution.remote_statuses.ad],
              ].map(([name, id, remote]) => {
                const remoteStatus = remote && typeof remote === "object"
                  ? remote as {
                      status?: string | null;
                      effective_status?: string | null;
                      emergency_pause_applied?: boolean;
                    }
                  : null;

                return (
                  <div key={String(name)}>
                    <span>{String(name)}</span>
                    <strong>{id ? String(id) : "Not created"}</strong>
                    <small>
                      {remoteStatus?.status || "—"}
                      {remoteStatus?.effective_status
                        ? " · " + remoteStatus.effective_status
                        : ""}
                    </small>
                    {remoteStatus?.emergency_pause_applied ? (
                      <em>Emergency PAUSE applied</em>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {execution.latest_snapshot ? (
              <div className="paid-meta-monitoring">
                <div className="paid-meta-monitoring-head">
                  <div>
                    <span>Latest Meta performance snapshot</span>
                    <strong>{formatDate(execution.latest_snapshot.observed_at)}</strong>
                  </div>
                  <small>
                    Ad {execution.latest_snapshot.ad_status || "—"}
                    {execution.latest_snapshot.ad_effective_status
                      ? " · " + execution.latest_snapshot.ad_effective_status
                      : ""}
                  </small>
                </div>

                <div className="paid-meta-metric-grid">
                  <div>
                    <span>Spend</span>
                    <strong>
                      {metric(execution.latest_snapshot.spend, 4)}
                      {execution.latest_snapshot.account_currency
                        ? " " + execution.latest_snapshot.account_currency
                        : ""}
                    </strong>
                  </div>
                  <div>
                    <span>Impressions</span>
                    <strong>{metric(execution.latest_snapshot.impressions, 0)}</strong>
                  </div>
                  <div>
                    <span>Clicks</span>
                    <strong>{metric(execution.latest_snapshot.clicks, 0)}</strong>
                  </div>
                  <div>
                    <span>Reach</span>
                    <strong>{metric(execution.latest_snapshot.reach, 0)}</strong>
                  </div>
                  <div>
                    <span>Purchases</span>
                    <strong>{metric(execution.latest_snapshot.derived_metrics.purchase_actions, 2)}</strong>
                  </div>
                  <div>
                    <span>Messages</span>
                    <strong>{metric(execution.latest_snapshot.derived_metrics.message_conversations, 2)}</strong>
                  </div>
                  <div>
                    <span>Cost / purchase</span>
                    <strong>{metric(execution.latest_snapshot.derived_metrics.cost_per_purchase_action, 4)}</strong>
                  </div>
                  <div>
                    <span>Reported ROAS</span>
                    <strong>{metric(execution.latest_snapshot.derived_metrics.reported_roas, 4)}</strong>
                  </div>
                </div>

                {execution.latest_snapshot.insights_error ? (
                  <div className="inline-error">
                    Insights partial error: {execution.latest_snapshot.insights_error}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="paid-meta-monitoring-empty">
                No performance snapshot yet. Use Sync now or let the scheduler capture it.
              </div>
            )}

            <div className="paid-meta-exec-media">
              <span>Uploaded real creative</span>
              <strong>
                {execution.source_asset?.title
                  || execution.source_asset?.original_name
                  || "Verified image"}
              </strong>
              <small>
                Asset #{execution.source_asset?.id ?? "—"}
                {" · image hash "}
                {execution.image_hash || "not uploaded"}
              </small>
            </div>

            {execution.error ? (
              <div className="inline-error">
                Partial execution error: {execution.error}
              </div>
            ) : null}

            <div className="paid-meta-monitor-actions">
              <button
                type="button"
                className="button ghost"
                disabled={busyExecutionKey !== null || !execution.ad_id}
                onClick={() => void syncExecution(execution)}
              >
                {busyExecutionKey === "sync-" + execution.id
                  ? "Syncing Meta…"
                  : "Sync status & insights"}
              </button>
              <button
                type="button"
                className="button ghost paid-meta-pause-button"
                disabled={
                  busyExecutionKey !== null
                  || (!execution.campaign_id && !execution.adset_id && !execution.ad_id)
                }
                onClick={() => {
                  setPauseExecutionId((current) =>
                    current === execution.id ? null : execution.id
                  );
                  setPauseReason("");
                }}
              >
                Pause now
              </button>
            </div>

            {pauseExecutionId === execution.id ? (
              <div className="paid-meta-pause-box">
                <label>
                  PAUSE reason
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={pauseReason}
                    placeholder="Example: owner stop request, unexpected spend, poor conversion quality."
                    onChange={(event) => setPauseReason(event.target.value)}
                  />
                </label>
                <div>
                  <button
                    type="button"
                    className="button ghost"
                    disabled={busyExecutionKey !== null}
                    onClick={() => {
                      setPauseExecutionId(null);
                      setPauseReason("");
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="button primary"
                    disabled={busyExecutionKey !== null || pauseReason.trim().length < 3}
                    onClick={() => void pauseExecution(execution)}
                  >
                    {busyExecutionKey === "pause-" + execution.id
                      ? "Pausing Meta objects…"
                      : "Confirm PAUSE"}
                  </button>
                </div>
              </div>
            ) : null}

            <div className="paid-meta-exec-safety">
              <span>Campaign PAUSED</span>
              <span>Ad set PAUSED</span>
              <span>Ad PAUSED</span>
              <span>Idempotent resume</span>
              <span>No activation endpoint</span>
              <span>No autonomous spend</span>
            </div>

            <div className="paid-meta-exec-hard-lock">
              <strong>Activation: unavailable</strong>
              <span>
                These remote objects can exist in Meta but must remain PAUSED. This
                checkpoint provides no API or UI action to activate delivery.
              </span>
            </div>
          </article>
        ))}

        {!loading && !(state?.executions ?? []).length ? (
          <article className="panel paid-meta-exec-empty">
            <strong>No Meta objects created by AI SMM yet</strong>
            <p>
              This is expected while the execution kill-switch is OFF. Approved
              packages remain safe and local.
            </p>
          </article>
        ) : null}

        {loading ? (
          <article className="panel paid-meta-exec-empty">
            Loading PAUSED Meta execution state…
          </article>
        ) : null}
      </div>
    </section>
  );
}
