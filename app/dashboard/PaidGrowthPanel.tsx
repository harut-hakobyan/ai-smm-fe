"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import MetaAdsConnectionPanel from "./MetaAdsConnectionPanel";
import PaidGrowthAdDraftsPanel from "./PaidGrowthAdDraftsPanel";
import PaidGrowthExecutionPackagesPanel from "./PaidGrowthExecutionPackagesPanel";
import PaidGrowthMetaExecutionsPanel from "./PaidGrowthMetaExecutionsPanel";
import type { PaidGrowthPlanItem, PaidGrowthState } from "@/lib/types";

type Props = {
  selectedSlug: string;
};

function formatDate(value: string | null | undefined): string {
  if (!value) return "Never";

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString();
}

function score(value: number | null | undefined): string {
  return value == null ? "—" : Math.round(value) + "/100";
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

function readinessLabel(item: PaidGrowthPlanItem): string {
  if (item.readiness === "waiting_for_asset") return "Needs real media";
  if (item.readiness === "needs_meta_capability") return "Needs Meta capability";
  return "Planning ready";
}

function audienceLabel(value: PaidGrowthPlanItem["audience_type"]): string {
  return ({
    broad_acquisition: "Broad acquisition",
    warm_engagement: "Warm engagement",
    website_retargeting: "Website retargeting",
    customer_repeat: "Repeat customers",
    customer_seed_expansion: "Customer seed expansion",
  } satisfies Record<PaidGrowthPlanItem["audience_type"], string>)[value];
}

export default function PaidGrowthPanel({ selectedSlug }: Props) {
  const [state, setState] = useState<PaidGrowthState | null>(null);
  const [loading, setLoading] = useState(true);
  const [planning, setPlanning] = useState(false);
  const [dailyBudget, setDailyBudget] = useState("");
  const [currency, setCurrency] = useState("AMD");
  const [maxItems, setMaxItems] = useState(5);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async (): Promise<PaidGrowthState> => {
    const { data } = await api.get<{ data: PaidGrowthState }>(
      `/api/v1/tenants/${selectedSlug}/paid-growth`,
    );

    setState(data.data);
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

  const runActive = ["queued", "running"].includes(
    state?.latest_run?.status ?? "",
  );

  useEffect(() => {
    if (!selectedSlug || !runActive) return;

    const timer = window.setInterval(() => {
      load()
        .then((next) => {
          const status = next.latest_run?.status;

          if (status === "completed") {
            setPlanning(false);
            setMessage(
              "Paid Growth plan completed. Review each product, audience, creative and readiness blocker below.",
            );
          }

          if (status === "failed") {
            setPlanning(false);
          }
        })
        .catch((caught) => {
          setPlanning(false);
          setError(errorMessage(caught));
        });
    }, 4000);

    return () => window.clearInterval(timer);
  }, [selectedSlug, runActive, load]);

  async function generatePlan() {
    if (!selectedSlug || planning || runActive) return;

    const parsedBudget = dailyBudget.trim() === ""
      ? null
      : Number(dailyBudget);

    if (parsedBudget != null && (!Number.isFinite(parsedBudget) || parsedBudget < 0)) {
      setError("Daily test budget must be a valid non-negative number.");
      return;
    }

    setPlanning(true);
    setMessage("");
    setError("");

    try {
      await api.post(
        `/api/v1/tenants/${selectedSlug}/paid-growth/plan`,
        {
          daily_test_budget: parsedBudget,
          currency: currency.trim().toUpperCase() || null,
          max_items: maxItems,
        },
      );

      await load();
      setMessage(
        "Paid Growth Agent started. It is planning only and cannot spend or create Meta ads.",
      );
    } catch (caught) {
      setPlanning(false);
      setError(errorMessage(caught));
    }
  }

  const plan = state?.active_plan;
  const items = plan?.items ?? [];

  const readiness = useMemo(() => {
    return items.reduce(
      (acc, item) => {
        acc[item.readiness] = (acc[item.readiness] ?? 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );
  }, [items]);

  if (loading) {
    return (
      <section className="paid-growth-page">
        <div className="panel paid-growth-loading">
          Loading Paid Growth intelligence…
        </div>
      </section>
    );
  }

  return (
    <section className="paid-growth-page" id="paid-growth">
      <div className="paid-growth-hero">
        <div>
          <p className="eyebrow">PAID SALES INTELLIGENCE</p>
          <h2>Paid Growth Agent</h2>
          <p className="panel-copy">
            Combines Revenue Intelligence, Market Intelligence, attributed orders,
            verified products and real Media Library assets to decide which product
            should be tested with which commercial audience and creative.
          </p>
        </div>

        <div className="paid-growth-hero-status">
          <span className="paid-growth-mode">Planning only</span>
          <span className={state?.enabled ? "paid-growth-agent-on" : "paid-growth-agent-off"}>
            {state?.enabled ? "Agent active" : "Agent unavailable"}
          </span>
        </div>
      </div>

      <div className="paid-growth-safety-banner">
        <strong>No real ad spend is possible in this checkpoint.</strong>
        <span>
          Meta Ads connection can now be verified below, but this page still creates
          strategy and test plans only. Future paid execution remains separately
          approval-gated and disabled.
        </span>
      </div>

      <MetaAdsConnectionPanel
        selectedSlug={selectedSlug}
        onChanged={() => {
          void load().catch((caught) => setError(errorMessage(caught)));
        }}
      />

      {message ? <div className="paid-growth-message">{message}</div> : null}
      {error ? <div className="inline-error">{error}</div> : null}
      {state?.latest_run?.error ? (
        <div className="inline-error">
          Latest planning error: {state.latest_run.error}
        </div>
      ) : null}

      <div className="paid-growth-layout">
        <article className="panel paid-growth-controls">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">TEST GUARDRAILS</p>
              <h3>Tell the agent how much it may plan around</h3>
            </div>
          </div>

          <p className="paid-growth-control-copy">
            The AI is not allowed to invent a money amount. If you leave the budget
            empty, it will recommend percentage allocation only.
          </p>

          <div className="paid-growth-form">
            <label>
              Daily test budget
              <input
                type="number"
                min="0"
                step="1"
                inputMode="decimal"
                placeholder="Optional"
                value={dailyBudget}
                onChange={(event) => setDailyBudget(event.target.value)}
              />
            </label>

            <label>
              Currency
              <input
                value={currency}
                maxLength={8}
                onChange={(event) => setCurrency(event.target.value.toUpperCase())}
              />
            </label>

            <label>
              Maximum tests
              <select
                value={maxItems}
                onChange={(event) => setMaxItems(Number(event.target.value))}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((count) => (
                  <option value={count} key={count}>{count}</option>
                ))}
              </select>
            </label>
          </div>

          <button
            type="button"
            className="button primary"
            disabled={!state?.enabled || planning || runActive}
            onClick={() => void generatePlan()}
          >
            {planning || runActive ? "Paid Growth is thinking…" : "Generate paid growth plan"}
          </button>

          <div className="paid-growth-connection-state">
            <span>Meta Ads connection</span>
            <strong>
              {state?.meta_ads_connection.selected_ad_account?.name
                || (state?.meta_ads_connection.connected ? "Connected" : "Not connected")}
            </strong>
            <small>
              {state?.meta_ads_connection.selected_ad_account?.id
                ? state.meta_ads_connection.selected_ad_account.id
                  + (state.meta_ads_connection.selected_ad_account.currency
                    ? " · " + state.meta_ads_connection.selected_ad_account.currency
                    : "")
                : state?.meta_ads_connection.reason}
            </small>
          </div>
        </article>

        <article className="panel paid-growth-summary">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">LATEST PLAN</p>
              <h3>Commercial portfolio</h3>
            </div>
            <span className="paid-growth-run-status">
              {state?.latest_run?.status ?? "not generated"}
            </span>
          </div>

          <div className="paid-growth-summary-grid">
            <div>
              <span>Tests</span>
              <strong>{items.length}</strong>
            </div>
            <div>
              <span>Plan confidence</span>
              <strong>{score(plan?.confidence)}</strong>
            </div>
            <div>
              <span>Budget guardrail</span>
              <strong>{money(plan?.max_daily_budget_guardrail, plan?.currency)}</strong>
            </div>
            <div>
              <span>Planning ready</span>
              <strong>{readiness.planning_only ?? 0}</strong>
            </div>
            <div>
              <span>Need media</span>
              <strong>{readiness.waiting_for_asset ?? 0}</strong>
            </div>
            <div>
              <span>Need Meta</span>
              <strong>{readiness.needs_meta_capability ?? 0}</strong>
            </div>
          </div>

          <p className="paid-growth-summary-copy">
            {plan?.summary || "Generate the first plan after Revenue Intelligence is ready."}
          </p>

          <small className="paid-growth-generated-at">
            {plan ? "Planned " + formatDate(plan.planned_at) : "No active plan yet"}
          </small>
        </article>
      </div>

      <div className="paid-growth-section-heading">
        <div>
          <p className="eyebrow">PRODUCT × AUDIENCE × CREATIVE</p>
          <h3>Ranked paid-growth tests</h3>
        </div>
        <small>
          Priority is based on orders/revenue evidence first, then external demand,
          timing, media quality and controlled exploration.
        </small>
      </div>

      <div className="paid-growth-items">
        {items.map((item, index) => {
          const geography = item.audience_constraints?.geography ?? {};
          const capability = item.audience_constraints?.requirements?.capability;

          return (
            <article className="paid-growth-item" key={item.id}>
              <div className="paid-growth-item-top">
                <div className="paid-growth-item-title">
                  <span className="paid-growth-rank">#{index + 1}</span>
                  <div>
                    <strong>{item.product_name}</strong>
                    <small>
                      {item.commercial_goal.replaceAll("_", " ")} ·{" "}
                      {item.primary_kpi.replaceAll("_", " ")}
                    </small>
                  </div>
                </div>

                <span
                  className={
                    item.readiness === "planning_only"
                      ? "paid-growth-readiness is-ready"
                      : "paid-growth-readiness"
                  }
                >
                  {readinessLabel(item)}
                </span>
              </div>

              <div className="paid-growth-score-row">
                <span>Priority <strong>{score(item.priority_score)}</strong></span>
                <span>Confidence <strong>{score(item.confidence)}</strong></span>
                <span>
                  Budget share <strong>{Math.round(item.budget_share_percent ?? 0)}%</strong>
                </span>
                <span>
                  Daily amount <strong>{money(item.suggested_daily_budget, plan?.currency)}</strong>
                </span>
              </div>

              <div className="paid-growth-item-grid">
                <section>
                  <span>Audience</span>
                  <strong>{audienceLabel(item.audience_type)}</strong>
                  <p>{item.audience_hypothesis}</p>

                  {[geography.city, geography.region, geography.country]
                    .filter(Boolean)
                    .length ? (
                    <small>
                      Geography: {[geography.city, geography.region, geography.country]
                        .filter(Boolean)
                        .join(", ")}
                    </small>
                  ) : null}

                  {capability ? (
                    <small className="paid-growth-blocker">
                      Execution dependency: {capability.replaceAll("_", " ")}
                    </small>
                  ) : null}
                </section>

                <section>
                  <span>Creative direction</span>
                  <strong>
                    {item.creative_asset_ids.length
                      ? item.creative_asset_ids.length + " real asset(s)"
                      : "Real asset required"}
                  </strong>
                  <p>{item.creative_direction}</p>
                  <small>
                    Media Library IDs:{" "}
                    {item.creative_asset_ids.length
                      ? item.creative_asset_ids.join(", ")
                      : "none selected"}
                  </small>
                </section>

                <section>
                  <span>Conversion route</span>
                  <strong>{item.optimization_goal.replaceAll("_", " ")}</strong>
                  <p>
                    Send to {item.destination.replaceAll("_", " ")} and optimize for{" "}
                    {item.optimization_goal.replaceAll("_", " ")}.
                  </p>
                  <small>
                    This is a planning recommendation, not an active Meta campaign.
                  </small>
                </section>
              </div>

              <div className="paid-growth-evidence-grid">
                <div>
                  <span>Why the agent selected this</span>
                  {item.evidence.length ? (
                    <ul>
                      {item.evidence.map((evidence, evidenceIndex) => (
                        <li key={evidence + evidenceIndex}>{evidence}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>No evidence strings returned.</p>
                  )}
                </div>

                <div>
                  <span>Assumptions / missing proof</span>
                  {item.assumptions.length ? (
                    <ul>
                      {item.assumptions.map((assumption, assumptionIndex) => (
                        <li key={assumption + assumptionIndex}>{assumption}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>No extra assumptions recorded.</p>
                  )}
                </div>
              </div>

              <div className="paid-growth-safety-row">
                <span>Verified product required</span>
                <span>Real tenant media required</span>
                <span>No sensitive targeting</span>
                <span>Human approval required</span>
                <span>No real spend yet</span>
              </div>
            </article>
          );
        })}

        {!items.length ? (
          <article className="panel paid-growth-empty">
            <strong>No paid-growth portfolio yet</strong>
            <p>
              Run Revenue Intelligence first, then generate a Paid Growth plan.
              Products that are not verified in Business Knowledge will be rejected.
            </p>
          </article>
        ) : null}
      </div>

      <PaidGrowthAdDraftsPanel
        selectedSlug={selectedSlug}
        planItems={items}
      />

      <PaidGrowthExecutionPackagesPanel selectedSlug={selectedSlug} />

      <PaidGrowthMetaExecutionsPanel selectedSlug={selectedSlug} />
    </section>
  );
}
