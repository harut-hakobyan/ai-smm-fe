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
