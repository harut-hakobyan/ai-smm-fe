"use client";

import { useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api";

type Attribution = {
  id: number;
  social_publication_id: number | null;
  social_inbound_event_id: number | null;
  revenue_opportunity_id: string | null;
  attribution_method: string;
  confidence: "high" | "medium" | "low";
  weight: number;
  attributed_revenue: number;
};

type Order = {
  id: number;
  order_number: string | null;
  status: "pending" | "confirmed" | "completed" | "cancelled";
  source: "instagram" | "website" | "manual" | "other";
  currency: string;
  total_amount: number;
  ordered_at: string | null;
  attributions: Attribution[];
};

type PublicationOption = {
  id: number;
  headline: string | null;
  content_pillar: string | null;
  revenue_opportunity_id: string | null;
  commercial_goal: string | null;
};

type InboundOption = {
  id: number;
  source_kind: "comment" | "dm";
  sender_username: string | null;
  intent: string | null;
  sales_stage: string | null;
  sales_confidence: string | null;
  received_at: string | null;
};

type Summary = {
  orders: number;
  completed_orders: number;
  attributed_orders: number;
  revenue_by_currency: Record<string, number>;
  attributed_revenue_by_currency: Record<string, number>;
  reliable_attributed_revenue_by_currency: Record<string, number>;
  confidence_mix: { high: number; medium: number; low: number };
  top_revenue_opportunities: Array<{
    opportunity_id: string;
    currency: string;
    orders: number;
    attributed_revenue: number;
    high_confidence_orders: number;
  }>;
  measurement_readiness: {
    has_reliable_attribution: boolean;
    coverage_percent: number;
  };
};

type SalesState = {
  summary: Summary;
  orders: Order[];
  attribution_options: {
    publications: PublicationOption[];
    inbound_events: InboundOption[];
  };
};

function money(amount: number, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "AMD" ? 0 : 2,
  }).format(amount);
}

function moneyMap(values: Record<string, number> | undefined): string {
  const rows = Object.entries(values ?? {});
  if (!rows.length) return "—";
  return rows.map(([currency, amount]) => money(amount, currency)).join(" · ");
}

export default function SalesAttributionPanel({
  selectedSlug,
  active,
}: {
  selectedSlug: string;
  active: boolean;
}) {
  const [state, setState] = useState<SalesState | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);
  const [attachBusyId, setAttachBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [localError, setLocalError] = useState("");

  const [totalAmount, setTotalAmount] = useState("");
  const [currency, setCurrency] = useState("AMD");
  const [source, setSource] = useState<Order["source"]>("instagram");
  const [status, setStatus] = useState<Order["status"]>("completed");
  const [orderNumber, setOrderNumber] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [publicationId, setPublicationId] = useState("");
  const [inboundEventId, setInboundEventId] = useState("");
  const [method, setMethod] = useState<"direct_link" | "dm_linked" | "manual" | "assisted">("dm_linked");
  const [confidence, setConfidence] = useState<"high" | "medium" | "low">("medium");
  const [weight, setWeight] = useState("1");

  async function load(): Promise<SalesState | null> {
    if (!selectedSlug) return null;
    setLoading(true);
    try {
      const { data } = await api.get<{ data: SalesState }>(
        `/api/v1/tenants/${selectedSlug}/sales-attribution`,
      );
      setState(data.data);
      return data.data;
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!active || !selectedSlug) return;
    setLocalError("");
    load().catch((caught) => setLocalError(errorMessage(caught)));
  }, [active, selectedSlug]);

  useEffect(() => {
    if (!active) return;
    const saved = window.sessionStorage.getItem("ai-smm-sales-inbound-event");
    if (!saved) return;
    setInboundEventId(saved);
    setSource("instagram");
    setMethod("dm_linked");
    setConfidence("medium");
    window.sessionStorage.removeItem("ai-smm-sales-inbound-event");
  }, [active]);

  const selectedInbound = useMemo(
    () => state?.attribution_options.inbound_events.find(
      (event) => String(event.id) === inboundEventId,
    ) ?? null,
    [state, inboundEventId],
  );

  async function createOrder() {
    if (!selectedSlug || busy) return;
    const amount = Number(totalAmount);
    const attributionWeight = Number(weight);

    if (!Number.isFinite(amount) || amount < 0) {
      setLocalError("Enter a valid order amount.");
      return;
    }

    if ((publicationId || inboundEventId) && (
      !Number.isFinite(attributionWeight) || attributionWeight <= 0 || attributionWeight > 1
    )) {
      setLocalError("Attribution weight must be between 0 and 1.");
      return;
    }

    setBusy(true);
    setLocalError("");
    setMessage("");

    try {
      const payload: Record<string, unknown> = {
        source,
        status,
        currency: currency.toUpperCase(),
        total_amount: amount,
        order_number: orderNumber || null,
        customer_name: customerName || null,
        customer_phone: customerPhone || null,
        notes: notes || null,
      };

      if (publicationId) payload.social_publication_id = Number(publicationId);
      if (inboundEventId) payload.social_inbound_event_id = Number(inboundEventId);
      if (publicationId || inboundEventId) {
        payload.attribution_method = method;
        payload.attribution_confidence = confidence;
        payload.attribution_weight = attributionWeight;
      }

      await api.post(
        `/api/v1/tenants/${selectedSlug}/sales-orders`,
        payload,
      );

      setMessage("Order saved. Revenue Intelligence can use this revenue on its next run.");
      setTotalAmount("");
      setOrderNumber("");
      setCustomerName("");
      setCustomerPhone("");
      setNotes("");
      setPublicationId("");
      setInboundEventId("");
      setWeight("1");
      await load();
    } catch (caught) {
      setLocalError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function attachSelectedAttribution(order: Order) {
    if (!selectedSlug) return;

    if (!publicationId && !inboundEventId) {
      setLocalError("Select an Instagram conversation or publication above before attaching attribution.");
      return;
    }

    const attributionWeight = Number(weight);
    if (!Number.isFinite(attributionWeight) || attributionWeight <= 0 || attributionWeight > 1) {
      setLocalError("Attribution weight must be between 0 and 1.");
      return;
    }

    setAttachBusyId(order.id);
    setLocalError("");
    setMessage("");

    try {
      await api.post(
        `/api/v1/tenants/${selectedSlug}/sales-orders/${order.id}/attributions`,
        {
          social_publication_id: publicationId ? Number(publicationId) : null,
          social_inbound_event_id: inboundEventId ? Number(inboundEventId) : null,
          attribution_method: method,
          attribution_confidence: confidence,
          attribution_weight: attributionWeight,
        },
      );
      setMessage(`Attribution attached to ${order.order_number || "Order #" + order.id}.`);
      await load();
    } catch (caught) {
      setLocalError(errorMessage(caught));
    } finally {
      setAttachBusyId(null);
    }
  }

  async function updateStatus(order: Order, nextStatus: Order["status"]) {
    if (!selectedSlug) return;
    setBusyOrderId(order.id);
    setLocalError("");
    try {
      await api.patch(
        `/api/v1/tenants/${selectedSlug}/sales-orders/${order.id}`,
        { status: nextStatus },
      );
      await load();
    } catch (caught) {
      setLocalError(errorMessage(caught));
    } finally {
      setBusyOrderId(null);
    }
  }

  const summary = state?.summary;

  return (
    <section
      className={`sales-attribution-panel ${active ? "" : "dashboard-section-hidden"}`}
      id="orders"
    >
      <div className="sales-heading">
        <div>
          <p className="eyebrow">REAL ORDERS + REVENUE</p>
          <h2>Sales & Attribution</h2>
          <p className="panel-copy">
            Connect real orders to Instagram posts, DMs and Revenue Intelligence opportunities.
            Verified sales become a stronger learning signal than reach or likes.
          </p>
        </div>
        <span className="sales-trust-badge">
          {summary?.measurement_readiness.has_reliable_attribution
            ? "Revenue learning active"
            : "Building attribution history"}
        </span>
      </div>

      <div className="sales-kpis">
        <article><span>Orders · 90d</span><strong>{summary?.orders ?? 0}</strong><small>{summary?.completed_orders ?? 0} completed</small></article>
        <article><span>Total revenue</span><strong>{moneyMap(summary?.revenue_by_currency)}</strong><small>All non-cancelled recorded orders</small></article>
        <article><span>Attributed revenue</span><strong>{moneyMap(summary?.attributed_revenue_by_currency)}</strong><small>{summary?.attributed_orders ?? 0} linked orders</small></article>
        <article><span>Coverage</span><strong>{summary?.measurement_readiness.coverage_percent ?? 0}%</strong><small>High {summary?.confidence_mix.high ?? 0} · Medium {summary?.confidence_mix.medium ?? 0} · Low {summary?.confidence_mix.low ?? 0}</small></article>
      </div>

      {(message || localError) ? (
        <div className={localError ? "sales-message sales-message-error" : "sales-message"}>
          {localError || message}
        </div>
      ) : null}

      <div className="sales-main-grid">
        <article className="sales-card sales-form-card">
          <div className="sales-card-heading">
            <div>
              <strong>Record an order</strong>
              <small>Link the sale now, or leave it unattributed and attach marketing evidence later.</small>
            </div>
            {selectedInbound ? (
              <span>
                From {selectedInbound.source_kind === "dm" ? "DM" : "comment"}
                {selectedInbound.sender_username ? ` · @${selectedInbound.sender_username}` : ""}
              </span>
            ) : null}
          </div>

          <div className="sales-form-grid">
            <label className="sales-field sales-field-wide">
              <span>Order amount</span>
              <div className="sales-money-input">
                <input inputMode="decimal" value={totalAmount} onChange={(event) => setTotalAmount(event.target.value)} placeholder="32000" />
                <input maxLength={3} value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} />
              </div>
            </label>

            <label className="sales-field">
              <span>Source</span>
              <select value={source} onChange={(event) => setSource(event.target.value as Order["source"])}>
                <option value="instagram">Instagram</option>
                <option value="website">Website</option>
                <option value="manual">Manual / offline</option>
                <option value="other">Other</option>
              </select>
            </label>

            <label className="sales-field">
              <span>Status</span>
              <select value={status} onChange={(event) => setStatus(event.target.value as Order["status"])}>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>

            <label className="sales-field">
              <span>Order number</span>
              <input value={orderNumber} onChange={(event) => setOrderNumber(event.target.value)} placeholder="Optional" />
            </label>

            <label className="sales-field">
              <span>Customer name</span>
              <input value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="Optional · encrypted" />
            </label>

            <label className="sales-field">
              <span>Customer phone</span>
              <input value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} placeholder="Optional · encrypted" />
            </label>

            <label className="sales-field sales-field-wide">
              <span>Instagram conversation</span>
              <select value={inboundEventId} onChange={(event) => {
                setInboundEventId(event.target.value);
                if (event.target.value) {
                  setSource("instagram");
                  setMethod("dm_linked");
                }
              }}>
                <option value="">No conversation link</option>
                {(state?.attribution_options.inbound_events ?? []).map((event) => (
                  <option value={event.id} key={event.id}>
                    {event.source_kind.toUpperCase()}
                    {event.sender_username ? ` · @${event.sender_username}` : ""}
                    {event.intent ? ` · ${event.intent.replaceAll("_", " ")}` : ""}
                    {event.sales_stage && event.sales_stage !== "none"
                      ? ` · ${event.sales_stage.replaceAll("_", " ")}`
                      : ""}
                    {event.sales_confidence && event.sales_stage && event.sales_stage !== "none"
                      ? ` · ${event.sales_confidence}`
                      : ""}
                    {event.received_at ? ` · ${new Date(event.received_at).toLocaleDateString()}` : ""}
                  </option>
                ))}
              </select>
            </label>

            <label className="sales-field sales-field-wide">
              <span>Instagram publication</span>
              <select value={publicationId} onChange={(event) => setPublicationId(event.target.value)}>
                <option value="">Auto-detect from DM or leave unlinked</option>
                {(state?.attribution_options.publications ?? []).map((publication) => (
                  <option value={publication.id} key={publication.id}>
                    #{publication.id}
                    {publication.headline ? ` · ${publication.headline}` : ""}
                    {publication.content_pillar ? ` · ${publication.content_pillar}` : ""}
                    {publication.commercial_goal ? ` · ${publication.commercial_goal.replaceAll("_", " ")}` : ""}
                  </option>
                ))}
              </select>
            </label>

            <label className="sales-field">
              <span>Attribution method</span>
              <select value={method} onChange={(event) => setMethod(event.target.value as typeof method)}>
                <option value="dm_linked">DM linked</option>
                <option value="direct_link">Direct tracked link</option>
                <option value="assisted">Assisted</option>
                <option value="manual">Manual</option>
              </select>
            </label>

            <label className="sales-field">
              <span>Confidence</span>
              <select value={confidence} onChange={(event) => setConfidence(event.target.value as typeof confidence)}>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </label>

            <label className="sales-field">
              <span>Weight</span>
              <input inputMode="decimal" value={weight} onChange={(event) => setWeight(event.target.value)} placeholder="1 = 100%" />
            </label>

            <label className="sales-field sales-field-wide">
              <span>Notes</span>
              <textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Optional internal note · encrypted" />
            </label>
          </div>

          <button className="sales-primary-button" onClick={createOrder} disabled={busy || loading}>
            {busy ? "Saving…" : "Save real order"}
          </button>
        </article>

        <article className="sales-card sales-intelligence-card">
          <div className="sales-card-heading">
            <div>
              <strong>What Revenue Intelligence learns</strong>
              <small>Only aggregate outcomes enter AI context. Customer PII and raw DMs stay private.</small>
            </div>
          </div>
          <div className="sales-reliable-revenue">
            <span>Reliable attributed revenue</span>
            <strong>{moneyMap(summary?.reliable_attributed_revenue_by_currency)}</strong>
          </div>
          <div className="sales-opportunity-list">
            {(summary?.top_revenue_opportunities ?? []).slice(0, 5).map((opportunity) => (
              <div key={`${opportunity.currency}-${opportunity.opportunity_id}`}>
                <div>
                  <strong>{opportunity.opportunity_id}</strong>
                  <span>{opportunity.orders} order(s) · {opportunity.high_confidence_orders} high-confidence</span>
                </div>
                <b>{money(opportunity.attributed_revenue, opportunity.currency)}</b>
              </div>
            ))}
            {!summary?.top_revenue_opportunities.length ? (
              <p>No opportunity-level revenue yet. Link real orders to posts/DMs to close the learning loop.</p>
            ) : null}
          </div>
          <div className="sales-privacy-note">
            <strong>Privacy boundary</strong>
            <span>Customer name, phone and notes are encrypted at rest and excluded from AI context.</span>
          </div>
        </article>
      </div>

      <article className="sales-card sales-orders-card">
        <div className="sales-card-heading">
          <div><strong>Recent orders</strong><small>Real outcomes used to train future commercial decisions.</small></div>
          <button onClick={() => load().catch((caught) => setLocalError(errorMessage(caught)))} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
        <div className="sales-orders-list">
          {(state?.orders ?? []).map((order) => (
            <div className="sales-order-row" key={order.id}>
              <div className="sales-order-main">
                <div><strong>{order.order_number || `Order #${order.id}`}</strong><span>{order.source} · {order.status}</span></div>
                <b>{money(order.total_amount, order.currency)}</b>
              </div>
              <div className="sales-order-meta">
                <span>{order.ordered_at ? new Date(order.ordered_at).toLocaleString() : "No order date"}</span>
                <span>{order.attributions.length} attribution touch(es)</span>
                {order.attributions[0]?.revenue_opportunity_id ? <span>{order.attributions[0].revenue_opportunity_id}</span> : null}
              </div>
              {order.attributions.length ? (
                <div className="sales-attribution-chips">
                  {order.attributions.map((attribution) => (
                    <span key={attribution.id}>
                      {attribution.attribution_method.replaceAll("_", " ")} · {Math.round(attribution.weight * 100)}% · {attribution.confidence} · {money(attribution.attributed_revenue, order.currency)}
                    </span>
                  ))}
                </div>
              ) : (
                <small className="sales-unattributed">Unattributed — still a real order, but not credited to marketing yet.</small>
              )}
              <div className="sales-order-actions">
                {order.attributions.reduce((sum, item) => sum + item.weight, 0) < 0.99999 ? (
                  <button
                    onClick={() => attachSelectedAttribution(order)}
                    disabled={attachBusyId === order.id}
                  >
                    {attachBusyId === order.id ? "Linking…" : "Attach selected evidence"}
                  </button>
                ) : null}
                {order.status !== "completed" && order.status !== "cancelled" ? (
                  <button onClick={() => updateStatus(order, "completed")} disabled={busyOrderId === order.id}>Mark completed</button>
                ) : null}
                {order.status !== "cancelled" ? (
                  <button onClick={() => updateStatus(order, "cancelled")} disabled={busyOrderId === order.id}>Cancel</button>
                ) : null}
              </div>
            </div>
          ))}
          {!state?.orders.length ? (
            <div className="sales-empty"><strong>No orders recorded yet</strong><p>Record the first real order to start learning from actual sales.</p></div>
          ) : null}
        </div>
      </article>
    </section>
  );
}
