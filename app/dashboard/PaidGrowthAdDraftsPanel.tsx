"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type {
  PaidGrowthAdDraft,
  PaidGrowthPlanItem,
} from "@/lib/types";

type Props = {
  selectedSlug: string;
  planItems: PaidGrowthPlanItem[];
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

function blockerLabels(draft: PaidGrowthAdDraft): string[] {
  const readiness = draft.readiness;
  const blockers: string[] = [];

  if (!readiness.meta_account_verified) blockers.push("Verified Meta ad account");
  if (!readiness.verified_product) blockers.push("Verified tenant product");
  if (!readiness.real_tenant_media) blockers.push("Matching real tenant media");
  if (!readiness.budget_guardrail_ready) blockers.push("Budget inside owner guardrail");
  if (!readiness.audience_capability_ready) {
    blockers.push(
      readiness.audience_capability_required?.replaceAll("_", " ")
      || "Audience capability",
    );
  }
  if (!readiness.creative_actor_ready) {
    blockers.push(
      readiness.creative_actor_required?.replaceAll("_", " ")
      || "Page / Instagram actor",
    );
  }
  if (!readiness.destination_capability_ready) {
    blockers.push(
      readiness.destination_capability_required?.replaceAll("_", " ")
      || "Destination conversion capability",
    );
  }
  if (!readiness.human_approval) blockers.push("Human strategy approval");

  return Array.from(new Set(blockers));
}

function statusLabel(value: string): string {
  return value.replaceAll("_", " ");
}

export default function PaidGrowthAdDraftsPanel({
  selectedSlug,
  planItems,
}: Props) {
  const [drafts, setDrafts] = useState<PaidGrowthAdDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [rejectDraftId, setRejectDraftId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async (): Promise<PaidGrowthAdDraft[]> => {
    const { data } = await api.get<{ data: PaidGrowthAdDraft[] }>(
      `/api/v1/tenants/${selectedSlug}/paid-growth/ad-drafts`,
    );

    setDrafts(data.data);
    return data.data;
  }, [selectedSlug]);

  useEffect(() => {
    if (!selectedSlug) return;

    setLoading(true);
    setError("");

    load()
      .catch((caught) => setError(errorMessage(caught)))
      .finally(() => setLoading(false));
  }, [selectedSlug, load]);

  const latestByItem = useMemo(() => {
    const map = new Map<number, PaidGrowthAdDraft>();

    for (const draft of drafts) {
      if (!map.has(draft.plan_item_id)) {
        map.set(draft.plan_item_id, draft);
      }
    }

    return map;
  }, [drafts]);

  async function createDraft(item: PaidGrowthPlanItem) {
    if (!selectedSlug || busyKey) return;

    setBusyKey("create-" + item.id);
    setMessage("");
    setError("");

    try {
      const { data } = await api.post<{ data: PaidGrowthAdDraft }>(
        `/api/v1/tenants/${selectedSlug}/paid-growth/items/${item.id}/ad-draft`,
      );

      await load();
      setMessage(
        `Draft v${data.data.version} created for ${item.product_name}. It is an immutable strategy snapshot and cannot spend money.`,
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyKey(null);
    }
  }

  async function approveDraft(draft: PaidGrowthAdDraft) {
    if (!selectedSlug || busyKey || draft.status !== "draft") return;

    setBusyKey("approve-" + draft.id);
    setMessage("");
    setError("");

    try {
      const { data } = await api.post<{ data: PaidGrowthAdDraft }>(
        `/api/v1/tenants/${selectedSlug}/paid-growth/ad-drafts/${draft.id}/approve`,
      );

      await load();
      setMessage(
        data.data.readiness.execution_build_ready
          ? "Strategy approved. The snapshot is ready for a future execution-builder checkpoint, but real-money execution is still disabled."
          : "Strategy approved, but execution remains blocked by the capabilities shown below. No Meta campaign was created.",
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyKey(null);
    }
  }

  async function rejectDraft(draft: PaidGrowthAdDraft) {
    const reason = rejectReason.trim();

    if (!selectedSlug || busyKey || reason.length < 3) {
      if (reason.length < 3) {
        setError("Add a short rejection reason so the next revision knows what must change.");
      }
      return;
    }

    setBusyKey("reject-" + draft.id);
    setMessage("");
    setError("");

    try {
      await api.post(
        `/api/v1/tenants/${selectedSlug}/paid-growth/ad-drafts/${draft.id}/reject`,
        { reason },
      );

      setRejectDraftId(null);
      setRejectReason("");
      await load();
      setMessage(
        "Draft rejected. Its immutable snapshot is preserved for audit, and no Meta campaign was changed.",
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <section className="paid-draft-workspace">
      <div className="paid-draft-heading">
        <div>
          <p className="eyebrow">HUMAN APPROVAL GATE</p>
          <h3>Ad Draft Approval</h3>
          <p>
            Freeze a Paid Growth recommendation into an immutable snapshot before
            approving it. Approval confirms the strategy only; it cannot launch,
            activate or spend on Meta ads.
          </p>
        </div>
        <span className="paid-draft-lock">Execution locked</span>
      </div>

      {message ? (
        <div className="paid-draft-message" role="status" aria-live="polite">
          {message}
        </div>
      ) : null}
      {error ? <div className="inline-error">{error}</div> : null}

      <article className="panel paid-draft-create-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">CURRENT PAID GROWTH PLAN</span>
            <h4>Create immutable drafts</h4>
          </div>
          <small>{planItems.length} ranked test{planItems.length === 1 ? "" : "s"}</small>
        </div>

        <div className="paid-draft-source-list">
          {planItems.map((item) => {
            const latest = latestByItem.get(item.id);
            const creating = busyKey === "create-" + item.id;

            return (
              <div className="paid-draft-source-row" key={item.id}>
                <div>
                  <strong>{item.product_name}</strong>
                  <span>
                    {item.audience_type.replaceAll("_", " ")}
                    {" · "}
                    priority {Math.round(item.priority_score)}/100
                  </span>
                </div>

                <div className="paid-draft-source-actions">
                  {latest ? (
                    <small>
                      Latest v{latest.version} · {statusLabel(latest.status)}
                    </small>
                  ) : (
                    <small>No frozen draft yet</small>
                  )}

                  <button
                    type="button"
                    className="button ghost"
                    disabled={busyKey !== null}
                    onClick={() => void createDraft(item)}
                  >
                    {creating
                      ? "Freezing…"
                      : latest
                        ? "Create new version"
                        : "Create ad draft"}
                  </button>
                </div>
              </div>
            );
          })}

          {!planItems.length ? (
            <div className="paid-draft-empty-inline">
              Generate a Paid Growth plan before creating approval drafts.
            </div>
          ) : null}
        </div>
      </article>

      <div className="paid-draft-list">
        {drafts.map((draft) => {
          const blockers = blockerLabels(draft);
          const isExpired = draft.expires_at
            ? new Date(draft.expires_at).getTime() < Date.now()
            : false;
          const approving = busyKey === "approve-" + draft.id;
          const rejecting = busyKey === "reject-" + draft.id;
          const rejectionOpen = rejectDraftId === draft.id;
          const geography = draft.targeting_snapshot.geography ?? {};
          const assets = draft.creative_snapshot.assets ?? [];
          const missingResolution =
            draft.meta_payload_preview.missing_execution_resolution ?? [];

          return (
            <article className="paid-draft-card" key={draft.id}>
              <div className="paid-draft-card-head">
                <div>
                  <span className="paid-draft-version">v{draft.version}</span>
                  <div>
                    <strong>{draft.product_name || "Paid Growth draft"}</strong>
                    <small>
                      {draft.audience_type?.replaceAll("_", " ") || "audience"}
                      {" · "}
                      {draft.objective_intent.replaceAll("_", " ")}
                      {" · "}
                      {formatDate(draft.created_at)}
                    </small>
                  </div>
                </div>

                <span className={"paid-draft-status status-" + draft.status}>
                  {statusLabel(draft.status)}
                </span>
              </div>

              <div className="paid-draft-facts">
                <div>
                  <span>Daily budget</span>
                  <strong>{money(draft.daily_budget, draft.currency)}</strong>
                </div>
                <div>
                  <span>Ad account</span>
                  <strong>{draft.selected_ad_account_id || "Not verified"}</strong>
                </div>
                <div>
                  <span>Destination</span>
                  <strong>{draft.destination.replaceAll("_", " ")}</strong>
                </div>
                <div>
                  <span>Real assets</span>
                  <strong>{draft.creative_snapshot.source_asset_ids?.length ?? 0}</strong>
                </div>
              </div>

              <div className="paid-draft-snapshot-grid">
                <section>
                  <span>Commercial snapshot</span>
                  <strong>{draft.commercial_snapshot.product_name || draft.product_name}</strong>
                  <p>
                    {(draft.commercial_snapshot.commercial_goal || "commercial goal")
                      .replaceAll("_", " ")}
                    {" · KPI "}
                    {(draft.commercial_snapshot.primary_kpi || "orders")
                      .replaceAll("_", " ")}
                  </p>
                  <small>
                    Priority {Math.round(draft.commercial_snapshot.priority_score ?? 0)}/100
                    {" · Confidence "}
                    {Math.round(draft.commercial_snapshot.confidence ?? 0)}/100
                  </small>
                </section>

                <section>
                  <span>Audience snapshot</span>
                  <strong>
                    {(draft.targeting_snapshot.audience_type || "audience")
                      .replaceAll("_", " ")}
                  </strong>
                  <p>{draft.targeting_snapshot.audience_hypothesis || "No audience hypothesis."}</p>
                  <small>
                    {[geography.city, geography.region, geography.country]
                      .filter(Boolean)
                      .join(", ") || "No geography resolved"}
                  </small>
                </section>

                <section>
                  <span>Creative snapshot</span>
                  <strong>{assets.length} verified source asset{assets.length === 1 ? "" : "s"}</strong>
                  <p>{draft.creative_snapshot.creative_direction || "No creative direction."}</p>
                  <small>
                    IDs: {(draft.creative_snapshot.source_asset_ids ?? []).join(", ") || "none"}
                  </small>
                </section>
              </div>

              <div className="paid-draft-readiness">
                <div className="paid-draft-readiness-head">
                  <span>Execution readiness</span>
                  <strong>
                    {draft.readiness.execution_build_ready
                      ? "Execution-builder ready"
                      : "Still blocked"}
                  </strong>
                </div>

                <div className="paid-draft-checks">
                  {[
                    ["Meta account", draft.readiness.meta_account_verified],
                    ["Verified product", draft.readiness.verified_product],
                    ["Real media", draft.readiness.real_tenant_media],
                    ["Budget guardrail", draft.readiness.budget_guardrail_ready],
                    ["Audience capability", draft.readiness.audience_capability_ready],
                    ["Page / IG actor", draft.readiness.creative_actor_ready],
                    ["Destination capability", draft.readiness.destination_capability_ready],
                    ["Human approval", draft.readiness.human_approval],
                  ].map(([label, ready]) => (
                    <span
                      key={String(label)}
                      className={ready === true ? "is-ready" : "is-blocked"}
                    >
                      {ready === true ? "✓" : "×"} {String(label)}
                    </span>
                  ))}
                </div>

                {blockers.length ? (
                  <div className="paid-draft-blockers">
                    <strong>Still required before any future execution</strong>
                    <span>{blockers.join(" · ")}</span>
                  </div>
                ) : null}

                {missingResolution.length ? (
                  <details className="paid-draft-details">
                    <summary>Execution resolution details</summary>
                    <ul>
                      {missingResolution.map((item, index) => (
                        <li key={item + index}>{item.replaceAll("_", " ")}</li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </div>

              <details className="paid-draft-details">
                <summary>Review immutable Meta payload preview</summary>
                <div className="paid-draft-preview-grid">
                  <div>
                    <span>Campaign</span>
                    <pre>{JSON.stringify(draft.meta_payload_preview.campaign ?? {}, null, 2)}</pre>
                  </div>
                  <div>
                    <span>Ad set</span>
                    <pre>{JSON.stringify(draft.meta_payload_preview.ad_set ?? {}, null, 2)}</pre>
                  </div>
                  <div>
                    <span>Creative</span>
                    <pre>{JSON.stringify(draft.meta_payload_preview.creative ?? {}, null, 2)}</pre>
                  </div>
                </div>
              </details>

              {draft.status === "approved" ? (
                <div className="paid-draft-approved">
                  <strong>
                    Approved by {draft.approved_by?.name || "authorized user"}
                  </strong>
                  <span>
                    {formatDate(draft.approved_at)} · Strategy approved, real-money execution still OFF.
                  </span>
                </div>
              ) : null}

              {draft.status === "rejected" ? (
                <div className="paid-draft-rejected">
                  <strong>Rejected</strong>
                  <span>{draft.rejection_reason || "No reason recorded."}</span>
                </div>
              ) : null}

              {isExpired ? (
                <div className="paid-draft-expired">
                  This snapshot expired. Create a new version from the current plan.
                </div>
              ) : null}

              {draft.status === "draft" && !isExpired ? (
                <div className="paid-draft-actions">
                  <button
                    type="button"
                    className="button primary"
                    disabled={busyKey !== null}
                    onClick={() => void approveDraft(draft)}
                  >
                    {approving ? "Approving…" : "Approve strategy draft"}
                  </button>
                  <button
                    type="button"
                    className="button ghost"
                    disabled={busyKey !== null}
                    onClick={() => {
                      setRejectDraftId((current) =>
                        current === draft.id ? null : draft.id
                      );
                      setRejectReason("");
                    }}
                  >
                    Reject / request new draft
                  </button>
                </div>
              ) : draft.status === "approved" ? (
                <div className="paid-draft-actions">
                  <button
                    type="button"
                    className="button ghost"
                    disabled={busyKey !== null}
                    onClick={() => {
                      setRejectDraftId((current) =>
                        current === draft.id ? null : draft.id
                      );
                      setRejectReason("");
                    }}
                  >
                    Revoke approval / reject
                  </button>
                </div>
              ) : null}

              {rejectionOpen
                && ["draft", "approved"].includes(draft.status) ? (
                <div className="paid-draft-reject-box">
                  <label>
                    Why should this draft change?
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={rejectReason}
                      placeholder="Example: use a different real product image and avoid the premium angle."
                      onChange={(event) => setRejectReason(event.target.value)}
                    />
                  </label>
                  <div>
                    <button
                      type="button"
                      className="button ghost"
                      disabled={busyKey !== null}
                      onClick={() => {
                        setRejectDraftId(null);
                        setRejectReason("");
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="button primary"
                      disabled={busyKey !== null || rejectReason.trim().length < 3}
                      onClick={() => void rejectDraft(draft)}
                    >
                      {rejecting ? "Rejecting…" : "Confirm rejection"}
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="paid-draft-hard-lock">
                <strong>No launch action exists.</strong>
                <span>
                  Approval changes only the audit state of this immutable snapshot.
                  It cannot call Meta, create campaigns, activate ads, or spend money.
                </span>
              </div>
            </article>
          );
        })}

        {!loading && !drafts.length ? (
          <article className="panel paid-draft-empty">
            <strong>No approval drafts yet</strong>
            <p>
              Freeze one of the ranked Paid Growth tests above. The server will
              re-check the verified product, real media, Meta account and budget before
              creating the immutable snapshot.
            </p>
          </article>
        ) : null}

        {loading ? (
          <article className="panel paid-draft-empty">
            Loading ad approval drafts…
          </article>
        ) : null}
      </div>
    </section>
  );
}
