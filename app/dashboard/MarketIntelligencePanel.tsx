"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type {
  MarketIntelligenceOpportunity,
  MarketIntelligenceState,
} from "@/lib/types";

type Props = {
  selectedSlug: string;
};

const INTERVALS = [6, 12, 24, 48, 72, 168] as const;

function formatDate(value: string | null | undefined): string {
  if (!value) return "Never";

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString();
}

function score(value: number | null | undefined): string {
  return value == null ? "—" : Math.round(value) + "/100";
}

function opportunityBadge(opportunity: MarketIntelligenceOpportunity): string {
  if (opportunity.constraints?.ad_eligible) return "Ad-ready intelligence";
  if (opportunity.constraints?.requires_verified_product) return "Needs product verification";
  return "Exploratory";
}

export default function MarketIntelligencePanel({ selectedSlug }: Props) {
  const [state, setState] = useState<MarketIntelligenceState | null>(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [country, setCountry] = useState("");
  const [region, setRegion] = useState("");
  const [city, setCity] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async (): Promise<MarketIntelligenceState> => {
    const { data } = await api.get<{ data: MarketIntelligenceState }>(
      `/api/v1/tenants/${selectedSlug}/market-intelligence`,
    );

    setState(data.data);
    setCountry(data.data.policy.country ?? "");
    setRegion(data.data.policy.region ?? "");
    setCity(data.data.policy.city ?? "");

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

  async function updatePolicy(payload: Record<string, unknown>) {
    if (!selectedSlug || saving) return;

    setSaving(true);
    setError("");

    try {
      await api.put(
        `/api/v1/tenants/${selectedSlug}/settings`,
        payload,
      );
      await load();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  async function saveScope() {
    await updatePolicy({
      market_country: country.trim().toUpperCase() || null,
      market_region: region.trim() || null,
      market_city: city.trim() || null,
    });

    setMessage(
      "Market scope saved. The next scan will research this specific external market.",
    );
  }

  async function scanNow() {
    if (!selectedSlug || scanning) return;

    setScanning(true);
    setMessage("");
    setError("");

    try {
      const { data } = await api.post<{
        data: {
          status: string;
          reason?: string;
          error?: string;
        };
      }>(`/api/v1/tenants/${selectedSlug}/market-intelligence/refresh`);

      const refreshed = await load();
      const opportunities = refreshed.latest_run?.counts.opportunities ?? 0;

      setMessage(
        data.data.status === "refreshed"
          ? `Market scan complete. ${opportunities} ranked commercial opportunity${opportunities === 1 ? "" : "ies"} stored with source evidence.`
          : data.data.reason || "Market scan finished and the latest safe evidence was retained.",
      );

      if (data.data.error) {
        setError(data.data.error);
      }
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setScanning(false);
    }
  }

  if (loading) {
    return (
      <section className="market-intelligence-page">
        <div className="panel market-intelligence-loading">
          Loading external market intelligence…
        </div>
      </section>
    );
  }

  const run = state?.latest_run;
  const marketState = run?.summary?.market_state;
  const opportunities = run?.opportunities ?? [];
  const adReady = opportunities.filter(
    (opportunity) => opportunity.constraints?.ad_eligible === true,
  );
  const exploratory = opportunities.filter(
    (opportunity) => opportunity.constraints?.ad_eligible !== true,
  );

  return (
    <section className="market-intelligence-page" id="market-intelligence">
      <div className="market-intelligence-hero">
        <div>
          <p className="eyebrow">EXTERNAL SALES INTELLIGENCE</p>
          <h2>Market Intelligence</h2>
          <p className="panel-copy">
            Research current public demand, competition, timing, market gaps and buyer
            hypotheses outside your own shop. Every stored opportunity is grounded in
            public source URLs and stays separate from verified tenant business facts.
          </p>
        </div>
        <div className="market-intelligence-hero-actions">
          <span className={state?.enabled ? "market-status is-ready" : "market-status"}>
            {state?.enabled ? "Agent active" : "Agent unavailable"}
          </span>
          <button
            className="button primary"
            type="button"
            disabled={!state?.enabled || scanning}
            onClick={() => void scanNow()}
          >
            {scanning ? "Scanning market…" : "Scan market now"}
          </button>
        </div>
      </div>

      {message ? <div className="market-message">{message}</div> : null}
      {error ? <div className="inline-error">{error}</div> : null}
      {state?.policy.last_refresh_error ? (
        <div className="inline-error">
          Last scan error: {state.policy.last_refresh_error}
        </div>
      ) : null}

      <div className="market-control-grid">
        <article className="panel market-control-card">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">MARKET SCOPE</p>
              <h3>Where should the brain research?</h3>
            </div>
          </div>

          <div className="market-scope-fields">
            <label>
              Country code
              <input
                value={country}
                maxLength={2}
                placeholder="AM"
                onChange={(event) => setCountry(event.target.value.toUpperCase())}
              />
            </label>
            <label>
              Region
              <input
                value={region}
                placeholder="Yerevan"
                onChange={(event) => setRegion(event.target.value)}
              />
            </label>
            <label>
              City
              <input
                value={city}
                placeholder="Yerevan"
                onChange={(event) => setCity(event.target.value)}
              />
            </label>
          </div>

          <button
            type="button"
            className="button ghost"
            disabled={saving}
            onClick={() => void saveScope()}
          >
            {saving ? "Saving…" : "Save market scope"}
          </button>
        </article>

        <article className="panel market-control-card">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">REFRESH POLICY</p>
              <h3>Keep the market brain current</h3>
            </div>
          </div>

          <div className="market-policy-row">
            <label className="market-toggle-row">
              <input
                type="checkbox"
                checked={state?.policy.auto_refresh ?? false}
                disabled={saving}
                onChange={(event) =>
                  void updatePolicy({ market_auto_refresh: event.target.checked })
                }
              />
              <span>
                <strong>Automatic refresh</strong>
                <small>Autopilot reuses fresh evidence and scans only when due.</small>
              </span>
            </label>

            <label>
              Refresh interval
              <select
                value={state?.policy.refresh_interval_hours ?? 24}
                disabled={saving}
                onChange={(event) =>
                  void updatePolicy({
                    market_refresh_interval_hours: Number(event.target.value),
                  })
                }
              >
                {INTERVALS.map((hours) => (
                  <option key={hours} value={hours}>
                    {hours === 168 ? "Weekly" : `Every ${hours} hours`}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="market-refresh-meta">
            <span>Last successful scan</span>
            <strong>{formatDate(state?.policy.last_refreshed_at)}</strong>
            <small>
              Status: {state?.policy.last_refresh_status ?? "not scanned yet"}
            </small>
          </div>
        </article>
      </div>

      <div className="market-metric-grid">
        <article>
          <span>Evidence sources</span>
          <strong>{run?.counts.sources ?? 0}</strong>
        </article>
        <article>
          <span>Reliable signals</span>
          <strong>{run?.counts.signals ?? 0}</strong>
        </article>
        <article>
          <span>Opportunities</span>
          <strong>{run?.counts.opportunities ?? 0}</strong>
        </article>
        <article>
          <span>Ad-ready products</span>
          <strong>{adReady.length}</strong>
        </article>
        <article>
          <span>Brain confidence</span>
          <strong>{score(run?.confidence)}</strong>
        </article>
      </div>

      {run ? (
        <>
          <article className="panel market-summary-card">
            <div className="market-summary-heading">
              <div>
                <p className="eyebrow">LATEST MARKET READ</p>
                <h3>
                  {[run.market.city, run.market.region, run.market.country]
                    .filter(Boolean)
                    .join(", ") || "Configured market"}
                </h3>
              </div>
              <span className="market-run-meta">
                {formatDate(run.completed_at)} · {run.trigger}
              </span>
            </div>

            <p className="market-summary-copy">
              {run.summary?.summary || "The scan completed without a narrative summary."}
            </p>

            <div className="market-state-grid">
              <span>
                Demand
                <strong>{marketState?.demand_direction?.replaceAll("_", " ") || "Unknown"}</strong>
              </span>
              <span>
                Competition
                <strong>{marketState?.competition_level?.replaceAll("_", " ") || "Unknown"}</strong>
              </span>
              <span>
                Commercial read
                <strong>{marketState?.commercial_note || "Evidence still developing."}</strong>
              </span>
            </div>
          </article>

          <div className="market-section-heading">
            <div>
              <p className="eyebrow">RANKED SALES OPPORTUNITIES</p>
              <h3>What the external brain would test</h3>
            </div>
            <small>
              Ad-ready means intelligence is verified enough to hand to a future Ads
              Agent. It does not mean an ad has been launched.
            </small>
          </div>

          <div className="market-opportunity-list">
            {[...adReady, ...exploratory].map((opportunity, index) => (
              <article className="market-opportunity-card" key={opportunity.uuid}>
                <div className="market-opportunity-top">
                  <div>
                    <span className="market-rank">#{index + 1}</span>
                    <div>
                      <strong>
                        {opportunity.product_name || "Market opportunity"}
                      </strong>
                      <small>
                        {opportunity.type.replaceAll("_", " ")} ·{" "}
                        {opportunity.commercial_goal?.replaceAll("_", " ") || "commercial test"}
                      </small>
                    </div>
                  </div>
                  <span
                    className={
                      opportunity.constraints?.ad_eligible
                        ? "market-opportunity-badge is-ready"
                        : "market-opportunity-badge"
                    }
                  >
                    {opportunityBadge(opportunity)}
                  </span>
                </div>

                <div className="market-score-grid">
                  <span>Opportunity <strong>{score(opportunity.scores.opportunity)}</strong></span>
                  <span>Demand <strong>{score(opportunity.scores.demand)}</strong></span>
                  <span>Product fit <strong>{score(opportunity.scores.product_fit)}</strong></span>
                  <span>Timing <strong>{score(opportunity.scores.timing)}</strong></span>
                  <span>Competition <strong>{score(opportunity.scores.competition)}</strong></span>
                  <span>Confidence <strong>{score(opportunity.confidence)}</strong></span>
                </div>

                <div className="market-hypothesis-grid">
                  <div>
                    <span>Audience hypothesis</span>
                    <p>{opportunity.audience_hypothesis || "Not enough evidence yet."}</p>
                  </div>
                  <div>
                    <span>Creative hypothesis</span>
                    <p>{opportunity.creative_hypothesis || "Not enough evidence yet."}</p>
                  </div>
                  <div>
                    <span>Offer hypothesis</span>
                    <p>{opportunity.offer_hypothesis || "No unverified offer suggested."}</p>
                  </div>
                </div>

                {opportunity.recommended_action ? (
                  <div className="market-recommended-action">
                    <span>Recommended next action</span>
                    <strong>{opportunity.recommended_action}</strong>
                  </div>
                ) : null}

                <div className="market-evidence-links">
                  <span>Evidence</span>
                  <div>
                    {opportunity.evidence?.length ? (
                      opportunity.evidence.map((evidence, evidenceIndex) =>
                        evidence.url ? (
                          <a
                            key={evidence.url + evidenceIndex}
                            href={evidence.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {evidence.title || evidence.domain || `Source ${evidenceIndex + 1}`}
                          </a>
                        ) : null,
                      )
                    ) : (
                      <small>No linked source evidence returned.</small>
                    )}
                  </div>
                </div>
              </article>
            ))}

            {!opportunities.length ? (
              <article className="panel market-empty-state">
                <strong>No ranked opportunity yet</strong>
                <p>
                  Run a market scan. Weak or poorly sourced ideas are intentionally
                  discarded instead of being presented as sales opportunities.
                </p>
              </article>
            ) : null}
          </div>

          <div className="market-lower-grid">
            <article className="panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">MARKET SIGNALS</p>
                  <h3>What changed outside your shop</h3>
                </div>
              </div>
              <div className="market-signal-list">
                {run.signals.map((signal) => (
                  <div key={signal.id} className="market-signal-row">
                    <div>
                      <strong>{signal.title}</strong>
                      <small>
                        {signal.type} · {signal.direction} · confidence {score(signal.confidence)}
                      </small>
                    </div>
                    <p>{signal.insight || "No narrative supplied."}</p>
                  </div>
                ))}
                {!run.signals.length ? <p>No reliable signals survived evidence checks.</p> : null}
              </div>
            </article>

            <article className="panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">RESEARCH SOURCES</p>
                  <h3>Auditable evidence</h3>
                </div>
              </div>
              <div className="market-source-list">
                {run.sources.map((source) => (
                  <a
                    key={source.id}
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <strong>{source.title || source.name || "Web source"}</strong>
                    <small>{source.name || source.url}</small>
                  </a>
                ))}
                {!run.sources.length ? <p>No source URLs stored.</p> : null}
              </div>
            </article>
          </div>

          {run.summary?.data_gaps?.length ? (
            <article className="panel market-data-gaps">
              <p className="eyebrow">DATA GAPS</p>
              <h3>What the brain still does not know</h3>
              <ul>
                {run.summary.data_gaps.map((gap, index) => (
                  <li key={gap + index}>{gap}</li>
                ))}
              </ul>
            </article>
          ) : null}
        </>
      ) : (
        <article className="panel market-empty-state">
          <strong>No external market scan yet</strong>
          <p>
            Configure the market above and run the first scan. The system will keep
            unverified external ideas separate from your real products and inventory.
          </p>
        </article>
      )}
    </section>
  );
}
