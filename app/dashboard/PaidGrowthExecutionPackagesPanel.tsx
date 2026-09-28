"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type {
  PaidGrowthAdDraft,
  PaidGrowthExecutionPackage,
} from "@/lib/types";

type Props = {
  selectedSlug: string;
};

function formatDate(value: string | null | undefined): string {
  if (!value) return "Never";

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString();
}

function money(
  value: string | number | null | undefined,
  currency: string | null | undefined,
): string {
  if (value == null || value === "") return "Not set";

  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return String(value);

  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 2,
  }).format(numeric) + (currency ? " " + currency : "");
}

function label(value: string): string {
  return value.replaceAll("_", " ");
}

function packageBlockers(item: PaidGrowthExecutionPackage): string[] {
  const r = item.readiness;
  const blockers: string[] = [];

  if (!r.strategy_draft_approved) blockers.push("Strategy approval");
  if (!r.meta_connection_ready) blockers.push("Meta connection");
  if (!r.ad_account_ready) blockers.push("Ad account");
  if (!r.page_actor_ready) blockers.push("Page actor");
  if (!r.instagram_actor_ready) blockers.push("Instagram actor");
  if (!r.pixel_ready) blockers.push("Pixel / dataset");
  if (!r.budget_currency_matches) blockers.push("Budget currency");
  if (!r.budget_minor_units_resolved) blockers.push("Budget minor units");
  if (!r.country_targeting_ready) blockers.push("Country targeting");
  if (!r.copy_generated) blockers.push("Final ad copy");
  if (!r.real_media_snapshot_ready) blockers.push("Real media snapshot");
  if (r.media_upload_to_meta_pending) blockers.push("Meta media upload");
  if (r.meta_validate_only_pending) blockers.push("Meta validate-only preflight");
  if (!r.execution_package_approved) blockers.push("Execution package approval");

  return Array.from(new Set(blockers));
}

export default function PaidGrowthExecutionPackagesPanel({
  selectedSlug,
}: Props) {
  const [drafts, setDrafts] = useState<PaidGrowthAdDraft[]>([]);
  const [packages, setPackages] = useState<PaidGrowthExecutionPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [rejectId, setRejectId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [draftResponse, packageResponse] = await Promise.all([
      api.get<{ data: PaidGrowthAdDraft[] }>(
        `/api/v1/tenants/${selectedSlug}/paid-growth/ad-drafts`,
      ),
      api.get<{ data: PaidGrowthExecutionPackage[] }>(
        `/api/v1/tenants/${selectedSlug}/paid-growth/execution-packages`,
      ),
    ]);

    setDrafts(draftResponse.data.data);
    setPackages(packageResponse.data.data);

    return {
      drafts: draftResponse.data.data,
      packages: packageResponse.data.data,
    };
  }, [selectedSlug]);

  useEffect(() => {
    if (!selectedSlug) return;

    setLoading(true);
    setError("");

    load()
      .catch((caught) => setError(errorMessage(caught)))
      .finally(() => setLoading(false));
  }, [selectedSlug, load]);

  const approvedDrafts = useMemo(
    () => drafts.filter((draft) => draft.status === "approved"),
    [drafts],
  );

  const latestByDraft = useMemo(() => {
    const map = new Map<number, PaidGrowthExecutionPackage>();

    for (const item of packages) {
      if (!map.has(item.draft_id)) {
        map.set(item.draft_id, item);
      }
    }

    return map;
  }, [packages]);

  async function buildPackage(draft: PaidGrowthAdDraft) {
    if (!selectedSlug || busyKey) return;

    setBusyKey("build-" + draft.id);
    setMessage("");
    setError("");

    try {
      const { data } = await api.post<{ data: PaidGrowthExecutionPackage }>(
        `/api/v1/tenants/${selectedSlug}/paid-growth/ad-drafts/${draft.id}/execution-package`,
      );

      await load();
      setMessage(
        `Execution package v${data.data.version} created. Review the final copy and Meta payloads below. Nothing was sent to Meta.`,
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyKey(null);
    }
  }

  async function approvePackage(item: PaidGrowthExecutionPackage) {
    if (!selectedSlug || busyKey || item.status !== "draft") return;

    setBusyKey("approve-" + item.id);
    setMessage("");
    setError("");

    try {
      await api.post(
        `/api/v1/tenants/${selectedSlug}/paid-growth/execution-packages/${item.id}/approve`,
      );

      await load();
      setMessage(
        "Execution package approved. Media upload, Meta validate-only preflight and paused object creation are still separate locked checkpoints.",
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyKey(null);
    }
  }

  async function rejectPackage(item: PaidGrowthExecutionPackage) {
    const reason = rejectReason.trim();

    if (!selectedSlug || busyKey || reason.length < 3) {
      if (reason.length < 3) {
        setError("Add a short reason so the next execution package can improve.");
      }
      return;
    }

    setBusyKey("reject-" + item.id);
    setMessage("");
    setError("");

    try {
      await api.post(
        `/api/v1/tenants/${selectedSlug}/paid-growth/execution-packages/${item.id}/reject`,
        { reason },
      );

      setRejectId(null);
      setRejectReason("");
      await load();
      setMessage(
        "Execution package rejected. The immutable package remains available for audit and nothing was sent to Meta.",
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <section className="paid-exec-workspace">
      <div className="paid-exec-heading">
        <div>
          <p className="eyebrow">FINAL PRE-WRITE REVIEW</p>
          <h3>Meta Execution Packages</h3>
          <p>
            Turn an approved strategy into final paid-ad copy and concrete Meta
            campaign/ad-set/creative/ad payloads. This is a second approval gate:
            package approval still does not call Meta or spend money.
          </p>
        </div>
        <span className="paid-exec-lock">Meta writes locked</span>
      </div>

      {message ? (
        <div className="paid-exec-message" role="status" aria-live="polite">
          {message}
        </div>
      ) : null}
      {error ? <div className="inline-error">{error}</div> : null}

      <article className="panel paid-exec-build-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">APPROVED STRATEGIES</p>
            <h4>Build final execution package</h4>
          </div>
          <small>{approvedDrafts.length} approved draft{approvedDrafts.length === 1 ? "" : "s"}</small>
        </div>

        <div className="paid-exec-source-list">
          {approvedDrafts.map((draft) => {
            const latest = latestByDraft.get(draft.id);
            const building = busyKey === "build-" + draft.id;

            return (
              <div className="paid-exec-source-row" key={draft.id}>
                <div>
                  <strong>{draft.product_name || "Paid Growth strategy"}</strong>
                  <span>
                    {draft.audience_type?.replaceAll("_", " ") || "audience"}
                    {" · "}
                    {money(draft.daily_budget, draft.currency)}
                    {" · strategy v"}
                    {draft.version}
                  </span>
                </div>

                <div className="paid-exec-source-actions">
                  {latest ? (
                    <small>
                      Package v{latest.version} · {label(latest.status)}
                    </small>
                  ) : (
                    <small>No execution package yet</small>
                  )}

                  <button
                    type="button"
                    className="button ghost"
                    disabled={busyKey !== null}
                    onClick={() => void buildPackage(draft)}
                  >
                    {building
                      ? "Building copy + payload…"
                      : latest
                        ? "Build new package version"
                        : "Build execution package"}
                  </button>
                </div>
              </div>
            );
          })}

          {!approvedDrafts.length ? (
            <div className="paid-exec-empty-inline">
              Approve an immutable strategy draft first.
            </div>
          ) : null}
        </div>
      </article>

      <div className="paid-exec-list">
        {packages.map((item) => {
          const blockers = packageBlockers(item);
          const isExpired = item.expires_at
            ? new Date(item.expires_at).getTime() < Date.now()
            : false;
          const approving = busyKey === "approve-" + item.id;
          const rejecting = busyKey === "reject-" + item.id;
          const rejectionOpen = rejectId === item.id;

          return (
            <article className="paid-exec-card" key={item.id}>
              <div className="paid-exec-card-head">
                <div>
                  <span className="paid-exec-version">v{item.version}</span>
                  <div>
                    <strong>{item.copy_snapshot.headline || "Meta execution package"}</strong>
                    <small>
                      Graph {item.graph_version}
                      {" · "}
                      {money(item.daily_budget_major, item.currency)}
                      {" · "}
                      {formatDate(item.created_at)}
                    </small>
                  </div>
                </div>
                <span className={"paid-exec-status status-" + item.status}>
                  {label(item.status)}
                </span>
              </div>

              <div className="paid-exec-identities">
                <div>
                  <span>Ad account</span>
                  <strong>{item.ad_account_id}</strong>
                </div>
                <div>
                  <span>Page</span>
                  <strong>{item.page_id}</strong>
                </div>
                <div>
                  <span>Instagram</span>
                  <strong>{item.instagram_actor_id || "Not required"}</strong>
                </div>
                <div>
                  <span>Pixel</span>
                  <strong>{item.pixel_id || "Not required"}</strong>
                </div>
                <div>
                  <span>Meta budget</span>
                  <strong>{item.daily_budget_minor ?? "Not resolved"} minor units</strong>
                </div>
              </div>

              <div className="paid-exec-copy">
                <div className="paid-exec-copy-head">
                  <span>Final AI ad copy · requires this package approval</span>
                  <strong>{item.copy_snapshot.cta || "CTA"}</strong>
                </div>
                <p>{item.copy_snapshot.primary_text || "No primary text."}</p>
                <h4>{item.copy_snapshot.headline || "No headline."}</h4>
                {item.copy_snapshot.description ? (
                  <small>{item.copy_snapshot.description}</small>
                ) : null}

                {(item.copy_snapshot.claims_guardrail_notes ?? []).length ? (
                  <div className="paid-exec-guardrails">
                    {(item.copy_snapshot.claims_guardrail_notes ?? []).map((note, index) => (
                      <span key={note + index}>{note}</span>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="paid-exec-readiness">
                <div className="paid-exec-readiness-head">
                  <span>Pre-write readiness</span>
                  <strong>
                    {item.readiness.execution_package_approved
                      ? "Package approved"
                      : "Needs package approval"}
                  </strong>
                </div>

                <div className="paid-exec-checks">
                  {[
                    ["Strategy", item.readiness.strategy_draft_approved],
                    ["Meta account", item.readiness.meta_connection_ready],
                    ["Page", item.readiness.page_actor_ready],
                    ["Instagram", item.readiness.instagram_actor_ready],
                    ["Pixel", item.readiness.pixel_ready],
                    ["Budget currency", item.readiness.budget_currency_matches],
                    ["Country", item.readiness.country_targeting_ready],
                    ["Copy", item.readiness.copy_generated],
                    ["Real media", item.readiness.real_media_snapshot_ready],
                    ["Package approval", item.readiness.execution_package_approved],
                  ].map(([name, ready]) => (
                    <span
                      key={String(name)}
                      className={ready === true ? "is-ready" : "is-blocked"}
                    >
                      {ready === true ? "✓" : "×"} {String(name)}
                    </span>
                  ))}
                  <span className="is-pending">
                    {item.readiness.media_upload_to_meta_pending ? "×" : "✓"} Meta media upload
                  </span>
                  <span className="is-pending">
                    {item.readiness.meta_validate_only_pending ? "×" : "✓"} validate-only
                  </span>
                  <span className="is-locked">Activation OFF</span>
                </div>

                {blockers.length ? (
                  <div className="paid-exec-blockers">
                    <strong>Remaining before paused Meta object creation</strong>
                    <span>{blockers.join(" · ")}</span>
                  </div>
                ) : null}
              </div>

              <details className="paid-exec-payloads">
                <summary>Review exact immutable Meta payload previews</summary>
                <div className="paid-exec-payload-grid">
                  {[
                    ["Campaign", item.campaign_payload],
                    ["Ad set", item.adset_payload],
                    ["Creative", item.creative_payload],
                    ["Ad", item.ad_payload],
                  ].map(([name, payload]) => (
                    <div key={String(name)}>
                      <span>{String(name)}</span>
                      <pre>{JSON.stringify(payload, null, 2)}</pre>
                    </div>
                  ))}
                </div>
              </details>

              {item.status === "approved" ? (
                <div className="paid-exec-approved">
                  <strong>
                    Approved by {item.approved_by?.name || "authorized user"}
                  </strong>
                  <span>
                    {formatDate(item.approved_at)} · Meta write and activation remain locked.
                  </span>
                </div>
              ) : null}

              {item.status === "rejected" ? (
                <div className="paid-exec-rejected">
                  <strong>Rejected</strong>
                  <span>{item.rejection_reason || "No reason recorded."}</span>
                </div>
              ) : null}

              {isExpired ? (
                <div className="paid-exec-expired">
                  This package expired. Build a fresh version from the approved strategy.
                </div>
              ) : null}

              {item.status === "draft" && !isExpired ? (
                <div className="paid-exec-actions">
                  <button
                    type="button"
                    className="button primary"
                    disabled={busyKey !== null}
                    onClick={() => void approvePackage(item)}
                  >
                    {approving ? "Approving…" : "Approve final execution package"}
                  </button>
                  <button
                    type="button"
                    className="button ghost"
                    disabled={busyKey !== null}
                    onClick={() => {
                      setRejectId((current) => current === item.id ? null : item.id);
                      setRejectReason("");
                    }}
                  >
                    Reject / rebuild package
                  </button>
                </div>
              ) : item.status === "approved" ? (
                <div className="paid-exec-actions">
                  <button
                    type="button"
                    className="button ghost"
                    disabled={busyKey !== null}
                    onClick={() => {
                      setRejectId((current) => current === item.id ? null : item.id);
                      setRejectReason("");
                    }}
                  >
                    Revoke package approval
                  </button>
                </div>
              ) : null}

              {rejectionOpen && ["draft", "approved"].includes(item.status) ? (
                <div className="paid-exec-reject-box">
                  <label>
                    Why should the package be rebuilt?
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={rejectReason}
                      placeholder="Example: headline is too generic; keep the same verified product but make the CTA clearer."
                      onChange={(event) => setRejectReason(event.target.value)}
                    />
                  </label>
                  <div>
                    <button
                      type="button"
                      className="button ghost"
                      disabled={busyKey !== null}
                      onClick={() => {
                        setRejectId(null);
                        setRejectReason("");
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="button primary"
                      disabled={busyKey !== null || rejectReason.trim().length < 3}
                      onClick={() => void rejectPackage(item)}
                    >
                      {rejecting ? "Rejecting…" : "Confirm rejection"}
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="paid-exec-hard-lock">
                <strong>No Meta write exists in this checkpoint.</strong>
                <span>
                  Even an approved package cannot upload media, create campaign/ad-set/
                  creative/ad objects, activate delivery, or spend money.
                </span>
              </div>
            </article>
          );
        })}

        {!loading && !packages.length ? (
          <article className="panel paid-exec-empty">
            <strong>No execution packages yet</strong>
            <p>
              Build one from an approved strategy. The AI will create final copy and
              concrete PAUSED payload previews while Meta write access remains locked.
            </p>
          </article>
        ) : null}

        {loading ? (
          <article className="panel paid-exec-empty">
            Loading execution packages…
          </article>
        ) : null}
      </div>
    </section>
  );
}
