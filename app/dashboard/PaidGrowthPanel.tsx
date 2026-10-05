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
  const [activePanel, setActivePanel] = useState<
    "meta" | "setup" | "portfolio" | "operations" | null
  >(null);
  const [selectedItemId, setSelectedItemId] = useState<
    PaidGrowthPlanItem["id"] | null
  >(null);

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
              "Cold-start ad analysis completed. Review the exact Meta fields, evidence and test plan below.",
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
        "Cold-start Ads Intelligence started. It is researching and planning only; it cannot spend money.",
      );
    } catch (caught) {
      setPlanning(false);
      setError(errorMessage(caught));
    }
  }

  const plan = state?.active_plan;
  const items = plan?.items ?? [];
  const portfolio = plan?.portfolio_intelligence;
  const adDirector = plan?.ad_director;
  const detailsOpen = activePanel !== null || selectedItemId !== null;

  function closeDetails() {
    setActivePanel(null);
    setSelectedItemId(null);
  }

  useEffect(() => {
    if (!detailsOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeDetails();
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [detailsOpen]);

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
            Combines external market research, product and creative intelligence, Bayesian
            hypothesis memory and aggregate paid performance to recommend exact Meta Ads fields.
            Private buyer profiles are not used for targeting.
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
          The agent researches and recommends only. It can prepare exact Meta settings,
          but real campaign activation remains separately approval-gated and disabled.
        </span>
      </div>

      <div className="paid-growth-command-grid">
        <button
          type="button"
          className="paid-growth-command-card"
          onClick={() => setActivePanel("setup")}
        >
          <span>AI PLANNING</span>
          <strong>{plan ? "Re-analyze market" : "Analyze market"}</strong>
          <small>
            Budget, currency and test count stay hidden until you want to run a new plan.
          </small>
          <b>Open setup →</b>
        </button>

        <button
          type="button"
          className="paid-growth-command-card"
          onClick={() => setActivePanel("meta")}
        >
          <span>META ADS</span>
          <strong>
            {state?.meta_ads_connection.selected_ad_account?.name
              || (state?.meta_ads_connection.connected ? "Connected" : "Connect account")}
          </strong>
          <small>
            {state?.meta_ads_connection.connected
              ? "Connection details and account controls."
              : "Connect Meta when you are ready to use approved campaigns."}
          </small>
          <b>View connection →</b>
        </button>

        <button
          type="button"
          className="paid-growth-command-card"
          onClick={() => setActivePanel("portfolio")}
        >
          <span>AI INTELLIGENCE</span>
          <strong>{items.length} recommendation{items.length === 1 ? "" : "s"}</strong>
          <small>
            Confidence {score(plan?.confidence)} · Director {adDirector?.decision?.replaceAll("_", " ") ?? "not reviewed"}.
          </small>
          <b>View portfolio →</b>
        </button>

        <button
          type="button"
          className="paid-growth-command-card"
          onClick={() => setActivePanel("operations")}
        >
          <span>APPROVALS & EXECUTION</span>
          <strong>Campaign operations</strong>
          <small>
            Draft approvals, execution packages and Meta execution history are kept here.
          </small>
          <b>Open operations →</b>
        </button>
      </div>

      {detailsOpen ? (
        <button
          type="button"
          className="paid-growth-modal-backdrop"
          aria-label="Close Paid Growth details"
          onClick={closeDetails}
        />
      ) : null}

      {activePanel === "meta" ? (
        <div className="paid-growth-modal-shell" role="dialog" aria-modal="true" aria-label="Meta Ads connection">
          <div className="paid-growth-modal-header">
            <div>
              <p className="eyebrow">META ADS</p>
              <h3>Connection & account</h3>
            </div>
            <button type="button" className="paid-growth-modal-close" onClick={closeDetails}>
              Close
            </button>
          </div>
          <div className="paid-growth-modal-scroll">
            <MetaAdsConnectionPanel
              selectedSlug={selectedSlug}
              onChanged={() => {
                void load().catch((caught) => setError(errorMessage(caught)));
              }}
            />
          </div>
        </div>
      ) : null}

      {message ? <div className="paid-growth-message">{message}</div> : null}
      {error ? <div className="inline-error">{error}</div> : null}
      {state?.latest_run?.error ? (
        <div className="inline-error">
          Latest planning error: {state.latest_run.error}
        </div>
      ) : null}

      <div
        className={
          "paid-growth-layout " +
          (activePanel === "setup" || activePanel === "portfolio"
            ? "is-modal-active is-" + activePanel
            : "")
        }
      >
        {activePanel === "setup" || activePanel === "portfolio" ? (
          <div className="paid-growth-modal-header">
            <div>
              <p className="eyebrow">
                {activePanel === "setup" ? "AI PLANNING" : "AI INTELLIGENCE"}
              </p>
              <h3>
                {activePanel === "setup" ? "Analyze market & build a plan" : "Portfolio intelligence"}
              </h3>
            </div>
            <button type="button" className="paid-growth-modal-close" onClick={closeDetails}>
              Close
            </button>
          </div>
        ) : null}
        <article className="panel paid-growth-controls">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">COLD-START AD RESEARCH</p>
              <h3>Analyze the market and build my Meta ad</h3>
            </div>
          </div>

          <p className="paid-growth-control-copy">
            The agent refreshes market intelligence when needed, analyzes current Muse
            flowers/media, and returns field-by-field Meta recommendations. Budget is
            optional; if empty, the AI will not invent a money amount.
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
            {planning || runActive
              ? "Analyzing Armenia market…"
              : "Analyze market & recommend Meta fields"}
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
            <div>
              <span>Learning</span>
              <strong>{state?.learning?.ready ? "Ready" : "Building"}</strong>
            </div>
            <div>
              <span>Measured ads</span>
              <strong>{state?.learning?.measured_executions ?? 0}</strong>
            </div>
            <div>
              <span>Hypotheses</span>
              <strong>{state?.hypothesis_memory?.total ?? 0}</strong>
            </div>
            <div>
              <span>Supported</span>
              <strong>{state?.hypothesis_memory?.status_counts?.supported ?? 0}</strong>
            </div>
            <div>
              <span>Qualified DMs</span>
              <strong>{state?.conversation_commerce?.qualified_conversations ?? 0}</strong>
            </div>
            <div>
              <span>Lost / stalled</span>
              <strong>
                {(state?.conversation_commerce?.stalled_without_order ?? 0) +
                  (state?.conversation_commerce?.cancelled ?? 0)}
              </strong>
            </div>
            <div>
              <span>Ad Director</span>
              <strong>{adDirector?.decision?.replaceAll("_", " ").toUpperCase() ?? "NOT REVIEWED"}</strong>
            </div>
            <div>
              <span>Director score</span>
              <strong>{adDirector ? score(adDirector.director_score) : "—"}</strong>
            </div>
            <div>
              <span>Portfolio mode</span>
              <strong>{portfolio?.mode?.replaceAll("_", " ") ?? "Learning"}</strong>
            </div>
            <div>
              <span>Exploit / Explore</span>
              <strong>
                {portfolio
                  ? `${Math.round(portfolio.actual_exploitation_share_percent)}% / ${Math.round(portfolio.actual_exploration_share_percent)}%`
                  : "0% / 100%"}
              </strong>
            </div>
          </div>

          <p className="paid-growth-summary-copy">
            {plan?.summary || "Run the first cold-start market analysis to get exact Meta field recommendations."}
          </p>

          <small className="paid-growth-generated-at">
            {plan ? "Planned " + formatDate(plan.planned_at) : "No active plan yet"}
          </small>

          {adDirector ? (
            <div className="paid-growth-evidence-grid">
              <div>
                <span>Ad Director · final paid-media decision</span>
                <strong>
                  {adDirector.decision.replaceAll("_", " ").toUpperCase()} · {Math.round(adDirector.director_score)}/100
                </strong>
                <p>
                  {adDirector.decision === "run"
                    ? "At least one ad has convergent evidence and may continue into the existing human-approved execution flow."
                    : adDirector.decision === "test"
                      ? "Current opportunities are test candidates, not proven winners."
                      : adDirector.decision === "research"
                        ? "Resolve evidence gaps before allocating paid budget."
                        : adDirector.decision === "hold"
                          ? "Strategy is acceptable but an operational prerequisite is missing."
                          : "Paid progression is blocked until the blocking condition is removed."}
                </p>
                <small>
                  Director sits above Specialist Council, Counterfactual Critic and Portfolio Brain. Human approval and Meta safety gates still remain mandatory.
                </small>
              </div>
              <div>
                <span>Director priority order</span>
                {adDirector.priority_order.length ? (
                  <ul>
                    {adDirector.priority_order.slice(0, 4).map((row) => (
                      <li key={row.plan_item_id}>
                        {row.decision.toUpperCase()} · {Math.round(row.director_score)}/100 · {row.product_name}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>No Director-ranked items yet.</p>
                )}
                <small>
                  Run {adDirector.decision_counts.run ?? 0} · Test {adDirector.decision_counts.test ?? 0} · Research {adDirector.decision_counts.research ?? 0} · Hold {adDirector.decision_counts.hold ?? 0} · Block {adDirector.decision_counts.block ?? 0}
                </small>
              </div>
            </div>
          ) : null}

          {portfolio ? (
            <div className="paid-growth-evidence-grid">
              <div>
                <span>Budget portfolio brain</span>
                <strong>{portfolio.mode.replaceAll("_", " ")}</strong>
                <p>
                  Exploit {Math.round(portfolio.actual_exploitation_share_percent)}% · Explore {Math.round(portfolio.actual_exploration_share_percent)}%
                </p>
                <small>
                  {portfolio.profit_optimization_ready
                    ? "Verified margin + direct attribution are strong enough for profit-aware exploitation."
                    : portfolio.commercial_exploitation_ready
                      ? "Commercial evidence can support exploitation, but profit optimization is not yet proven."
                      : "No proven winner yet. Budget remains focused on learning and validation."}
                </small>
              </div>
              <div>
                <span>Evidence readiness</span>
                <strong>{portfolio.direct_attributed_orders} attributed orders</strong>
                <p>
                  Profit-ready executions {portfolio.profit_ready_executions} · Exploit items {portfolio.role_counts.exploit ?? 0} · Explore items {portfolio.role_counts.explore ?? 0}
                </p>
                <small>Profit claims require verified product margin/COGS and direct attribution.</small>
              </div>
            </div>
          ) : null}

          {state?.conversation_commerce?.ready ? (
            <div className="paid-growth-evidence-grid">
              <div>
                <span>Conversation quality</span>
                <strong>
                  {state.conversation_commerce.average_quality_score != null
                    ? `${Math.round(state.conversation_commerce.average_quality_score)}/100`
                    : "—"}
                </strong>
                <p>
                  Qualified {Math.round(state.conversation_commerce.qualified_rate_percent)}% · order rate {Math.round(state.conversation_commerce.conversation_to_order_percent)}%
                </p>
                <small>Only aggregate privacy-safe commerce signals are used by Ads Intelligence.</small>
              </div>
              <div>
                <span>Top lost-sale signals</span>
                {state.conversation_commerce.lost_sale_reasons.length ? (
                  <ul>
                    {state.conversation_commerce.lost_sale_reasons.slice(0, 4).map((reason) => (
                      <li key={reason.reason}>
                        {reason.reason.replaceAll("_", " ")}: {reason.count} · {Math.round(reason.share_percent)}%
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>No reliable lost-sale reason sample yet.</p>
                )}
              </div>
            </div>
          ) : null}

          {state?.hypothesis_memory?.hypotheses?.length ? (
            <div className="paid-growth-evidence-grid">
              {state.hypothesis_memory.hypotheses.slice(0, 4).map((hypothesis) => (
                <div key={hypothesis.uuid}>
                  <span>Hypothesis · {hypothesis.field_key.replaceAll("_", " ")}</span>
                  <strong>
                    {hypothesis.control_value} → {hypothesis.challenger_value}
                  </strong>
                  <p>
                    {hypothesis.status.replaceAll("_", " ")} · P(challenger better) {Math.round(hypothesis.probability_percent)}%
                  </p>
                  <small>
                    Evidence {hypothesis.evidence_count} · {hypothesis.outcome_metric.replaceAll("_", " ")} · {hypothesis.confidence}
                  </small>
                </div>
              ))}
            </div>
          ) : null}
        </article>
      </div>

      <div className="paid-growth-section-heading">
        <div>
          <p className="eyebrow">MARKET × PRODUCT × META SETTINGS</p>
          <h3>Recommended ads to create</h3>
        </div>
        <small>
          External-first ranking combines market evidence, product × audience fit,
          competitor patterns, real Muse media and aggregate Meta learning when ready.
        </small>
      </div>

      <div className="paid-growth-items">
        {items.map((item, index) => {
          const geography = item.audience_constraints?.geography ?? {};
          const capability = item.audience_constraints?.requirements?.capability;
          const metaFields = Object.entries(
            item.audience_constraints?.meta_field_recommendations ?? {},
          );
          const experiment = item.audience_constraints?.experiment_design;
          const productSource = item.audience_constraints?.product_source;
          const productAudience = item.audience_constraints?.product_audience_intelligence;
          const competitorIntel = item.audience_constraints?.competitor_intelligence;
          const occasionIntel = item.audience_constraints?.occasion_intelligence;
          const creativeMatch = item.audience_constraints?.creative_audience_intelligence;
          const specialistCouncil = item.audience_constraints?.specialist_council;
          const counterfactualCritic = item.audience_constraints?.counterfactual_critic;
          const adDirectorItem = item.audience_constraints?.ad_director;
          const portfolioIntel = item.audience_constraints?.portfolio_intelligence;
          const decision = item.audience_constraints?.decision_quality;
          const prelaunch = decision?.prelaunch_simulation;

          return (
            <article
              className={
                "paid-growth-item " +
                (selectedItemId === item.id ? "is-modal-active" : "")
              }
              key={item.id}
            >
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

                <div className="paid-growth-item-actions">
                  <span
                    className={
                      item.readiness === "planning_only"
                        ? "paid-growth-readiness is-ready"
                        : "paid-growth-readiness"
                    }
                  >
                    {readinessLabel(item)}
                  </span>
                  {selectedItemId === item.id ? (
                    <button type="button" className="paid-growth-modal-close" onClick={closeDetails}>
                      Close
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="paid-growth-score-row">
                <span>Priority <strong>{score(item.priority_score)}</strong></span>
                <span>Confidence <strong>{score(item.confidence)}</strong></span>
                <span>
                  Pre-launch <strong>{prelaunch ? score(prelaunch.overall_score) : "—"}</strong>
                </span>
                <span>
                  Portfolio <strong>{portfolioIntel?.role?.toUpperCase() ?? "—"}</strong>
                </span>
                <span>
                  Expected value <strong>{portfolioIntel ? score(portfolioIntel.expected_value_score) : "—"}</strong>
                </span>
                <span>
                  Ad Director <strong>{adDirectorItem ? adDirectorItem.decision.replaceAll("_", " ").toUpperCase() : "—"}</strong>
                </span>
                <span>
                  Critic <strong>{counterfactualCritic ? counterfactualCritic.verdict.replaceAll("_", " ") : "—"}</strong>
                </span>
                <span>
                  Budget share <strong>{Math.round(item.budget_share_percent ?? 0)}%</strong>
                </span>
                <span>
                  Daily amount <strong>{money(item.suggested_daily_budget, plan?.currency)}</strong>
                </span>
              </div>

              <button
                type="button"
                className="paid-growth-view-details"
                onClick={() => setSelectedItemId(item.id)}
              >
                View full recommendation
              </button>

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

                  {productAudience?.ready ? (
                    <>
                      <small>
                        Product × audience: {productAudience.best_age_bands?.join(", ") || "scored"}
                        {productAudience.best_opportunity_score != null
                          ? ` · ${Math.round(productAudience.best_opportunity_score)}/100`
                          : ""}
                      </small>
                      {productAudience.age_band_scores?.length ? (
                        <small>
                          Age scores: {productAudience.age_band_scores
                            .slice(0, 3)
                            .map((row) => `${row.age_band} ${Math.round(row.opportunity_score)}`)
                            .join(" · ")}
                        </small>
                      ) : null}
                    </>
                  ) : productAudience?.reason ? (
                    <small>Product × audience: {productAudience.reason}</small>
                  ) : null}

                  {occasionIntel?.ready ? (
                    <small>
                      Occasion: {occasionIntel.best_occasion || "matched"}
                      {occasionIntel.best_phase
                        ? ` · ${occasionIntel.best_phase.replaceAll("_", " ")}`
                        : ""}
                      {occasionIntel.best_peak_date
                        ? ` · peak ${occasionIntel.best_peak_date}`
                        : ""}
                      {occasionIntel.best_urgency_score != null
                        ? ` · ${Math.round(occasionIntel.best_urgency_score)}/100`
                        : ""}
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
                  <small>
                    Product basis:{" "}
                    {productSource === "observed_current_media"
                      ? "observed in current Muse media"
                      : productSource === "verified_business_knowledge"
                        ? "verified business knowledge"
                        : "current tenant evidence"}
                  </small>
                  {creativeMatch?.ready ? (
                    <small>
                      Creative match: asset #{creativeMatch.best_asset_id ?? "—"}
                      {creativeMatch.best_match_score != null
                        ? ` · ${Math.round(creativeMatch.best_match_score)}/100`
                        : ""}
                      {creativeMatch.recommended_asset_ids?.length
                        ? ` · recommended ${creativeMatch.recommended_asset_ids.join(", ")}`
                        : ""}
                    </small>
                  ) : creativeMatch?.reason ? (
                    <small>Creative match: {creativeMatch.reason}</small>
                  ) : null}
                  {competitorIntel?.ready ? (
                    <small>
                      Competitor signal: {(competitorIntel.saturation_signal ?? "unknown")
                        .replaceAll("_", " ")}
                      {competitorIntel.repeated_patterns != null
                        ? ` · ${competitorIntel.repeated_patterns} repeated pattern(s)`
                        : ""}
                    </small>
                  ) : null}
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

              {portfolioIntel ? (
                <div className="paid-growth-evidence-grid">
                  <div>
                    <span>Portfolio role</span>
                    <strong>{portfolioIntel.role.toUpperCase()} · EV {Math.round(portfolioIntel.expected_value_score)}/100</strong>
                    <p>{portfolioIntel.allocation_reason}</p>
                    <small>
                      Historical executions {portfolioIntel.measured_executions} · attributed orders {portfolioIntel.attributed_orders}
                      {portfolioIntel.observed_roas != null ? ` · observed ROAS ${portfolioIntel.observed_roas.toFixed(2)}` : ""}
                    </small>
                  </div>
                  <div>
                    <span>Profit readiness</span>
                    <strong>{portfolioIntel.profit_ready ? "Margin evidence ready" : "Not proven yet"}</strong>
                    {portfolioIntel.expected_contribution_ready && portfolioIntel.expected_daily_contribution_after_ad_spend != null ? (
                      <p>Historical extrapolated contribution: {money(portfolioIntel.expected_daily_contribution_after_ad_spend, plan?.currency)}</p>
                    ) : (
                      <p>No numeric profit forecast allowed yet.</p>
                    )}
                    <small>{portfolioIntel.expectation_caveat}</small>
                  </div>
                </div>
              ) : null}

              {adDirectorItem ? (
                <div className="paid-growth-evidence-grid">
                  <div>
                    <span>Ad Director</span>
                    <strong>
                      {adDirectorItem.decision.replaceAll("_", " ").toUpperCase()} · {Math.round(adDirectorItem.director_score)}/100
                    </strong>
                    <p>{adDirectorItem.reason}</p>
                    <small>
                      Draft {adDirectorItem.gate.ad_draft_allowed ? "allowed" : "blocked"} · Exploit {adDirectorItem.gate.exploit_allowed ? "allowed" : "blocked"} · Real-money activation disabled
                    </small>
                  </div>
                  <div>
                    <span>Director actions</span>
                    {adDirectorItem.required_actions.length ? (
                      <ul>
                        {adDirectorItem.required_actions.slice(0, 5).map((action) => (
                          <li key={action}>{action}</li>
                        ))}
                      </ul>
                    ) : (
                      <p>No additional Director action required before the next approved step.</p>
                    )}
                    {adDirectorItem.recommended_test ? (
                      <small>Controlled test is attached to this decision.</small>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {specialistCouncil ? (
                <div className="paid-growth-evidence-grid">
                  <div>
                    <span>Specialist council</span>
                    <strong>
                      {Math.round(specialistCouncil.consensus_score)}/100 · {specialistCouncil.consensus_status.replaceAll("_", " ")}
                    </strong>
                    <ul>
                      {Object.entries(specialistCouncil.specialists).map(([name, specialist]) => (
                        <li key={name}>
                          {name.replaceAll("_", " ")}: {Math.round(specialist.score)}/100 · {specialist.status.replaceAll("_", " ")}
                        </li>
                      ))}
                    </ul>
                    {specialistCouncil.disagreement_detected ? (
                      <small>Specialist disagreement detected · score spread {Math.round(specialistCouncil.score_spread)}</small>
                    ) : null}
                  </div>
                  <div>
                    <span>Next controlled test</span>
                    {specialistCouncil.recommended_next_experiment ? (
                      <>
                        <strong>
                          {specialistCouncil.recommended_next_experiment.field_key.replaceAll("_", " ")}
                        </strong>
                        <p>
                          Control: {specialistCouncil.recommended_next_experiment.control_value}<br />
                          Challenger: {specialistCouncil.recommended_next_experiment.challenger}
                        </p>
                        <small>
                          Primary metric: {specialistCouncil.recommended_next_experiment.primary_metric.replaceAll("_", " ")}
                        </small>
                        <small>{specialistCouncil.recommended_next_experiment.decision_rule}</small>
                      </>
                    ) : (
                      <p>No unresolved field currently has a safe challenger test.</p>
                    )}
                  </div>
                </div>
              ) : null}

              {counterfactualCritic ? (
                <div className="paid-growth-evidence-grid">
                  <div>
                    <span>Counterfactual Critic</span>
                    <strong>
                      {counterfactualCritic.verdict.replaceAll("_", " ")} · challenge {Math.round(counterfactualCritic.challenge_score)}/100
                    </strong>
                    <p>{counterfactualCritic.strongest_case_against}</p>
                    <small>{counterfactualCritic.strongest_case_for}</small>
                    {counterfactualCritic.plan_can_be_wrong_because.length ? (
                      <ul>
                        {counterfactualCritic.plan_can_be_wrong_because.slice(0, 4).map((risk) => (
                          <li key={risk.key}>
                            {risk.severity.toUpperCase()}: {risk.reason}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                  <div>
                    <span>Causality / cheaper test</span>
                    {counterfactualCritic.correlation_causation_checks.length ? (
                      <ul>
                        {counterfactualCritic.correlation_causation_checks.slice(0, 3).map((check) => (
                          <li key={check.key}>{check.warning}</li>
                        ))}
                      </ul>
                    ) : (
                      <p>No material correlation/causation warning detected.</p>
                    )}
                    {counterfactualCritic.cheaper_alternative_tests[0] ? (
                      <>
                        <strong>
                          Cheaper test: {counterfactualCritic.cheaper_alternative_tests[0].field_key.replaceAll("_", " ")}
                        </strong>
                        <p>
                          {counterfactualCritic.cheaper_alternative_tests[0].control} → {counterfactualCritic.cheaper_alternative_tests[0].challenger}
                        </p>
                        <small>{counterfactualCritic.cheaper_alternative_tests[0].why_cheaper}</small>
                      </>
                    ) : null}
                    {counterfactualCritic.required_actions.length ? (
                      <small>Required: {counterfactualCritic.required_actions.slice(0, 3).join(" · ")}</small>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {decision ? (
                <div className="paid-growth-evidence-grid">
                  <div>
                    <span>Decision quality</span>
                    <strong>
                      {prelaunch
                        ? `${Math.round(prelaunch.overall_score)}/100 · ${prelaunch.classification.replaceAll("_", " ")}`
                        : "Not scored"}
                    </strong>
                    {prelaunch?.score_components ? (
                      <p>
                        {Object.entries(prelaunch.score_components)
                          .map(([key, value]) => `${key.replaceAll("_", " ")}: ${Math.round(value)}`)
                          .join(" · ")}
                      </p>
                    ) : null}
                    {prelaunch?.note ? <small>{prelaunch.note}</small> : null}
                  </div>
                  <div>
                    <span>Research gaps / conflicts</span>
                    {decision.research_gaps?.length ? (
                      <ul>
                        {decision.research_gaps.slice(0, 4).map((gap, gapIndex) => (
                          <li key={`${gap.field_key}-${gapIndex}`}>
                            {gap.field_key.replaceAll("_", " ")}: {gap.reason}
                          </li>
                        ))}
                      </ul>
                    ) : <p>No major research gaps detected.</p>}
                    {decision.evidence_contradictions?.length ? (
                      <small>
                        Evidence conflicts: {decision.evidence_contradictions
                          .slice(0, 3)
                          .map((row) => row.field_key.replaceAll("_", " "))
                          .join(" · ")}
                      </small>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {metaFields.length ? (
                <>
                  <div className="paid-growth-section-heading">
                    <div>
                      <p className="eyebrow">EXACT META ADS MANAGER FIELDS</p>
                      <h3>What to fill and why</h3>
                    </div>
                    <small>
                      Every value includes evidence, verification status, confidence and an alternative test.
                    </small>
                  </div>

                  <div className="paid-growth-item-grid">
                    {metaFields.map(([fieldKey, field]) => (
                      <section key={fieldKey}>
                        <span>{fieldKey.replaceAll("_", " ")}</span>
                        <strong>{field.value}</strong>
                        <p>{field.reason}</p>
                        <small>
                          Confidence: {Math.round(field.confidence)}/100
                        </small>
                        <small>
                          Verification: {(field.verification_level ?? "hypothesis")
                            .replaceAll("_", " ")}
                          {field.server_verified ? " · server verified" : ""}
                        </small>
                        {field.verification_basis?.length ? (
                          <small>
                            Basis: {field.verification_basis
                              .map((basis) => basis.replaceAll("_", " "))
                              .join(" · ")}
                          </small>
                        ) : null}
                        {field.evidence_source_domains ? (
                          <small>
                            Independent source domains: {field.evidence_source_domains}
                          </small>
                        ) : null}
                        {field.evidence?.length ? (
                          <small>
                            Evidence: {field.evidence.join(" · ")}
                          </small>
                        ) : null}
                        {field.evidence_urls?.length ? (
                          <small>
                            External sources: {field.evidence_urls.join(" · ")}
                          </small>
                        ) : null}
                        {field.caveat ? (
                          <small>Caveat: {field.caveat}</small>
                        ) : null}
                        <small>
                          Alternative test: {field.alternative_test}
                        </small>
                      </section>
                    ))}
                  </div>
                </>
              ) : null}

              {experiment ? (
                <div className="paid-growth-evidence-grid">
                  <div>
                    <span>Controlled test</span>
                    <strong>{experiment.hypothesis || "A/B test"}</strong>
                    <p>
                      Control: {experiment.control || "—"}<br />
                      Variant: {experiment.variant || "—"}<br />
                      Change only: {experiment.single_variable || "—"}
                    </p>
                    <small>
                      Test duration: {experiment.duration_days ?? "—"} day(s) · Success:{" "}
                      {experiment.primary_success_metric || "commercial result"}
                    </small>
                  </div>
                  <div>
                    <span>Stop / scale rules</span>
                    <p>{experiment.stop_condition || "No stop rule returned."}</p>
                    <small>{experiment.scale_condition || "No scale rule returned."}</small>
                  </div>
                </div>
              ) : null}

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
              Run the cold-start market analysis. The agent can recommend from current
              Muse Media Library products even before historical sales data exists.
            </p>
          </article>
        ) : null}
      </div>

      {activePanel === "operations" ? (
        <div
          className="paid-growth-modal-shell paid-growth-operations-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Paid Growth approvals and execution"
        >
          <div className="paid-growth-modal-header">
            <div>
              <p className="eyebrow">APPROVALS & EXECUTION</p>
              <h3>Campaign operations</h3>
            </div>
            <button type="button" className="paid-growth-modal-close" onClick={closeDetails}>
              Close
            </button>
          </div>
          <div className="paid-growth-modal-scroll">
            <PaidGrowthAdDraftsPanel
              selectedSlug={selectedSlug}
              planItems={items}
            />
            <PaidGrowthExecutionPackagesPanel selectedSlug={selectedSlug} />
            <PaidGrowthMetaExecutionsPanel selectedSlug={selectedSlug} />
          </div>
        </div>
      ) : null}
    </section>
  );
}
